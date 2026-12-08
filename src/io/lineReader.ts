import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';

export interface LineReader {
  /** Next input line without its line ending, or null once the input has ended. */
  nextLine(): Promise<string | null>;
  close(): void;
}

/**
 * One readline interface for the whole run. Lines are queued as they arrive, so
 * piped input that comes in arbitrary chunks (or all at once) is never lost.
 * Handles CRLF line endings and a leading UTF-8 BOM.
 */
export function createLineReader(input: Readable): LineReader {
  const rl = createInterface({ input, crlfDelay: Infinity, terminal: false });
  const queue: string[] = [];
  const waiting: ((line: string | null) => void)[] = [];
  let ended = false;
  let isFirstLine = true;

  rl.on('line', (raw: string) => {
    let line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    if (isFirstLine) {
      line = line.replace(/^﻿/, '');
      isFirstLine = false;
    }
    const resolve = waiting.shift();
    if (resolve) {
      resolve(line);
    } else {
      queue.push(line);
    }
  });

  rl.on('close', () => {
    ended = true;
    for (const resolve of waiting.splice(0)) {
      resolve(null);
    }
  });

  return {
    nextLine(): Promise<string | null> {
      const queued = queue.shift();
      if (queued !== undefined) return Promise.resolve(queued);
      if (ended) return Promise.resolve(null);
      return new Promise((resolve) => waiting.push(resolve));
    },
    close(): void {
      rl.close();
    },
  };
}
