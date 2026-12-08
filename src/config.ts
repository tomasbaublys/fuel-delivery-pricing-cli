import { Dec } from './money.js';
import type { CalendarDate } from './domain/calendar.js';
import type { FuelType } from './domain/types.js';

/**
 * Every rate, threshold and cutoff date lives here.
 * Domain functions receive a PricingConfig explicitly; nothing reads a global.
 */
export interface PricingConfig {
  readonly authorName: string;
  /** Checked in order; the first tier whose threshold the volume exceeds wins. */
  readonly discountTiers: readonly { readonly volumeOver: Dec; readonly rate: Dec }[];
  readonly deliveryPricePerKm: Dec;
  readonly smallLoad: { readonly volumeUnder: Dec; readonly fee: Dec };
  readonly excisePerLitre: Readonly<Record<FuelType, Dec>>;
  readonly vat: {
    readonly exempt: Dec;
    readonly privateBefore: Dec;
    readonly privateFrom: Dec;
    readonly changeDate: CalendarDate;
  };
  readonly lateInterest: {
    readonly dueAfterDays: number;
    readonly reportDate: CalendarDate;
    readonly daysInYear: number;
    readonly yearlyRateBefore: Dec;
    readonly yearlyRateFrom: Dec;
    readonly changeDate: CalendarDate;
  };
}

export const DEFAULT_CONFIG: PricingConfig = {
  authorName: 'Tomas_Baublys',
  discountTiers: [
    { volumeOver: new Dec('20000'), rate: new Dec('0.10') },
    { volumeOver: new Dec('5000'), rate: new Dec('0.05') },
  ],
  deliveryPricePerKm: new Dec('1.80'),
  smallLoad: { volumeUnder: new Dec('1000'), fee: new Dec('150.00') },
  excisePerLitre: {
    GASOLINE: new Dec('0.47'),
    DIESEL: new Dec('0.33'),
    LPG: new Dec('0.18'),
  },
  vat: {
    exempt: new Dec('0'),
    privateBefore: new Dec('0.21'),
    privateFrom: new Dec('0.23'),
    changeDate: { year: 2024, month: 1, day: 1 },
  },
  lateInterest: {
    dueAfterDays: 30,
    reportDate: { year: 2024, month: 7, day: 20 },
    daysInYear: 365,
    yearlyRateBefore: new Dec('0.12'),
    yearlyRateFrom: new Dec('0.09'),
    changeDate: { year: 2024, month: 7, day: 1 },
  },
};

/**
 * Task 2 "what-if" config: one custom VAT rate (given in percent) for all PRIVATE
 * deliveries, and a custom excise for GASOLINE only. EXEMPT stays at its rate.
 */
export function withWhatIf(base: PricingConfig, privateVatPercent: Dec, gasolineExcise: Dec): PricingConfig {
  const privateRate = privateVatPercent.div(100);
  return {
    ...base,
    excisePerLitre: { ...base.excisePerLitre, GASOLINE: gasolineExcise },
    vat: { ...base.vat, privateBefore: privateRate, privateFrom: privateRate },
  };
}
