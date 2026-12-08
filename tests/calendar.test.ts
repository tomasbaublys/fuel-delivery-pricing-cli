import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, formatIso, parseDate } from '../src/domain/calendar.js';

describe('parseDate', () => {
  it('accepts both formats and trims surrounding whitespace', () => {
    expect(parseDate('2024-07-04')).toEqual({ year: 2024, month: 7, day: 4 });
    expect(parseDate('15/01/2024')).toEqual({ year: 2024, month: 1, day: 15 });
    expect(parseDate('  31/01/2024 ')).toEqual({ year: 2024, month: 1, day: 31 });
  });

  it('applies leap-year rules', () => {
    expect(parseDate('2024-02-29')).not.toBeNull();
    expect(parseDate('2000-02-29')).not.toBeNull();
    expect(parseDate('2023-02-29')).toBeNull();
    expect(parseDate('1900-02-29')).toBeNull();
  });

  it('rejects impossible dates, loose formats and non-strings', () => {
    const invalid: unknown[] = [
      '2023-02-30', '2024-04-31', '2024-13-01', '2024-00-10', '00/01/2024',
      '2024-1-5', '1/1/2024', '01-01-2024', '2024/01/01', '2024-01-01T00:00:00Z',
      '', 20240101, null,
    ];
    for (const value of invalid) {
      expect(parseDate(value), String(value)).toBeNull();
    }
  });
});

describe('day arithmetic', () => {
  it('adds days and counts differences across months, leap days and years', () => {
    const dec31 = { year: 2023, month: 12, day: 31 };
    expect(formatIso(addDays(dec31, 30))).toBe('2024-01-30');
    expect(formatIso(addDays({ year: 2024, month: 2, day: 15 }, 30))).toBe('2024-03-16');
    expect(daysBetween({ year: 2024, month: 1, day: 30 }, { year: 2024, month: 2, day: 14 })).toBe(15);
    expect(daysBetween({ year: 2024, month: 1, day: 1 }, { year: 2025, month: 1, day: 1 })).toBe(366);
    expect(daysBetween({ year: 2024, month: 3, day: 1 }, { year: 2024, month: 2, day: 28 })).toBe(-2);
  });
});
