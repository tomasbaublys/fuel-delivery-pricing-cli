import { join } from 'node:path';
import { DEFAULT_CONFIG, withWhatIf, type PricingConfig } from './config.js';
import { compareDates, parseDate, type CalendarDate } from './domain/calendar.js';
import { summarizeRange } from './domain/dateRange.js';
import { parseNonNegativeDecimal } from './domain/numberInput.js';
import { calculateDelivery } from './domain/pricing.js';
import type { Shipment } from './domain/types.js';
import { validateShipments } from './domain/validation.js';
import { calculateLateInterest, matchPayments } from './domain/lateInterest.js';
import { readJsonArray, readOptionalJsonArray, writeOutputFile } from './io/files.js';
import { createLineReader, type LineReader } from './io/lineReader.js';
import { askUntilValid, type ParseResult } from './io/prompts.js';
import type { Dec } from './money.js';
import {
  errorReport,
  lateInterestReport,
  priceReport,
  rangeReport,
  type LateInterestRow,
  type PricedShipment,
} from './reports.js';

function priceAll(shipments: readonly Shipment[], config: PricingConfig): PricedShipment[] {
  const rows: PricedShipment[] = [];
  for (const shipment of shipments) {
    rows.push({ shipment, price: calculateDelivery(shipment, config) });
  }
  return rows;
}

/** A missing payments file means "nothing paid"; a broken one is reported but does not stop the run. */
function readPayments(path: string): unknown[] {
  try {
    return readOptionalJsonArray(path);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Warning: could not read payments (${message}); treating every delivery as unpaid.`);
    return [];
  }
}

function buildLateInterestRows(
  task1: readonly PricedShipment[],
  rawPayments: readonly unknown[],
  config: PricingConfig,
): LateInterestRow[] {
  const acceptedIds = new Set<string>();
  for (const { shipment } of task1) {
    acceptedIds.add(shipment.id);
  }
  const paidDates = matchPayments(rawPayments, acceptedIds);

  const rows: LateInterestRow[] = [];
  for (const { shipment, price } of task1) {
    const paidDate = paidDates.get(shipment.id) ?? null;
    rows.push({ id: shipment.id, interest: calculateLateInterest(shipment.date, price.grandTotal, paidDate, config) });
  }
  return rows;
}

function write(text: string): void {
  process.stdout.write(text);
}

function parseRate(line: string): ParseResult<Dec> {
  const value = parseNonNegativeDecimal(line);
  if (value === null) return { ok: false, error: 'Error: please enter a number that is 0 or more.' };
  return { ok: true, value };
}

function parseDateAnswer(line: string): ParseResult<CalendarDate> {
  const date = parseDate(line);
  if (date === null) return { ok: false, error: 'Error: please enter a real date as YYYY-MM-DD or DD/MM/YYYY.' };
  return { ok: true, value: date };
}

function parseEndDate(start: CalendarDate): (line: string) => ParseResult<CalendarDate> {
  return (line) => {
    const result = parseDateAnswer(line);
    if (result.ok && compareDates(result.value, start) < 0) {
      return { ok: false, error: 'Error: End Date must not be before Start Date.' };
    }
    return result;
  };
}

async function run(reader: LineReader): Promise<void> {
  const workDir = process.cwd();
  const outputDir = join(workDir, 'output');
  const config = DEFAULT_CONFIG;

  // Task 1 and errors: written before any question, so they exist even if input runs out.
  const rawShipments = readJsonArray(join(workDir, 'shipments.json'));
  const { accepted, rejected } = validateShipments(rawShipments);
  writeOutputFile(outputDir, 'errors.csv', errorReport(config, rejected));
  const task1 = priceAll(accepted, config);
  writeOutputFile(outputDir, 'task1.csv', priceReport(config, task1));

  // Bonus 2: needs only Task 1 and asks nothing, so it is written before any question.
  const lateRows = buildLateInterestRows(task1, readPayments(join(workDir, 'payments.json')), config);
  writeOutputFile(outputDir, 'bonus2.csv', lateInterestReport(config, lateRows));

  // Task 2: what-if prices.
  const vatPercent = await askUntilValid(reader, 'Enter custom VAT rate for Private clients (%): ', parseRate, write);
  const gasolineExcise = await askUntilValid(reader, 'Enter custom Excise rate for Gasoline: ', parseRate, write);
  const task2 = priceAll(accepted, withWhatIf(config, vatPercent, gasolineExcise));
  writeOutputFile(outputDir, 'task2.csv', priceReport(config, task2));

  // Bonus 1: date range over Task 2 results. A bad End is asked again; Start is kept.
  const start = await askUntilValid(reader, 'Enter Start Date: ', parseDateAnswer, write);
  const end = await askUntilValid(reader, 'Enter End Date: ', parseEndDate(start), write);
  writeOutputFile(outputDir, 'bonus1.csv', rangeReport(config, summarizeRange(task2, start, end)));

  write('\nDone. Results are in the output folder.\n');
}

async function main(): Promise<void> {
  const reader = createLineReader(process.stdin);
  try {
    await run(reader);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Error: ${message}`);
    process.exitCode = 1;
  } finally {
    reader.close();
  }
}

await main();
