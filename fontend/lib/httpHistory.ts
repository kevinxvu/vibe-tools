import type { HttpRequestState } from '../types';
import { isSensitiveName, loadToolState, redactHeaders, saveToolState } from './localStorage';

export interface HistoryEntry {
  id: number;
  request: HttpRequestState;
  /** Null if no response was received. */
  status: number | null;
  time: number;
}

const TOOL = 'http-client-history';
const MAX_ENTRIES = 30;
const MAX_BODY_LENGTH = 50_000;

/** Blanks values of query parameters such as ?api_key=… */
const redactUrl = (url: string): string =>
  url.replace(/([?&])([^=&#]+)=([^&#]*)/g, (match, separator, name) =>
    isSensitiveName(name) ? `${separator}${name}=` : match
  );

/** Blanks "password": "…" in JSON and password=… in form bodies. */
const redactBody = (body: string): string =>
  body
    .replace(/"([^"\\]+)"(\s*:\s*)"(?:[^"\\]|\\.)*"/g, (match, name, colon) =>
      isSensitiveName(name) ? `"${name}"${colon}""` : match
    )
    .replace(/(^|&)([\w.\-[\]%]+)=([^&\s]*)/g, (match, separator, name) =>
      isSensitiveName(name) ? `${separator}${name}=` : match
    );

/** Copy of a request that is safe to store: credentials are left out. */
export const redactRequest = (request: HttpRequestState): HttpRequestState => ({
  ...request,
  url: redactUrl(request.url),
  headers: redactHeaders(request.headers),
  params: request.params.map(param => (isSensitiveName(param.key) ? { ...param, value: '' } : param)),
  body: request.body.length > MAX_BODY_LENGTH ? '' : redactBody(request.body),
});

export const loadHistory = (): HistoryEntry[] => loadToolState(TOOL)?.inputs?.entries ?? [];

const save = (entries: HistoryEntry[]) => {
  saveToolState(TOOL, { inputs: { entries }, outputs: {} });
  return entries;
};

/** Puts the request first, replacing an earlier identical one. */
export const addToHistory = (entries: HistoryEntry[], request: HttpRequestState, status: number | null): HistoryEntry[] => {
  const safe = redactRequest(request);
  const key = JSON.stringify(safe);
  const others = entries.filter(entry => JSON.stringify(entry.request) !== key);
  const time = Date.now();
  return save([{ id: time, request: safe, status, time }, ...others].slice(0, MAX_ENTRIES));
};

export const clearHistory = () => save([]);
