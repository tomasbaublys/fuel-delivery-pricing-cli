/** Quotes a cell only when it contains a comma, quote or line break (RFC 4180). */
function escapeCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/** Builds the file text: author line, header line, one line per row, trailing newline. */
export function toCsv(authorName: string, header: readonly string[], rows: readonly (readonly string[])[]): string {
  const lines: string[] = [authorName, header.join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(','));
  }
  return lines.join('\n') + '\n';
}
