import type { PricingConfig } from './config.js';
import { formatIso } from './domain/calendar.js';
import type { RangeSummary } from './domain/dateRange.js';
import type { LateInterest } from './domain/lateInterest.js';
import type { PriceBreakdown, RejectedRecord, Shipment } from './domain/types.js';
import { toCsv } from './io/csv.js';
import { formatMoney } from './money.js';

export interface PricedShipment {
  readonly shipment: Shipment;
  readonly price: PriceBreakdown;
}

const PRICE_HEADER = ['ShipmentID', 'NetFuelPrice', 'LogisticsCost', 'TotalTax', 'GrandTotal'];
const ERROR_HEADER = ['ShipmentID', 'ErrorCode'];
const RANGE_HEADER = ['ShipmentCount', 'MostExpensiveID', 'TotalVAT'];
const LATE_HEADER = ['ShipmentID', 'DueDate', 'DaysLate', 'LateInterest'];

/** task1.csv / task2.csv content. */
export function priceReport(config: PricingConfig, rows: readonly PricedShipment[]): string {
  const lines: string[][] = [];
  for (const { shipment, price } of rows) {
    lines.push([
      shipment.id,
      formatMoney(price.netFuelPrice),
      formatMoney(price.logisticsCost),
      formatMoney(price.totalTax),
      formatMoney(price.grandTotal),
    ]);
  }
  return toCsv(config.authorName, PRICE_HEADER, lines);
}

/** bonus1.csv content; an empty range is written as 0,N/A,0.00. */
export function rangeReport(config: PricingConfig, summary: RangeSummary): string {
  const row = [String(summary.count), summary.mostExpensiveId ?? 'N/A', formatMoney(summary.totalVat)];
  return toCsv(config.authorName, RANGE_HEADER, [row]);
}

export interface LateInterestRow {
  readonly id: string;
  readonly interest: LateInterest;
}

/** bonus2.csv content. */
export function lateInterestReport(config: PricingConfig, rows: readonly LateInterestRow[]): string {
  const lines: string[][] = [];
  for (const { id, interest } of rows) {
    lines.push([id, formatIso(interest.dueDate), String(interest.daysLate), formatMoney(interest.interest)]);
  }
  return toCsv(config.authorName, LATE_HEADER, lines);
}

/** errors.csv content. */
export function errorReport(config: PricingConfig, rejected: readonly RejectedRecord[]): string {
  const lines: string[][] = [];
  for (const record of rejected) {
    lines.push([record.id, record.code]);
  }
  return toCsv(config.authorName, ERROR_HEADER, lines);
}
