import { describe, expect, it } from 'vitest';
import { parseCsv } from '../../src/domain/csv.js';

describe('domain/csv', () => {
  it('parses comma-delimited CSV with BOM, CRLF and escaped quotes', () => {
    const input =
      '\uFEFF"COL_A","COL_B","COL_C"\r\n' +
      '1,"Carrer de ""Balmes"", 100",Barcelona\r\n' +
      '2,"Simple",Gràcia\r\n';
    const rows = parseCsv(input, ',');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      COL_A: '1',
      COL_B: 'Carrer de "Balmes", 100',
      COL_C: 'Barcelona'
    });
    expect(rows[1]?.COL_C).toBe('Gràcia');
  });

  it('parses semicolon-delimited terraces CSV and skips blank lines', () => {
    const input = '"EMPLACAMENT";"TAULES";"CADIRES"\n"AV. GAUDI, 46";12.00;48.00\n\n';
    const rows = parseCsv(input, ';');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({
      EMPLACAMENT: 'AV. GAUDI, 46',
      TAULES: '12.00',
      CADIRES: '48.00'
    });
  });

  it('returns empty array for empty CSV input', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('\n\r\n')).toEqual([]);
  });
});
