import { Dec } from '../money.js';
import { compareDates, type CalendarDate } from './calendar.js';
import type { PriceBreakdown, Shipment } from './types.js';

export interface RangeSummary {
  readonly count: number;
  /** null when no delivery is in the range. */
  readonly mostExpensiveId: string | null;
  readonly totalVat: Dec;
}

/**
 * Summarizes deliveries whose date is within [start, end] (both included).
 * Ties on GrandTotal keep the first delivery in input order.
 */
export function summarizeRange(
  rows: readonly { readonly shipment: Shipment; readonly price: PriceBreakdown }[],
  start: CalendarDate,
  end: CalendarDate,
): RangeSummary {
  let count = 0;
  let totalVat = new Dec(0);
  let mostExpensiveId: string | null = null;
  let highestTotal: Dec | null = null;

  for (const { shipment, price } of rows) {
    const inRange = compareDates(shipment.date, start) >= 0 && compareDates(shipment.date, end) <= 0;
    if (!inRange) continue;

    count += 1;
    totalVat = totalVat.plus(price.vat);
    if (highestTotal === null || price.grandTotal.gt(highestTotal)) {
      highestTotal = price.grandTotal;
      mostExpensiveId = shipment.id;
    }
  }

  return { count, mostExpensiveId, totalVat };
}
