import type { Dec } from '../money.js';
import type { CalendarDate } from './calendar.js';

export const FUEL_TYPES = ['GASOLINE', 'DIESEL', 'LPG'] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const CLIENT_TYPES = ['PRIVATE', 'EXEMPT'] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

/** A shipment that passed validation. */
export interface Shipment {
  readonly id: string;
  readonly type: FuelType;
  readonly client: ClientType;
  readonly date: CalendarDate;
  readonly volume: Dec;
  readonly distance: Dec;
  readonly basePrice: Dec;
}

export interface PriceBreakdown {
  readonly netFuelPrice: Dec;
  readonly logisticsCost: Dec;
  readonly excise: Dec;
  readonly vat: Dec;
  readonly totalTax: Dec;
  readonly grandTotal: Dec;
}

export type ErrorCode =
  | 'DUPLICATE_ID'
  | 'MISSING_FIELD'
  | 'UNKNOWN_TYPE'
  | 'UNKNOWN_CLIENT'
  | 'INVALID_DATE'
  | 'INVALID_VALUE';

export interface RejectedRecord {
  /** Raw id text, or "" when the id is missing. */
  readonly id: string;
  readonly code: ErrorCode;
}
