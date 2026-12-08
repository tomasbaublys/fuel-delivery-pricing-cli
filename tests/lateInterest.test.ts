import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config.js';
import { formatIso, parseDate } from '../src/domain/calendar.js';
import { calculateLateInterest, matchPayments } from '../src/domain/lateInterest.js';
import { Dec, formatMoney } from '../src/money.js';

function lateInterest(delivered: string, grandTotal: string, paid: string | null) {
  const result = calculateLateInterest(
    parseDate(delivered)!,
    new Dec(grandTotal),
    paid === null ? null : parseDate(paid)!,
    DEFAULT_CONFIG,
  );
  return { dueDate: formatIso(result.dueDate), daysLate: result.daysLate, interest: formatMoney(result.interest) };
}

describe('calculateLateInterest', () => {
  it('reproduces the spec example and rounds only the multi-day total', () => {
    // 7698.02 * 12% * 15 / 365 = 37.9628... -> 37.96 (rounding one day first would give 37.95)
    expect(lateInterest('2023-12-31', '7698.02', '14/02/2024')).toEqual({
      dueDate: '2024-01-30', daysLate: 15, interest: '37.96',
    });
  });

  it('splits late days at the 2024-07-01 rate change', () => {
    // due 2024-01-31; 151 days (Feb 1 - Jun 30) at 12% + 5 days (Jul 1 - Jul 5) at 9%
    // 8641.82 * (0.12 * 151 + 0.09 * 5) / 365 = 160478.5974 / 365 = 439.6674... -> 439.67
    expect(lateInterest('01/01/2024', '8641.82', '2024-07-05')).toEqual({
      dueDate: '2024-01-31', daysLate: 156, interest: '439.67',
    });
  });

  it('gives 0 for on-time payment and runs unpaid deliveries to the report date', () => {
    expect(lateInterest('2023-12-28', '9420.58', '2024-01-27')).toMatchObject({ daysLate: 0, interest: '0.00' }); // on due date
    expect(lateInterest('2023-12-28', '9420.58', '2023-12-01')).toMatchObject({ daysLate: 0, interest: '0.00' }); // before delivery
    // due 2024-02-14 -> 2024-07-20: 137 days at 12% + 20 days at 9%
    expect(lateInterest('15/01/2024', '1000.00', null)).toEqual({ dueDate: '2024-02-14', daysLate: 157, interest: '49.97' });
  });
});

describe('matchPayments', () => {
  it('uses the first usable payment per delivery and skips unknown ids and bad dates', () => {
    const accepted = new Set(['a', 'b', 'c']);
    const payments = [
      { id: 'a', paidDate: '2024-02-30' }, // invalid date -> skipped
      { id: 'a', paidDate: '01/03/2024' }, // first usable for a
      { id: 'a', paidDate: '2024-04-01' }, // ignored, a already paid
      { id: 'A', paidDate: '2024-01-01' }, // unknown id (case differs)
      { id: 'b' }, // missing date
      null,
      { id: 'c', paidDate: '2024-05-05' },
    ];
    const result = matchPayments(payments, accepted);
    expect([...result].map(([id, date]) => `${id}=${formatIso(date)}`)).toEqual(['a=2024-03-01', 'c=2024-05-05']);
  });
});
