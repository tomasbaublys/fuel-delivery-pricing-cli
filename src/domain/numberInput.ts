import { Dec } from '../money.js';

// Plain decimal notation only: "25", "0.52", ".5", "+3", "-0". No exponents, no commas.
const NUMBER_PATTERN = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

/** Parses a user-typed number that must be 0 or more. Returns null otherwise. */
export function parseNonNegativeDecimal(text: string): Dec | null {
  const trimmed = text.trim();
  if (!NUMBER_PATTERN.test(trimmed)) return null;
  const value = new Dec(trimmed);
  if (value.isNegative() && !value.isZero()) return null;
  return value.abs(); // turns "-0" into 0
}
