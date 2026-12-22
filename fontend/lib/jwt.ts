import CryptoJS from 'crypto-js';

// crypto-js rather than Web Crypto, which is unavailable on plain-HTTP deployments
const SIGNERS = {
  HS256: CryptoJS.HmacSHA256,
  HS384: CryptoJS.HmacSHA384,
  HS512: CryptoJS.HmacSHA512,
};

export type JwtAlgorithm = keyof typeof SIGNERS;
export const JWT_ALGORITHMS = Object.keys(SIGNERS) as JwtAlgorithm[];

export const isSupportedAlgorithm = (alg: unknown): alg is JwtAlgorithm =>
  JWT_ALGORITHMS.includes(alg as JwtAlgorithm);

/** Base64url HMAC signature of "header.payload". */
export const signJwt = (alg: JwtAlgorithm, secret: string, data: string): string =>
  CryptoJS.enc.Base64.stringify(SIGNERS[alg](data, secret))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
  ['second', 1],
];

/** e.g. "in 5 minutes" or "2 days ago". */
export const relativeTime = (seconds: number, language: string): string => {
  const [unit, size] = UNITS.find(([, length]) => Math.abs(seconds) >= length) ?? UNITS[UNITS.length - 1];
  return new Intl.RelativeTimeFormat(language).format(Math.trunc(seconds / size), unit);
};

export interface JwtValidity {
  status: 'active' | 'expired' | 'notYetValid';
  /** Seconds until (or, if negative, since) the time that decides the status. */
  seconds: number;
}

/** Reads the exp and nbf claims, or returns null if the token never expires. */
export const getValidity = (payload: unknown, nowMs: number): JwtValidity | null => {
  if (!payload || typeof payload !== 'object') return null;
  const { exp, nbf } = payload as { exp?: unknown; nbf?: unknown };
  const now = nowMs / 1000;
  if (typeof exp === 'number' && exp <= now) return { status: 'expired', seconds: Math.floor(exp - now) };
  if (typeof nbf === 'number' && nbf > now) return { status: 'notYetValid', seconds: Math.ceil(nbf - now) };
  return typeof exp === 'number' ? { status: 'active', seconds: Math.ceil(exp - now) } : null;
};
