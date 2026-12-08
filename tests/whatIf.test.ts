import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, withWhatIf } from '../src/config.js';
import { parseDate } from '../src/domain/calendar.js';
import { summarizeRange } from '../src/domain/dateRange.js';
import { parseNonNegativeDecimal } from '../src/domain/numberInput.js';
import { calculateDelivery } from '../src/domain/pricing.js';
import type { FuelType, PriceBreakdown, Shipment } from '../src/domain/types.js';
import { createLineReader } from '../src/io/lineReader.js';
import { Dec, formatMoney } from '../src/money.js';

function shipment(id: string, date: string, type: FuelType = 'LPG'): Shipment {
  return {
    id, type, client: 'PRIVATE', date: parseDate(date)!,
    volume: new Dec('12000'), distance: new Dec('90'), basePrice: new Dec('0.51'),
  };
}

function priceWith(grandTotal: string, vat: string): PriceBreakdown {
  const zero = new Dec(0);
  return { netFuelPrice: zero, logisticsCost: zero, excise: zero, totalTax: zero, vat: new Dec(vat), grandTotal: new Dec(grandTotal) };
}

describe('Task 2 what-if pricing', () => {
  it('reproduces the spec example and only overrides gasoline excise and private VAT', () => {
    const config = withWhatIf(DEFAULT_CONFIG, new Dec('25'), new Dec('0.52'));
    const lpg = calculateDelivery(shipment('4fc31099', '2024-07-04'), config);
    expect([formatMoney(lpg.totalTax), formatMoney(lpg.grandTotal)]).toEqual(['4194.00', '10170.00']);

    expect(config.excisePerLitre.GASOLINE.toString()).toBe('0.52');
    expect(config.excisePerLitre.DIESEL.toString()).toBe('0.33');
    expect(config.vat.privateBefore.toString()).toBe('0.25');
    expect(config.vat.exempt.toString()).toBe('0');
    expect(DEFAULT_CONFIG.excisePerLitre.GASOLINE.toString()).toBe('0.47'); // base config untouched
  });

  it('accepts only non-negative plain numbers as answers', () => {
    for (const ok of ['25', ' 0.52 ', '0', '-0', '.5', '7.']) {
      expect(parseNonNegativeDecimal(ok), ok).not.toBeNull();
    }
    for (const bad of ['', 'abc', '-1', '-0.01', '1e2', '0,52', '25%', '1.2.3', 'NaN', 'Infinity']) {
      expect(parseNonNegativeDecimal(bad), bad).toBeNull();
    }
  });
});

describe('Bonus 1 summarizeRange', () => {
  const rows = [
    { shipment: shipment('a', '2024-01-01'), price: priceWith('100.00', '10.01') },
    { shipment: shipment('b', '2024-01-15'), price: priceWith('300.00', '20.02') },
    { shipment: shipment('c', '2024-01-31'), price: priceWith('300.00', '30.03') }, // tie with b
    { shipment: shipment('d', '2024-02-01'), price: priceWith('999.00', '40.04') }, // outside
  ];

  it('includes both boundary dates and keeps the first delivery on a tie', () => {
    const summary = summarizeRange(rows, parseDate('2024-01-01')!, parseDate('31/01/2024')!);
    expect(summary.count).toBe(3);
    expect(summary.mostExpensiveId).toBe('b');
    expect(formatMoney(summary.totalVat)).toBe('60.06');
  });

  it('reports an empty range as zero, no id, 0.00', () => {
    const summary = summarizeRange(rows, parseDate('2025-01-01')!, parseDate('2025-12-31')!);
    expect(summary).toMatchObject({ count: 0, mostExpensiveId: null });
    expect(formatMoney(summary.totalVat)).toBe('0.00');
  });
});

describe('createLineReader', () => {
  it('reassembles lines split across chunks, strips CRLF/BOM and reports end of input', async () => {
    const input = new PassThrough();
    const reader = createLineReader(input);
    input.write('﻿25\r\n0.5');
    input.write('2\r\n2024-01');
    input.end('-01');
    expect(await reader.nextLine()).toBe('25');
    expect(await reader.nextLine()).toBe('0.52');
    expect(await reader.nextLine()).toBe('2024-01-01');
    expect(await reader.nextLine()).toBeNull();
  });
});
