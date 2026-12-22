import { removeAccents } from './text';

export const DELIMITERS = [',', ';', '\t', '|'] as const;

export type ColumnType = 'number' | 'date' | 'boolean' | 'text';

export interface Column {
  name: string;
  type: ColumnType;
  /** Comparable value of a cell, or null if it is empty. */
  toNumber: (value: string) => number | null;
}

export interface CsvTable {
  delimiter: string;
  hasHeader: boolean;
  columns: Column[];
  rows: string[][];
  /** Rows whose number of cells differs from the rest; missing cells are filled with ''. */
  unevenRows: number;
  /** A quoted cell never ends, so the rest of the text ended up in it. */
  unclosedQuote: boolean;
}

/** Splits CSV text (RFC 4180, any line ending) into rows, skipping blank lines. */
export const parseRows = (text: string, delimiter: string, maxRows = Infinity) => {
  const rows: string[][] = [];
  let row: string[] = [];
  let unclosedQuote = false;
  let pos = 0;

  const endRow = () => {
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
  };

  while (pos < text.length && rows.length < maxRows) {
    let value = '';
    if (text[pos] === '"') {
      pos++;
      for (;;) {
        const quote = text.indexOf('"', pos);
        if (quote === -1) {
          value += text.slice(pos);
          pos = text.length;
          unclosedQuote = true;
          break;
        }
        value += text.slice(pos, quote);
        pos = quote + 1;
        if (text[pos] !== '"') break;
        value += '"';
        pos++;
      }
    }
    // Plain cell, or stray text after a closing quote
    const start = pos;
    while (pos < text.length && text[pos] !== delimiter && text[pos] !== '\n' && text[pos] !== '\r') pos++;
    row.push(value + text.slice(start, pos));

    if (text[pos] === delimiter) {
      pos++;
      if (pos === text.length) row.push('');
      else continue;
    } else if (text[pos] === '\r' && text[pos + 1] === '\n') {
      pos += 2;
    } else {
      pos++;
    }
    endRow();
  }
  if (row.length) endRow();

  return { rows, unclosedQuote };
};

/** Picks the delimiter that splits the first rows into the most consistent columns. */
export const detectDelimiter = (text: string): string => {
  const sample = text.slice(0, 100_000);
  let best: string = ',';
  let bestScore = 0;
  for (const delimiter of DELIMITERS) {
    const { rows } = parseRows(sample, delimiter, 50);
    const counts = new Map<number, number>();
    rows.forEach(row => counts.set(row.length, (counts.get(row.length) ?? 0) + 1));
    const [width = 1, frequency = 0] = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] ?? [];
    // Consistency matters more than the number of columns
    const score = width > 1 ? (frequency / rows.length) * 100 + Math.min(width, 50) / 50 : 0;
    if (score > bestScore) {
      best = delimiter;
      bestScore = score;
    }
  }
  return best;
};

// ── Column types ───────────────────────────────────────────────────────────────

const stripUnits = (value: string) => value.replace(/[\s$€£¥₫%]/g, '');
const PLAIN = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const COMMA_GROUPS = /^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/; // 1,234.5
const DOT_GROUPS = /^[+-]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/; // 1.234,5

/** Codes such as 0123 or 20-digit ids would lose digits as numbers. */
const isCode = (value: string) => /^[+-]?0\d/.test(value) || value.replace(/\D/g, '').length > 15;

const ISO_DATE = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:[.,]\d+)?)?\s*(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const LOCAL_DATE = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;

const toTimestamp = (y: string, m: string, d: string, h = '0', min = '0', s = '0'): number | null => {
  const date = new Date(Date.UTC(+y, +m - 1, +d, +h, +min, +s));
  return date.getUTCMonth() === +m - 1 && date.getUTCDate() === +d ? date.getTime() : null;
};

const parseDate = (value: string, monthFirst: boolean): number | null => {
  const iso = ISO_DATE.exec(value);
  if (iso) return toTimestamp(iso[1], iso[2], iso[3], iso[4], iso[5], iso[6]);
  const local = LOCAL_DATE.exec(value);
  if (!local) return null;
  const [, first, second, year, h, min, s] = local;
  return monthFirst ? toTimestamp(year, first, second, h, min, s) : toTimestamp(year, second, first, h, min, s);
};

const BOOLEAN = /^(true|false)$/i;

const orNull = (parse: (value: string) => number | null) => (raw: string) => {
  const value = raw.trim();
  return value ? parse(value) : null;
};

const detectColumn = (name: string, values: string[]): Column => {
  const filled = values.map(value => value.trim()).filter(Boolean);
  const text: Column = { name, type: 'text', toNumber: () => null };
  if (!filled.length) return text;

  if (filled.every(value => BOOLEAN.test(value))) {
    return { name, type: 'boolean', toNumber: orNull(value => (/^true$/i.test(value) ? 1 : 0)) };
  }

  const isNumber = (...formats: RegExp[]) =>
    filled.every(raw => {
      const value = stripUnits(raw);
      return formats.some(format => format.test(value)) && !isCode(value);
    });
  if (isNumber(PLAIN, COMMA_GROUPS)) {
    return { name, type: 'number', toNumber: orNull(value => Number(stripUnits(value).replace(/,/g, ''))) };
  }
  if (isNumber(DOT_GROUPS)) {
    return { name, type: 'number', toNumber: orNull(value => Number(stripUnits(value).replace(/\./g, '').replace(',', '.'))) };
  }

  // Day first, unless only month first fits every value
  for (const monthFirst of [false, true]) {
    if (filled.every(value => parseDate(value, monthFirst) !== null)) {
      return { name, type: 'date', toNumber: orNull(value => parseDate(value, monthFirst)) };
    }
  }
  return text;
};

const looksLikeHeader = (rows: string[][]): boolean => {
  const first = rows[0].map(cell => cell.trim());
  return (
    rows.length > 1 &&
    first.every(cell => cell && !PLAIN.test(stripUnits(cell)) && parseDate(cell, false) === null && !BOOLEAN.test(cell)) &&
    new Set(first).size === first.length
  );
};

const uniqueNames = (names: string[]): string[] => {
  const used = new Set<string>();
  return names.map((raw, i) => {
    const base = raw.trim() || `Column ${i + 1}`;
    let name = base;
    for (let n = 2; used.has(name); n++) name = `${base} (${n})`;
    used.add(name);
    return name;
  });
};

export interface CsvOptions {
  delimiter?: string;
  hasHeader?: boolean;
}

export const parseCsv = (source: string, options: CsvOptions = {}): CsvTable | null => {
  let text = source.replace(/^\uFEFF/, '');
  // Excel writes its delimiter in an optional first line
  const separator = /^sep=(.)(\r\n|\r|\n)/i.exec(text);
  if (separator) text = text.slice(separator[0].length);

  const delimiter = options.delimiter ?? separator?.[1] ?? detectDelimiter(text);
  const { rows: all, unclosedQuote } = parseRows(text, delimiter);
  if (!all.length) return null;

  const hasHeader = options.hasHeader ?? looksLikeHeader(all);
  const width = all.reduce((max, row) => Math.max(max, row.length), 0);
  let unevenRows = 0;
  const rows = (hasHeader ? all.slice(1) : all).map(row => {
    if (row.length === (hasHeader ? all[0].length : width)) {
      return row.length === width ? row : [...row, ...Array(width - row.length).fill('')];
    }
    unevenRows++;
    return [...row, ...Array(width - row.length).fill('')];
  });
  const names = uniqueNames(Array.from({ length: width }, (_, i) => (hasHeader ? all[0][i] ?? '' : '')));

  return {
    delimiter,
    hasHeader,
    rows,
    unevenRows,
    unclosedQuote,
    columns: names.map((name, i) => detectColumn(name, rows.map(row => row[i]))),
  };
};

// ── Queries ────────────────────────────────────────────────────────────────────

/** Ignores case and accents, so "ha noi" finds "Hà Nội". */
export const searchKey = (value: string) => removeAccents(value).toLowerCase();

export interface Sort {
  column: number;
  descending: boolean;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Sorts by the type of the column. Empty cells stay last in both directions. */
export const sortRows = (rows: string[][], columns: Column[], { column, descending }: Sort): string[][] => {
  const { type, toNumber } = columns[column];
  const direction = descending ? -1 : 1;
  const keyed = rows.map(row => ({
    row,
    key: type === 'text' ? row[column].trim() || null : toNumber(row[column]),
  }));
  keyed.sort((a, b) => {
    if (a.key === null || b.key === null) return Number(a.key === null) - Number(b.key === null);
    const order = type === 'text' ? collator.compare(a.key as string, b.key as string) : (a.key as number) - (b.key as number);
    return order * direction;
  });
  return keyed.map(({ row }) => row);
};

// ── Import and export ──────────────────────────────────────────────────────────

/** Decodes a file as UTF-8 or UTF-16, falling back to the legacy Vietnamese code page. */
export const decodeCsv = (buffer: ArrayBuffer): string => {
  const [a, b] = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (a === 0xff && b === 0xfe) return new TextDecoder('utf-16le').decode(buffer);
  if (a === 0xfe && b === 0xff) return new TextDecoder('utf-16be').decode(buffer);
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder('windows-1258').decode(buffer).normalize('NFC');
  }
  if (text.includes('\0')) throw new Error('Not a text file');
  return text;
};

export const toCsv = (columns: Pick<Column, 'name'>[], rows: string[][], delimiter: string): string => {
  const quote = (value: string) =>
    value.includes(delimiter) || /["\r\n]|^\s|\s$/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  return [columns.map(column => column.name), ...rows].map(row => row.map(quote).join(delimiter)).join('\r\n');
};

export const toJson = (columns: Column[], rows: string[][]): string =>
  JSON.stringify(
    rows.map(row =>
      Object.fromEntries(
        columns.map(({ name, type, toNumber }, i) => {
          if (!row[i].trim()) return [name, null];
          if (type === 'number') return [name, toNumber(row[i])];
          return [name, type === 'boolean' ? toNumber(row[i]) === 1 : row[i]];
        })
      )
    ),
    null,
    2
  );
