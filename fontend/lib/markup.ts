// ── XML ───────────────────────────────────────────────────────────────────────

const XML_TOKEN =
  /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^[>"']|"[^"]*"|'[^']*'|\[[\s\S]*?\])*>|<(?:[^<>"']|"[^"]*"|'[^']*')*>|[^<]+/g;

interface XmlElement {
  open: string;
  close: string;
  children: (XmlElement | string)[];
}

const parseXml = (xml: string): XmlElement => {
  const root: XmlElement = { open: '', close: '', children: [] };
  const stack = [root];
  const tokens = xml.match(XML_TOKEN) ?? [];
  if (tokens.join('') !== xml) throw new Error('Malformed XML');

  for (const token of tokens) {
    const parent = stack[stack.length - 1];
    if (token.startsWith('</')) {
      if (stack.length === 1) throw new Error('Unexpected closing tag');
      parent.close = token;
      stack.pop();
    } else if (/^<[^!?]/.test(token) && !token.endsWith('/>')) {
      const element: XmlElement = { open: token, close: '', children: [] };
      parent.children.push(element);
      stack.push(element);
    } else {
      parent.children.push(token);
    }
  }
  if (stack.length !== 1) throw new Error('Unclosed tag');
  return root;
};

const isBlank = (node: XmlElement | string) => typeof node === 'string' && !node.trim();
const isText = (node: XmlElement | string) =>
  typeof node === 'string' && (node.startsWith('<![CDATA[') || (!node.startsWith('<') && !!node.trim()));

/** Whitespace is only insignificant when an element holds nothing but markup. */
const keepsWhitespace = (element: XmlElement) =>
  element.children.some(isText) ||
  element.children.every(isBlank) ||
  /\sxml:space\s*=\s*["']preserve["']/.test(element.open);

const verbatim = (node: XmlElement | string): string =>
  typeof node === 'string' ? node : node.open + node.children.map(verbatim).join('') + node.close;

/**
 * Formats XML by changing whitespace between tags only. Text, mixed content,
 * CDATA and comments are kept as they are. An empty indent minifies.
 */
export const formatXml = (xml: string, indent = ''): string => {
  const eol = indent ? '\n' : '';
  const render = (node: XmlElement | string, depth: number): string => {
    const pad = indent.repeat(depth);
    if (typeof node === 'string' || keepsWhitespace(node)) return pad + verbatim(node);
    const children = node.children.filter(child => !isBlank(child)).map(child => render(child, depth + 1));
    return [pad + node.open, ...children, pad + node.close].join(eol);
  };
  return parseXml(xml.trim()).children.filter(child => !isBlank(child)).map(child => render(child, 0)).join(eol);
};

// ── HTML ──────────────────────────────────────────────────────────────────────

const HTML_VERBATIM = /<!--[\s\S]*?-->|<(script|style|pre|textarea)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>/gi;

/**
 * Runs an HTML whitespace transform while keeping comments and elements whose
 * whitespace is significant (scripts, styles, pre, textarea) untouched.
 */
export const transformHtml = (html: string, transform: (html: string) => string): string => {
  const blocks: string[] = [];
  const masked = html.replace(HTML_VERBATIM, block => `<vt-verbatim-${blocks.push(block) - 1}/>`);
  return transform(masked).replace(/<vt-verbatim-(\d+)\/>/g, (_match, index) => blocks[Number(index)]);
};
