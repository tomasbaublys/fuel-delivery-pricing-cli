import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Reads a JSON file that must contain an array. Strips a UTF-8 BOM if present. */
export function readJsonArray(path: string): unknown[] {
  const text = readFileSync(path, 'utf8').replace(/^﻿/, '');
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data)) {
    throw new Error(`${path} must contain a JSON array`);
  }
  return data;
}

/** Like readJsonArray, but a missing file means an empty list. */
export function readOptionalJsonArray(path: string): unknown[] {
  if (!existsSync(path)) return [];
  return readJsonArray(path);
}

export function writeOutputFile(outputDir: string, fileName: string, content: string): void {
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, fileName), content, 'utf8');
}
