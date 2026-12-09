import { describe, expect, it } from 'vitest';
import { absenceRange, conflictMessage, isAbsentOn, isDeletable, rangesOverlap } from './absences';
import { toDateKey } from './time';

const week = { startDate: '2026-11-09', endDate: '2026-11-13' };

describe('isAbsentOn (US-16, kriterij 2)', () => {
  it('upošteva meje obdobja', () => {
    expect(isAbsentOn([week], '2026-11-08')).toBe(false);
    expect(isAbsentOn([week], '2026-11-09')).toBe(true);
    expect(isAbsentOn([week], '2026-11-11')).toBe(true);
    expect(isAbsentOn([week], '2026-11-13')).toBe(true);
    expect(isAbsentOn([week], '2026-11-14')).toBe(false);
  });

  it('podpira enodnevno odsotnost', () => {
    const one = { startDate: '2026-11-20', endDate: '2026-11-20' };
    expect(isAbsentOn([one], '2026-11-20')).toBe(true);
    expect(isAbsentOn([one], '2026-11-21')).toBe(false);
  });

  it('pregleda več odsotnosti in prazen seznam', () => {
    const other = { startDate: '2026-12-24', endDate: '2026-12-26' };
    expect(isAbsentOn([week, other], '2026-12-25')).toBe(true);
    expect(isAbsentOn([], '2026-11-10')).toBe(false);
  });
});

describe('absenceRange', () => {
  it('konča na začetku dneva po končnem datumu', () => {
    const { from, to } = absenceRange('2026-11-09', '2026-11-13');
    expect(toDateKey(from)).toBe('2026-11-09');
    expect(toDateKey(to)).toBe('2026-11-14');
    expect(to.getHours()).toBe(0);
  });

  it('deluje čez mejo meseca in leta', () => {
    expect(toDateKey(absenceRange('2026-11-30', '2026-11-30').to)).toBe('2026-12-01');
    expect(toDateKey(absenceRange('2026-12-30', '2026-12-31').to)).toBe('2027-01-01');
  });
});

describe('rangesOverlap', () => {
  it('sosednja razpona z istim dnevom se prekrivata', () => {
    expect(rangesOverlap(week, { startDate: '2026-11-13', endDate: '2026-11-15' })).toBe(true);
  });

  it('razpona z dnevom vmes se ne prekrivata', () => {
    expect(rangesOverlap(week, { startDate: '2026-11-14', endDate: '2026-11-15' })).toBe(false);
    expect(rangesOverlap({ startDate: '2026-11-01', endDate: '2026-11-07' }, week)).toBe(false);
  });

  it('en razpon v drugem se prekriva', () => {
    expect(rangesOverlap(week, { startDate: '2026-11-10', endDate: '2026-11-11' })).toBe(true);
  });
});

describe('isDeletable (US-16, kriterij 4)', () => {
  const today = '2026-11-10';
  it('pretekla odsotnost ni izbrisljiva', () => {
    expect(isDeletable({ startDate: '2026-11-01', endDate: '2026-11-09' }, today)).toBe(false);
  });
  it('odsotnost, ki se konča danes ali še traja, je izbrisljiva', () => {
    expect(isDeletable({ startDate: '2026-11-08', endDate: '2026-11-10' }, today)).toBe(true);
    expect(isDeletable({ startDate: '2026-11-05', endDate: '2026-11-20' }, today)).toBe(true);
  });
  it('prihodnja odsotnost je izbrisljiva', () => {
    expect(isDeletable({ startDate: '2026-12-01', endDate: '2026-12-05' }, today)).toBe(true);
  });
});

describe('conflictMessage (US-16, kriterij 3)', () => {
  it('našteje vse termine s časom, stranko in storitvijo', () => {
    const message = conflictMessage([
      { startsAt: new Date(2026, 10, 3, 9, 30), clientName: 'Ana Novak', serviceName: 'Striženje' },
      { startsAt: new Date(2026, 10, 4, 14, 0), clientName: 'Maja Kos', serviceName: 'Barvanje' },
    ]);
    expect(message).toContain('3. 11. 2026 09:30 (Ana Novak, Striženje)');
    expect(message).toContain('4. 11. 2026 14:00 (Maja Kos, Barvanje)');
  });
});
