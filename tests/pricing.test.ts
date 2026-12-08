import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config.js';
import { parseDate } from '../src/domain/calendar.js';
import { calculateDelivery } from '../src/domain/pricing.js';
import type { ClientType, FuelType, Shipment } from '../src/domain/types.js';
import { Dec, formatMoney } from '../src/money.js';

function shipment(overrides: {
  type?: FuelType; client?: ClientType; date?: string;
  volume?: string; distance?: string; basePrice?: string;
}): Shipment {
  return {
    id: 'test-id',
    type: overrides.type ?? 'DIESEL',
    client: overrides.client ?? 'PRIVATE',
    date: parseDate(overrides.date ?? '2024-03-01')!,
    volume: new Dec(overrides.volume ?? '2000'),
    distance: new Dec(overrides.distance ?? '0'),
    basePrice: new Dec(overrides.basePrice ?? '1'),
  };
}

function priced(s: Shipment): Record<string, string> {
  const p = calculateDelivery(s, DEFAULT_CONFIG);
  return {
    net: formatMoney(p.netFuelPrice),
    logistics: formatMoney(p.logisticsCost),
    excise: formatMoney(p.excise),
    vat: formatMoney(p.vat),
    totalTax: formatMoney(p.totalTax),
    grandTotal: formatMoney(p.grandTotal),
  };
}

describe('calculateDelivery', () => {
  it('reproduces the spec example (4fc31099, LPG, PRIVATE, 2024-07-04)', () => {
    const s = shipment({ type: 'LPG', date: '2024-07-04', volume: '12000', distance: '90', basePrice: '0.51' });
    expect(priced(s)).toEqual({
      net: '5814.00', logistics: '162.00', excise: '2160.00',
      vat: '1871.28', totalTax: '4031.28', grandTotal: '10007.28',
    });
  });

  it('rounds the discounted net price once, half up', () => {
    // 6200 * 0.8775 * 0.95 = 5168.475 -> 5168.48 (rounding the discount first would give 5168.47)
    expect(priced(shipment({ volume: '6200', basePrice: '0.8775' })).net).toBe('5168.48');
    // 2.675 is the classic float trap: must become 2.68, not 2.67
    expect(priced(shipment({ volume: '1', basePrice: '2.675' })).net).toBe('2.68');
  });

  it('uses strict discount and small-load thresholds', () => {
    expect(priced(shipment({ volume: '5000' })).net).toBe('5000.00'); // no discount
    expect(priced(shipment({ volume: '5001' })).net).toBe('4750.95'); // 5%
    expect(priced(shipment({ volume: '20000' })).net).toBe('19000.00'); // 5%
    expect(priced(shipment({ volume: '20001' })).net).toBe('18000.90'); // 10%
    expect(priced(shipment({ volume: '999', distance: '10' })).logistics).toBe('168.00'); // 18 + 150
    expect(priced(shipment({ volume: '1000', distance: '10' })).logistics).toBe('18.00');
  });

  it('switches private VAT on 2024-01-01 and never charges EXEMPT clients', () => {
    // Sample delivery 480100d2: DIESEL, 2023-12-31, 21% VAT -> GrandTotal 7698.02
    const before = shipment({ date: '2023-12-31', volume: '5000', distance: '90', basePrice: '0.91' });
    expect(priced(before)).toMatchObject({ vat: '1336.02', grandTotal: '7698.02' });

    const from = shipment({ date: '2024-01-01', volume: '5000', distance: '90', basePrice: '0.91' });
    expect(priced(from).vat).toBe('1463.26'); // 6362.00 * 23%

    const exempt = shipment({ client: 'EXEMPT', date: '2024-01-01', volume: '5000', distance: '90', basePrice: '0.91' });
    expect(priced(exempt)).toMatchObject({ vat: '0.00', totalTax: '1650.00', grandTotal: '6362.00' });
  });
});
