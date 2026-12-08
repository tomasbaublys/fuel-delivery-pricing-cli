import { Decimal } from 'decimal.js';

/**
 * Project-local Decimal constructor. A clone keeps the global Decimal untouched.
 * Precision 40 leaves plenty of headroom for divisions such as "/ 365".
 */
export const Dec = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type Dec = Decimal;

const MONEY_DECIMALS = 2;

/** Round half up to 2 decimals. */
export function round2(value: Decimal): Decimal {
  return value.toDecimalPlaces(MONEY_DECIMALS, Decimal.ROUND_HALF_UP);
}

/** Money as text: always 2 decimals, dot separator, no thousands separator, never "-0.00". */
export function formatMoney(value: Decimal): string {
  const rounded = round2(value);
  if (rounded.isZero()) {
    return '0.00';
  }
  return rounded.toFixed(MONEY_DECIMALS, Decimal.ROUND_HALF_UP);
}
