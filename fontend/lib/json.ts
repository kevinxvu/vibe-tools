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
