function splitCsvLines(raw: string, delimiter: string): string[][] {
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === undefined) {
      continue;
    }
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Parses RFC-4180 CSV text into keyed record objects using the header row. */
export function parseCsv(text: string, delimiter = ','): Record<string, string>[] {
  const rows = splitCsvLines(text, delimiter).filter(
    (cells) => cells.length > 1 || (cells[0] !== undefined && cells[0].trim() !== '')
  );
  const headers = rows[0];
  if (!headers) {
    return [];
  }

  const normalizedHeaders = headers.map((h) => h.trim());
  const records: Record<string, string>[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const cells = rows[i];
    if (!cells) {
      continue;
    }
    const record: Record<string, string> = {};
    for (let c = 0; c < normalizedHeaders.length; c += 1) {
      const key = normalizedHeaders[c];
      if (!key) {
        continue;
      }
      record[key] = (cells[c] ?? '').trim();
    }
    records.push(record);
  }

  return records;
}
