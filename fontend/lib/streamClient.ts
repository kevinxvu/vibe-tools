import { getRuntimeConfig } from './runtimeConfig';

/** Called with all the text received so far. */
export type OnText = (text: string) => void;

const IDLE_TIMEOUT = 300_000; // Same limit as apiClient, but between two pieces
const UPDATE_INTERVAL = 80; // Rendering every single piece would be slow

/** Splits a server-sent event stream into events; keeps an unfinished event for the next call. */
export const createEventParser = (onEvent: (event: string, data: string) => void) => {
  let buffer = '';
  return (chunk: string) => {
    buffer += chunk;
    for (let end = buffer.indexOf('\n\n'); end !== -1; end = buffer.indexOf('\n\n')) {
      const lines = buffer.slice(0, end).split('\n');
      buffer = buffer.slice(end + 2);
      const field = (name: string) =>
        lines.filter(line => line.startsWith(`${name}: `)).map(line => line.slice(name.length + 2)).join('\n');
      onEvent(field('event'), field('data'));
    }
  };
};

const errorMessage = (body: any): string | undefined => body?.error?.message;

/**
 * POSTs to an AI endpoint and reports its answer while it is written.
 * Resolves with the final answer, which can differ slightly from the pieces.
 */
export const postStream = async (path: string, body: object | FormData, onText: OnText): Promise<string> => {
  const controller = new AbortController();
  let idleTimer: ReturnType<typeof setTimeout>;
  const keepAlive = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => controller.abort(new Error('The server took too long to answer.')), IDLE_TIMEOUT);
  };

  const isForm = body instanceof FormData;
  const appId = getRuntimeConfig('APP_ID');
  keepAlive();
  try {
    const response = await fetch(`${getRuntimeConfig('API_BASE_URL') || ''}${path}`, {
      method: 'POST',
      headers: {
        Accept: 'text/event-stream, application/json',
        ...(isForm ? {} : { 'Content-Type': 'application/json' }),
        ...(appId ? { 'X-App-Id': appId } : {}),
      },
      body: isForm ? body : JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(errorMessage(await response.json().catch(() => null)) || `Request failed with status code ${response.status}`);
    }
    // A backend without streaming answers with plain JSON
    if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
      return (await response.json()).content;
    }

    let text = '';
    let result: string | undefined;
    let lastUpdate = 0;
    const parse = createEventParser((event, data) => {
      const payload = JSON.parse(data);
      if (event === 'delta') text += payload.text;
      if (event === 'done') result = payload.content;
      if (event === 'error') {
        onText(text);
        throw new Error(errorMessage(payload) || 'The answer was interrupted.');
      }
    });

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      keepAlive();
      parse(decoder.decode(value, { stream: true }));
      if (text && Date.now() - lastUpdate >= UPDATE_INTERVAL) {
        lastUpdate = Date.now();
        onText(text);
      }
    }
    if (result === undefined) {
      if (text) onText(text);
      throw new Error('The connection was lost before the answer was complete.');
    }
    return result;
  } finally {
    clearTimeout(idleTimer!);
  }
};
