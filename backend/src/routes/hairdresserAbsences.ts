import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Absence } from '../models/Absence';
import { Appointment } from '../models/Appointment';
import { Hairdresser } from '../models/Hairdresser';
import { absenceRange, conflictMessage, isDeletable, rangesOverlap } from '../lib/absences';
import { currentHairdresser } from '../lib/current';
import { asyncHandler, HttpError } from '../lib/errors';
import { parseDateKey, toDateKey } from '../lib/time';
import { dateString, objectId } from '../lib/validation';
import { requireAuth, requireRole } from '../middleware/auth';

export const hairdresserAbsencesRouter = Router();
hairdresserAbsencesRouter.use(requireAuth, requireRole('HAIRDRESSER'));

// dateString preveri samo obliko, zato 2026-13-45 zavrnemo tukaj
const realDate = dateString.refine((v) => toDateKey(parseDateKey(v)) === v, 'Neveljaven datum');

const absenceSchema = z
  .object({
    startDate: realDate,
    endDate: realDate,
    reason: z.string({ required_error: 'Vnesite razlog' }).trim().min(1, 'Vnesite razlog').max(100, 'Razlog je lahko dolg največ 100 znakov'),
  })
  .refine((a) => a.startDate <= a.endDate, { path: ['endDate'], message: 'Končni datum ne sme biti pred začetnim' })
  .refine((a) => a.startDate >= toDateKey(new Date()), {
    path: ['startDate'],
    message: 'Začetni datum ne sme biti v preteklosti',
  });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function absenceDto(a: any, today = toDateKey(new Date())) {
  return {
    id: String(a._id),
    startDate: a.startDate,
    endDate: a.endDate,
    reason: a.reason,
    deletable: isDeletable(a, today),
  };
}

// US-16: lastne odsotnosti, najnovejše zgoraj
hairdresserAbsencesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const hairdresser = await currentHairdresser(req);
    const absences = await Absence.find({ hairdresserId: hairdresser._id }).sort({ startDate: -1 }).lean();
    const today = toDateKey(new Date());
    res.json(absences.map((a) => absenceDto(a, today)));
  }),
);

// US-16, kriterij 1 in 3: odsotnost se ne shrani, če se prekriva s potrjenimi termini
hairdresserAbsencesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = absenceSchema.parse(req.body);
    const hairdresser = await currentHairdresser(req);
    const { from, to } = absenceRange(input.startDate, input.endDate);

    const session = await mongoose.startSession();
    try {
      let created: unknown;
      await session.withTransaction(async () => {
        const conflicts = await Appointment.find({
          hairdresserId: hairdresser._id,
          status: 'CONFIRMED',
          startsAt: { $lt: to },
          endsAt: { $gt: from },
        })
          .sort({ startsAt: 1 })
          .populate([
            { path: 'serviceId', select: 'name' },
            { path: 'clientId', select: 'userId', populate: { path: 'userId', select: 'firstName lastName' } },
          ])
          .session(session)
          .lean();
        if (conflicts.length > 0) {
          throw new HttpError(
            409,
            conflictMessage(
              conflicts.map((a) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const { clientId, serviceId } = a as any;
                return {
                  startsAt: a.startsAt,
                  clientName: clientId?.userId ? `${clientId.userId.firstName} ${clientId.userId.lastName}` : '',
                  serviceName: serviceId?.name ?? '',
                };
              }),
            ),
          );
        }

        const existing = await Absence.find({ hairdresserId: hairdresser._id, endDate: { $gte: input.startDate } })
          .session(session)
          .lean();
        if (existing.some((a) => rangesOverlap(a, input))) {
          throw new HttpError(409, 'V tem času že imate vnesen prosti dan');
        }

        [created] = await Absence.create([{ hairdresserId: hairdresser._id, ...input }], { session });
        // enako kot rezervacija (ADR-0009): hkratna rezervacija pri tem frizerju se tako ponovi in vidi odsotnost
        await Hairdresser.updateOne({ _id: hairdresser._id }, { $inc: { bookingVersion: 1 } }, { session });
      });
      res.status(201).json(absenceDto(created));
    } finally {
      await session.endSession();
    }
  }),
);

// US-16, kriterij 4: izbrišeš lahko samo odsotnost, ki se še ni končala; pretekle ostanejo kot zgodovina
hairdresserAbsencesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = objectId.parse(req.params.id);
    const hairdresser = await currentHairdresser(req);
    const absence = await Absence.findById(id);
    if (!absence) throw new HttpError(404, 'Odsotnost ne obstaja');
    if (String(absence.hairdresserId) !== String(hairdresser._id)) throw new HttpError(403, 'Dostop ni dovoljen');
    if (!isDeletable(absence, toDateKey(new Date()))) {
      throw new HttpError(409, 'Pretekle odsotnosti ni mogoče izbrisati');
    }
    await absence.deleteOne();
    res.status(204).end();
  }),
);
