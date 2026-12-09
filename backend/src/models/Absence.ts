import { Schema, model } from 'mongoose';

// Datuma sta niza LLLL-MM-DD (vključno), da ni težav s časovnimi pasovi (US-16).
const absenceSchema = new Schema(
  {
    hairdresserId: { type: Schema.Types.ObjectId, ref: 'Hairdresser', required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    reason: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

absenceSchema.index({ hairdresserId: 1, startDate: 1 });

export const Absence = model('Absence', absenceSchema, 'absences');
