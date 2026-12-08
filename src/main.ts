import { join } from 'node:path';
import { DEFAULT_CONFIG, type PricingConfig } from './config.js';
import { calculateDelivery } from './domain/pricing.js';
import type { Shipment } from './domain/types.js';
import { validateShipments } from './domain/validation.js';
import { readJsonArray, writeOutputFile } from './io/files.js';
import { errorReport, priceReport, type PricedShipment } from './reports.js';

function priceAll(shipments: readonly Shipment[], config: PricingConfig): PricedShipment[] {
  const rows: PricedShipment[] = [];
  for (const shipment of shipments) {
    rows.push({ shipment, price: calculateDelivery(shipment, config) });
  }
  return rows;
}

function main(): void {
  const workDir = process.cwd();
  const outputDir = join(workDir, 'output');
  const config = DEFAULT_CONFIG;

  const rawShipments = readJsonArray(join(workDir, 'shipments.json'));
  const { accepted, rejected } = validateShipments(rawShipments);

  writeOutputFile(outputDir, 'errors.csv', errorReport(config, rejected));

  const task1 = priceAll(accepted, config);
  writeOutputFile(outputDir, 'task1.csv', priceReport(config, task1));
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
}
