vi.hoisted(() => {
  // runtimeConfig reads it when it is imported
  (globalThis as any).window = { location: { origin: 'http://app.test' } };
});
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCsv, sortRows } from '../lib/csv';
import { parseCurl } from '../lib/curl';
import { addToHistory, loadHistory, redactRequest } from '../lib/httpHistory';
import { childPath, csvToJson, formatJson, jsonToCsv, parseJsonExact, searchJson, stringifyExact } from '../lib/json';
import { formatXml } from '../lib/markup';
import { createEventParser, postStream } from '../lib/streamClient';
import type { HttpRequestState } from '../types';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
});

describe('json', () => {
  it('keeps numbers as written', () => {
    expect(formatJson('{"id":12345678901234567890,"n":1.0}', '  ')).toBe('{\n  "id": 12345678901234567890,\n  "n": 1.0\n}');
    expect(stringifyExact(parseJsonExact('{"a":[12345678901234567890,null,"x"]}'))).toBe('{"a":[12345678901234567890,null,"x"]}');
  });

  it('builds paths', () => {
    expect(childPath('$', 'items', false)).toBe('$.items');
    expect(childPath('$.items', '0', true)).toBe('$.items[0]');
    expect(childPath('$', 'first name', false)).toBe('$["first name"]');
  });

  it('finds keys and values without accents', () => {
    const data = { users: [{ city: 'Hà Nội' }, { city: 'Huế' }], 'thành phố': 1 };
    expect(searchJson(data, 'ha noi')).toEqual([{ path: '$.users[0].city', ancestors: ['$', '$.users', '$.users[0]'] }]);
    expect(searchJson(data, 'thanh pho').map(match => match.path)).toEqual(['$["thành phố"]']);
    expect(searchJson(data, ' ')).toEqual([]);
    expect(searchJson(data, 'city', 1)).toHaveLength(1);
  });

  it('converts to CSV', () => {
    expect(jsonToCsv(parseJsonExact('[{"id":12345678901234567890,"a":{"b":"x,y"}},{"id":2,"tags":["t"],"n":null}]'))).toBe(
      'id,a.b,tags,n\r\n12345678901234567890,"x,y",,\r\n2,,"[""t""]",'
    );
    expect(jsonToCsv([1, 2])).toBeNull();
    expect(jsonToCsv([])).toBeNull();
  });

  it('converts from CSV', () => {
    expect(JSON.parse(csvToJson('id;name;phone\n1;An;0912\n2;"B;c";')!)).toEqual([
      { id: 1, name: 'An', phone: '0912' },
      { id: 2, name: 'B;c', phone: null },
    ]);
    expect(csvToJson('just some text')).toBeNull();
  });
});

describe('csv, curl and xml', () => {
  it('sorts by column type with empty cells last', () => {
    const table = parseCsv('n\t s\n10\ta\n\tb\n9\tc')!;
    expect(sortRows(table.rows, table.columns, { column: 0, descending: false }).map(row => row[0])).toEqual(['9', '10', '']);
  });

  it('reads the whole body of a cURL command', () => {
    const { method, body } = parseCurl(`curl https://a.test -H 'X: 1' -d '{"a": "b c"}'`);
    expect([method, body]).toEqual(['POST', '{"a": "b c"}']);
  });

  it('does not alter XML text', () => {
    expect(formatXml('<a><b>one\ntwo</b><!-- c --></a>', '  ')).toContain('one\ntwo');
  });
});

describe('http history', () => {
  const request: HttpRequestState = {
    method: 'POST',
    url: 'https://a.test/x?api_key=s3cret&page=2',
    headers: [{ key: 'Authorization', value: 'Bearer s3cret' }, { key: 'Accept', value: '*/*' }],
    params: [{ key: 'api_key', value: 's3cret' }, { key: 'page', value: '2' }],
    body: '{"user":"an","password":"s3cret\\"x","max_tokens":5}',
    bodyType: 'json',
  };

  it('never stores credentials', () => {
    addToHistory([], request, 200);
    addToHistory([], { ...request, bodyType: 'text', body: 'user=an&password=s3cret&x=1' }, 200);
    expect([...store.values()].join()).not.toContain('s3cret');
    const safe = redactRequest(request);
    expect(safe.url).toBe('https://a.test/x?api_key=&page=2');
    expect(safe.body).toBe('{"user":"an","password":"","max_tokens":5}');
    expect(request.headers[0].value).toBe('Bearer s3cret');
  });

  it('keeps the newest of identical requests', () => {
    const once = addToHistory([], request, 500);
    expect(addToHistory(once, request, 200).map(entry => entry.status)).toEqual([200]);
    expect(loadHistory()).toHaveLength(1);
  });
});

describe('streaming', () => {
  const respond = (chunks: string[], contentType = 'text/event-stream', status = 200) => {
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        chunks.forEach(chunk => controller.enqueue(encoder.encode(chunk)));
        controller.close();
      },
    });
    vi.stubGlobal('fetch', async () => new Response(body, { status, headers: { 'content-type': contentType } }));
  };

  it('joins events split across chunks', () => {
    const events: string[][] = [];
    const parse = createEventParser((event, data) => events.push([event, data]));
    parse('event: delta\nda');
    parse('ta: {"a":1}\n');
    parse('\nevent: done\ndata: {}\n\n');
    expect(events).toEqual([['delta', '{"a":1}'], ['done', '{}']]);
  });

  it('reports the text, then resolves with the final answer', async () => {
    respond(['event: delta\ndata: {"text":"```a"}\n\n', 'event: done\ndata: {"content":"a"}\n\n']);
    const onText = vi.fn();
    await expect(postStream('/x', {}, onText)).resolves.toBe('a');
    expect(onText).toHaveBeenCalledWith('```a');
  });

  it('rejects interrupted answers but shows what arrived', async () => {
    const onText = vi.fn();
    respond(['event: delta\ndata: {"text":"part"}\n\n']);
    await expect(postStream('/x', {}, onText)).rejects.toThrow('connection was lost');
    respond(['event: delta\ndata: {"text":"part"}\n\nevent: error\ndata: {"error":{"message":"Budget used up"}}\n\n']);
    await expect(postStream('/x', {}, onText)).rejects.toThrow('Budget used up');
    expect(onText).toHaveBeenLastCalledWith('part');
  });

  it('accepts plain JSON answers and errors', async () => {
    respond(['{"content":"plain"}'], 'application/json');
    await expect(postStream('/x', {}, () => {})).resolves.toBe('plain');
    respond(['{"error":{"message":"Bad input"}}'], 'application/json', 400);
    await expect(postStream('/x', {}, () => {})).rejects.toThrow('Bad input');
  });
});
