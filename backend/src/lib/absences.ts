import { addDays, parseDateKey } from './time';

/** Obdobje odsotnosti; oba datuma sta vključena (US-16). */
export interface DateRange {
  startDate: string;
  endDate: string;
}

// Datuma sta v obliki LLLL-MM-DD, zato je primerjava nizov enaka primerjavi datumov.

export function isAbsentOn(absences: DateRange[], dateKey: string): boolean {
  return absences.some((a) => a.startDate <= dateKey && dateKey <= a.endDate);
}

/** Časovno območje [from, to) za iskanje terminov; `to` je začetek dneva po `endDate`. */
export function absenceRange(startDate: string, endDate: string): { from: Date; to: Date } {
  return { from: parseDateKey(startDate), to: addDays(parseDateKey(endDate), 1) };
}

export function rangesOverlap(a: DateRange, b: DateRange): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/** Izbrisljiva je odsotnost, ki še traja ali se šele začne. */
export function isDeletable(absence: DateRange, today: string): boolean {
  return absence.endDate >= today;
}

export interface AbsenceConflict {
  startsAt: Date;
  clientName: string;
  serviceName: string;
}

export function conflictMessage(conflicts: AbsenceConflict[]): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const list = conflicts
    .map((c) => {
      const d = c.startsAt;
      const when = `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      return `${when} (${c.clientName}, ${c.serviceName})`;
    })
    .join(', ');
  return `Odsotnosti ni mogoče shraniti, ker imate v tem času potrjene termine: ${list}`;
}
