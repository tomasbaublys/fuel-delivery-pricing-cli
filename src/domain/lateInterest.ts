import type { PricingConfig } from '../config.js';
import { Dec, round2 } from '../money.js';
import { addDays, parseDate, toDayNumber, type CalendarDate } from './calendar.js';

export interface LateInterest {
  readonly dueDate: CalendarDate;
  readonly daysLate: number;
  readonly interest: Dec;
}

/**
 * Maps delivery id -> paid date, using the first usable payment per delivery.
 * Skipped: non-objects, ids that are not an accepted delivery (compared exactly),
 * and payments whose paidDate is missing or invalid.
 */
export function matchPayments(records: readonly unknown[], acceptedIds: ReadonlySet<string>): Map<string, CalendarDate> {
  const paidDates = new Map<string, CalendarDate>();

  for (const record of records) {
    if (typeof record !== 'object' || record === null || Array.isArray(record)) continue;

    const id: unknown = Object.hasOwn(record, 'id') ? (record as Record<string, unknown>)['id'] : undefined;
    if (typeof id !== 'string' || !acceptedIds.has(id)) continue;
    if (paidDates.has(id)) continue; // an earlier usable payment already counts

    const rawDate: unknown = Object.hasOwn(record, 'paidDate') ? (record as Record<string, unknown>)['paidDate'] : undefined;
    const paidDate = parseDate(rawDate);
    if (paidDate === null) continue;

    paidDates.set(id, paidDate);
  }

  return paidDates;
}

/**
 * Late interest for one delivery. Late days run from the day after the due date up
 * to and including the paid date (or the report date when unpaid). Days before the
 * rate change date use the old yearly rate, the rest the new one. The total is
 * rounded half up only once, at the very end.
 */
export function calculateLateInterest(
  deliveryDate: CalendarDate,
  grandTotal: Dec,
  paidDate: CalendarDate | null,
  config: PricingConfig,
): LateInterest {
  const rules = config.lateInterest;
  const dueDate = addDays(deliveryDate, rules.dueAfterDays);
  const endDate = paidDate ?? rules.reportDate;

  const due = toDayNumber(dueDate);
  const end = toDayNumber(endDate);
  const lastDayAtOldRate = toDayNumber(rules.changeDate) - 1;

  const daysLate = Math.max(0, end - due);
  const daysAtOldRate = Math.max(0, Math.min(end, lastDayAtOldRate) - due);
  const daysAtNewRate = daysLate - daysAtOldRate;

  const yearlyRateDays = rules.yearlyRateBefore.mul(daysAtOldRate).plus(rules.yearlyRateFrom.mul(daysAtNewRate));
  const interest = round2(grandTotal.mul(yearlyRateDays).div(rules.daysInYear));

  return { dueDate, daysLate, interest };
}
