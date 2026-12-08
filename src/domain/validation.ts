import { Dec } from '../money.js';
import { parseDate } from './calendar.js';
import {
  CLIENT_TYPES,
  FUEL_TYPES,
  type ClientType,
  type ErrorCode,
  type FuelType,
  type RejectedRecord,
  type Shipment,
} from './types.js';

const REQUIRED_FIELDS = ['id', 'type', 'client', 'date', 'volume', 'distance', 'basePrice'] as const;

export interface ValidationResult {
  /** Accepted shipments, in input order. */
  readonly accepted: Shipment[];
  /** Rejected records, in input order. */
  readonly rejected: RejectedRecord[];
}

type RawRecord = Record<string, unknown>;

function isPlainObject(value: unknown): value is RawRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMissing(record: RawRecord, field: string): boolean {
  if (!Object.hasOwn(record, field)) return true;
  return record[field] === null || record[field] === undefined;
}

/**
 * Returns the id exactly as written (no trimming, case kept), or null when the id
 * is missing, null, or an empty / whitespace-only string.
 */
function readIdText(record: RawRecord): string | null {
  if (isMissing(record, 'id')) return null;
  const raw = record['id'];
  if (typeof raw === 'string') {
    return raw.trim() === '' ? null : raw;
  }
  // A non-string id (e.g. a number) is still an id; keep its JSON text.
  return JSON.stringify(raw);
}

function normalizeEnum<T extends string>(raw: unknown, allowed: readonly T[]): T | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toUpperCase();
  for (const option of allowed) {
    if (option === normalized) return option;
  }
  return null;
}

/** A JSON number that is finite. Text like "1500" is not accepted. */
function toDecimal(raw: unknown): Dec | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  // String(n) gives the shortest text that round-trips, e.g. 0.8775 -> "0.8775".
  return new Dec(String(raw));
}

type CheckResult = { ok: true; shipment: Shipment } | { ok: false; code: ErrorCode };

/** Validates one record whose id is known to be present and not a duplicate. */
function checkRecord(record: RawRecord, id: string): CheckResult {
  for (const field of REQUIRED_FIELDS) {
    if (isMissing(record, field)) return { ok: false, code: 'MISSING_FIELD' };
  }

  const type: FuelType | null = normalizeEnum(record['type'], FUEL_TYPES);
  if (type === null) return { ok: false, code: 'UNKNOWN_TYPE' };

  const client: ClientType | null = normalizeEnum(record['client'], CLIENT_TYPES);
  if (client === null) return { ok: false, code: 'UNKNOWN_CLIENT' };

  const date = parseDate(record['date']);
  if (date === null) return { ok: false, code: 'INVALID_DATE' };

  const volume = toDecimal(record['volume']);
  const distance = toDecimal(record['distance']);
  const basePrice = toDecimal(record['basePrice']);
  if (volume === null || distance === null || basePrice === null) {
    return { ok: false, code: 'INVALID_VALUE' };
  }
  if (volume.lte(0) || distance.lt(0) || basePrice.lt(0)) {
    return { ok: false, code: 'INVALID_VALUE' };
  }

  return { ok: true, shipment: { id, type, client, date, volume, distance, basePrice } };
}

/**
 * Splits raw records into accepted shipments and rejected records.
 * Priority per record: DUPLICATE_ID -> MISSING_FIELD -> UNKNOWN_TYPE -> UNKNOWN_CLIENT
 * -> INVALID_DATE -> INVALID_VALUE. Every present id is remembered, even when its
 * record is rejected, so a later record with the same id is a DUPLICATE_ID.
 */
export function validateShipments(records: readonly unknown[]): ValidationResult {
  const accepted: Shipment[] = [];
  const rejected: RejectedRecord[] = [];
  const seenIds = new Set<string>();

  for (const record of records) {
    if (!isPlainObject(record)) {
      rejected.push({ id: '', code: 'MISSING_FIELD' });
      continue;
    }

    const id = readIdText(record);
    if (id === null) {
      rejected.push({ id: '', code: 'MISSING_FIELD' });
      continue;
    }

    if (seenIds.has(id)) {
      rejected.push({ id, code: 'DUPLICATE_ID' });
      continue;
    }
    seenIds.add(id);

    const result = checkRecord(record, id);
    if (result.ok) {
      accepted.push(result.shipment);
    } else {
      rejected.push({ id, code: result.code });
    }
  }

  return { accepted, rejected };
}
