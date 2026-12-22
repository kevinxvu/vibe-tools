import { parseCsv, searchKey, toCsv, toJson } from './csv';

const TOKEN = /"(?:[^"\\]|\\.)*"|[{}[\]:,]|[^\s{}[\]:,"]+/g;

/**
 * Re-indents (or, with an empty indent, minifies) JSON by moving whitespace only.
 * Unlike JSON.stringify(JSON.parse(x)), values keep their exact source text, so
 * big integers and decimals such as 1.0 are not altered. Throws on invalid JSON.
 */
export const formatJson = (json: string, indent = ''): string => {
  JSON.parse(json);
  const tokens = json.match(TOKEN) ?? [];
  if (!indent) return tokens.join('');

  let depth = 0;
  let out = '';
  const newLine = () => '\n' + indent.repeat(depth);

  tokens.forEach((token, i) => {
    const previous = tokens[i - 1];
    if (token === '{' || token === '[') {
      depth += 1;
      out += token;
      if (tokens[i + 1] !== '}' && tokens[i + 1] !== ']') out += newLine();
    } else if (token === '}' || token === ']') {
      depth -= 1;
      if (previous !== '{' && previous !== '[') out += newLine();
      out += token;
    } else if (token === ',') {
      out += token + newLine();
    } else if (token === ':') {
      out += ': ';
    } else {
      out += token;
    }
  });
  return out;
};

/** A number whose source text cannot be represented exactly by a JS number. */
export class RawNumber {
  constructor(readonly source: string) {}
}

/** JSON.parse that keeps the source text of numbers JS would round, where supported. */
export const parseJsonExact = (json: string): any =>
  JSON.parse(json, function (_key: string, value: any, context?: { source?: string }) {
    return typeof value === 'number' && context?.source && String(value) !== context.source
      ? new RawNumber(context.source)
      : value;
  } as (key: string, value: any) => any);

/** JSON.stringify for values from parseJsonExact. */
export const stringifyExact = (value: any, indent = ''): string => {
  const compact = (item: any): string => {
    if (item instanceof RawNumber) return item.source;
    if (Array.isArray(item)) return `[${item.map(compact).join(',')}]`;
    if (item && typeof item === 'object') {
      return `{${Object.keys(item).map(key => `${JSON.stringify(key)}:${compact(item[key])}`).join(',')}}`;
    }
    return JSON.stringify(item);
  };
  return indent ? formatJson(compact(value), indent) : compact(value);
};

// ── Paths and search ───────────────────────────────────────────────────────────

/** JSONPath of a child, e.g. $.items[0]["first name"] */
export const childPath = (parent: string, key: string, inArray: boolean): string => {
  if (inArray) return `${parent}[${key}]`;
  return /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`;
};

export interface JsonMatch {
  path: string;
  /** Paths of the nodes to open to see the match, outermost first. */
  ancestors: string[];
}

/** Finds the nodes whose key or simple value contains the query, ignoring case and accents. */
export const searchJson = (root: any, query: string, limit = 1000): JsonMatch[] => {
  const needle = searchKey(query.trim());
  const matches: JsonMatch[] = [];
  if (!needle) return matches;

  const visit = (value: any, path: string, key: string | null, ancestors: string[]) => {
    if (matches.length >= limit) return;
    const isBranch = value && typeof value === 'object' && !(value instanceof RawNumber);
    const text = value instanceof RawNumber ? value.source : isBranch ? '' : String(value);
    if ((key !== null && searchKey(key).includes(needle)) || (!isBranch && searchKey(text).includes(needle))) {
      matches.push({ path, ancestors });
    }
    if (!isBranch) return;
    const inArray = Array.isArray(value);
    const nextAncestors = [...ancestors, path];
    for (const child of Object.keys(value)) {
      visit(value[child], childPath(path, child, inArray), inArray ? null : child, nextAncestors);
    }
  };
  visit(root, '$', null, []);
  return matches;
};

// ── CSV ────────────────────────────────────────────────────────────────────────

const isRecord = (value: any) =>
  value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof RawNumber);

/** One row per array item; nested objects become dotted columns. Null if there is nothing to tabulate. */
export const jsonToCsv = (data: any): string | null => {
  const items: any[] = Array.isArray(data) ? data : isRecord(data) ? [data] : [];
  if (!items.length || !items.every(isRecord)) return null;

  const names = new Map<string, number>();
  const records = items.map(item => {
    const cells = new Map<string, string>();
    const collect = (value: any, name: string) => {
      if (isRecord(value) && Object.keys(value).length) {
        Object.keys(value).forEach(key => collect(value[key], name ? `${name}.${key}` : key));
        return;
      }
      if (!names.has(name)) names.set(name, names.size);
      cells.set(name, value === null ? '' : typeof value === 'string' ? value : stringifyExact(value));
    };
    Object.keys(item).forEach(key => collect(item[key], key));
    return cells;
  });
  if (!names.size) return null;
  const columns = [...names.keys()];
  return toCsv(columns.map(name => ({ name })), records.map(cells => columns.map(name => cells.get(name) ?? '')), ',');
};

/** JSON array for CSV text, or null if the text does not look like a table. */
export const csvToJson = (text: string): string | null => {
  const table = parseCsv(text, { hasHeader: true });
  if (!table || !table.rows.length || table.columns.length < 2 || table.unclosedQuote) return null;
  return toJson(table.columns, table.rows);
};
