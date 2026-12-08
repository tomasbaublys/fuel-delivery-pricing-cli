import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateShipments } from '../src/domain/validation.js';

const VALID = {
  id: 'a', type: 'DIESEL', client: 'PRIVATE', date: '2024-03-01',
  volume: 2000, distance: 10, basePrice: 0.9,
};

function codesFor(records: unknown[]): string[] {
  return validateShipments(records).rejected.map((r) => `${r.id}:${r.code}`);
}

describe('validateShipments', () => {
  it('rejects exactly the expected sample records, in input order', () => {
    const records: unknown = JSON.parse(readFileSync(new URL('../shipments.json', import.meta.url), 'utf8'));
    const { accepted, rejected } = validateShipments(records as unknown[]);
    expect(rejected).toEqual([
      { id: '3e8b6f52-1c47-4a9d-8e25-7b0d4c9a1f63', code: 'UNKNOWN_TYPE' },
      { id: 'b612de70-6792-418b-85e3-07da86c8a233', code: 'INVALID_VALUE' },
      { id: 'a41d9c07-5e82-4b36-9f1a-2d8c6e0b7f45', code: 'INVALID_DATE' },
      { id: '6f2a8d13-9b50-4c74-a3e8-1c5d7b9e0a24', code: 'MISSING_FIELD' },
      { id: 'd09e3b78-4a16-4f52-b8c7-0e1a5d3f9c86', code: 'UNKNOWN_CLIENT' },
      { id: '35d5cf85-fcec-4658-87e8-53f26826359e', code: 'DUPLICATE_ID' },
    ]);
    expect(accepted).toHaveLength(11);
  });

  it('flags duplicates of earlier invalid records, comparing ids exactly', () => {
    const records = [
      { ...VALID, id: 'x', type: 'KEROSENE' }, // invalid, but still claims "x"
      { ...VALID, id: 'x' }, // duplicate even though valid
      { ...VALID, id: 'X' }, // different case -> different id
      { ...VALID, id: ' X' }, // id is not trimmed -> different id
      { ...VALID, id: 'X', volume: 'oops' }, // duplicate wins over INVALID_VALUE
    ];
    expect(codesFor(records)).toEqual(['x:UNKNOWN_TYPE', 'x:DUPLICATE_ID', 'X:DUPLICATE_ID']);
  });

  it('applies the error priority order', () => {
    const records = [
      { ...VALID, id: '1', type: 'KEROSENE', basePrice: null }, // MISSING beats UNKNOWN_TYPE
      { ...VALID, id: '2', type: 'KEROSENE', client: 'GOV' }, // TYPE beats CLIENT
      { ...VALID, id: '3', client: 'GOV', date: '2023-02-30' }, // CLIENT beats DATE
      { ...VALID, id: '4', date: '2023-02-30', volume: -1 }, // DATE beats VALUE
    ];
    expect(codesFor(records)).toEqual([
      '1:MISSING_FIELD', '2:UNKNOWN_TYPE', '3:UNKNOWN_CLIENT', '4:INVALID_DATE',
    ]);
  });

  it('validates numbers strictly and normalizes type/client', () => {
    const records = [
      { ...VALID, id: 'text', volume: '1500' },
      { ...VALID, id: 'zero', volume: 0 },
      { ...VALID, id: 'negzero', volume: -0 },
      { ...VALID, id: 'negdist', distance: -0.01 },
      { ...VALID, id: 'negprice', basePrice: -1 },
      { ...VALID, id: 'bool', distance: true },
      { ...VALID, id: 'ok', type: '  lpg ', client: 'Exempt', distance: 0, basePrice: 0 },
    ];
    const { accepted, rejected } = validateShipments(records);
    expect(rejected.map((r) => r.id)).toEqual(['text', 'zero', 'negzero', 'negdist', 'negprice', 'bool']);
    expect(rejected.every((r) => r.code === 'INVALID_VALUE')).toBe(true);
    expect(accepted).toHaveLength(1);
    expect(accepted[0]).toMatchObject({ id: 'ok', type: 'LPG', client: 'EXEMPT' });
  });

  it('treats missing, null, blank ids and non-objects as MISSING_FIELD with an empty id', () => {
    const { id: _omit, ...noId } = VALID;
    const records = [noId, { ...VALID, id: null }, { ...VALID, id: '' }, { ...VALID, id: '   ' }, null, 42, []];
    expect(codesFor(records)).toEqual(Array(7).fill(':MISSING_FIELD'));
  });
});
