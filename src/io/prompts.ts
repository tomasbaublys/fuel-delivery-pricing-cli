import type { LineReader } from './lineReader.js';

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export class InputEndedError extends Error {
  constructor(prompt: string) {
    super(`Input ended before an answer to "${prompt.trim()}" was given`);
  }
}

/** Prints the prompt and reads lines until one parses; prints the error after each bad line. */
export async function askUntilValid<T>(
  reader: LineReader,
  prompt: string,
  parse: (line: string) => ParseResult<T>,
  write: (text: string) => void,
): Promise<T> {
  for (;;) {
    write(prompt);
    const line = await reader.nextLine();
    if (line === null) {
      write('\n');
      throw new InputEndedError(prompt);
    }
    const result = parse(line);
    if (result.ok) return result.value;
    write(`\n${result.error}\n`);
  }
}
