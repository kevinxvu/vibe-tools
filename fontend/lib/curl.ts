export interface ParsedCurl {
  method: string;
  url: string;
  headers: { key: string; value: string }[];
  body: string;
}

const ANSI_ESCAPES: Record<string, string> = { n: '\n', r: '\r', t: '\t' };

/** Splits a command line into arguments following POSIX shell quoting rules. */
const tokenize = (command: string): string[] => {
  const args: string[] = [];
  let current: string | null = null;
  let i = 0;

  while (i < command.length) {
    const char = command[i];

    if (/\s/.test(char)) {
      if (current !== null) args.push(current);
      current = null;
      i += 1;
      continue;
    }

    if (char === '\\') {
      const continuation = command.slice(i + 1).match(/^\r?\n/);
      if (continuation) {
        i += 1 + continuation[0].length;
        continue;
      }
      current = (current ?? '') + (command[i + 1] ?? '');
      i += 2;
      continue;
    }

    // $'...' is what browsers emit from "Copy as cURL" for bodies with special characters
    const ansi = char === '$' && command[i + 1] === "'";
    if (char === "'" || char === '"' || ansi) {
      const quote = ansi ? "'" : char;
      i += ansi ? 2 : 1;
      current = current ?? '';
      while (i < command.length && command[i] !== quote) {
        if (command[i] === '\\' && ansi) {
          const unicode = command.slice(i).match(/^\\u([0-9a-fA-F]{4})/);
          if (unicode) {
            current += String.fromCharCode(parseInt(unicode[1], 16));
            i += 6;
          } else {
            const next = command[i + 1] ?? '';
            current += ANSI_ESCAPES[next] ?? next;
            i += 2;
          }
        } else if (command[i] === '\\' && quote === '"' && /["\\$`\n]/.test(command[i + 1] ?? '')) {
          if (command[i + 1] !== '\n') current += command[i + 1];
          i += 2;
        } else {
          current += command[i];
          i += 1;
        }
      }
      if (i >= command.length) throw new Error('Unclosed quote');
      i += 1;
      continue;
    }

    current = (current ?? '') + char;
    i += 1;
  }

  if (current !== null) args.push(current);
  return args;
};

const DATA_FLAGS = ['-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--data-urlencode', '--json'];
const HEADER_SHORTCUTS: Record<string, string> = {
  '-A': 'User-Agent', '--user-agent': 'User-Agent',
  '-b': 'Cookie', '--cookie': 'Cookie',
  '-e': 'Referer', '--referer': 'Referer',
};
// Flags whose value must be skipped so it is not mistaken for the URL
const IGNORED_FLAGS_WITH_VALUE = [
  '-o', '--output', '-m', '--max-time', '--connect-timeout', '-x', '--proxy', '-F', '--form',
  '-w', '--write-out', '--retry', '--cacert', '--cert', '-E', '--key', '-c', '--cookie-jar', '--resolve',
];
const SHORT_FLAGS_WITH_VALUE = /^-[XHdAbeumoxFwEc]./;

export const parseCurl = (command: string): ParsedCurl => {
  const args = tokenize(command.trim());
  if (args[0]?.toLowerCase() === 'curl') args.shift();

  let method = '';
  let url = '';
  let asQuery = false;
  const headers: ParsedCurl['headers'] = [];
  const data: string[] = [];
  const hasHeader = (name: string) => headers.some(h => h.key.toLowerCase() === name);

  for (let i = 0; i < args.length; i += 1) {
    let flag = args[i];
    let inline: string | undefined;
    if (/^--[\w-]+=/.test(flag)) {
      const at = flag.indexOf('=');
      inline = flag.slice(at + 1);
      flag = flag.slice(0, at);
    } else if (SHORT_FLAGS_WITH_VALUE.test(flag)) {
      inline = flag.slice(2);
      flag = flag.slice(0, 2);
    }
    const value = () => {
      if (inline !== undefined) return inline;
      i += 1;
      return args[i] ?? '';
    };

    if (flag === '-X' || flag === '--request') {
      method = value().toUpperCase();
    } else if (flag === '-H' || flag === '--header') {
      const header = value();
      const at = header.indexOf(':');
      if (at > 0) headers.push({ key: header.slice(0, at).trim(), value: header.slice(at + 1).trim() });
    } else if (DATA_FLAGS.includes(flag)) {
      data.push(value());
      if (flag === '--json' && !hasHeader('content-type')) {
        headers.push({ key: 'Content-Type', value: 'application/json' });
      }
    } else if (HEADER_SHORTCUTS[flag]) {
      headers.push({ key: HEADER_SHORTCUTS[flag], value: value() });
    } else if (flag === '-u' || flag === '--user') {
      const bytes = new TextEncoder().encode(value());
      headers.push({ key: 'Authorization', value: `Basic ${btoa(String.fromCharCode(...bytes))}` });
    } else if (flag === '--url') {
      url = value();
    } else if (flag === '-I' || flag === '--head') {
      method = method || 'HEAD';
    } else if (flag === '-G' || flag === '--get') {
      asQuery = true;
    } else if (IGNORED_FLAGS_WITH_VALUE.includes(flag)) {
      value();
    } else if (!flag.startsWith('-') && !url) {
      url = flag;
    }
  }

  if (!url) throw new Error('No URL found');
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(url)) url = `http://${url}`;

  let body = data.join('&');
  if (asQuery && body) {
    url += (url.includes('?') ? '&' : '?') + body;
    body = '';
  }
  return { method: method || (body ? 'POST' : 'GET'), url, headers, body };
};
