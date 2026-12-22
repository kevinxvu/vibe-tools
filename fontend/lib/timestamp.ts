export type TimeUnit = 's' | 'ms' | 'us' | 'ns';

const DIGITS: Record<TimeUnit, number> = { s: 9, ms: 6, us: 3, ns: 0 }; // decimal places down to 1 ns
const SECOND = 1_000_000_000n;
const MAX_MS = 8_640_000_000_000_000n; // Limit of Date

/** Guesses the unit from the size of the number; every guess is right for years 1973 to 5138. */
export const detectUnit = (value: string): TimeUnit => {
  const digits = value.trim().replace(/^[+-]?0*/, '').split('.')[0].length;
  if (digits <= 11) return 's';
  if (digits <= 14) return 'ms';
  return digits <= 17 ? 'us' : 'ns';
};

/** Exact nanoseconds since the epoch, or null if the text is not a valid timestamp. */
export const parseTimestamp = (value: string, unit: TimeUnit): bigint | null => {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return null;
  const [, sign, whole, fraction = ''] = match;
  const digits = DIGITS[unit];
  const ns = BigInt(whole + fraction.slice(0, digits).padEnd(digits, '0'));
  return ns / 1_000_000n > MAX_MS ? null : sign === '-' ? -ns : ns;
};

/** Parses an ISO 8601 / RFC 3339 date, or anything Date accepts, keeping up to 9 decimals. */
export const parseDate = (value: string): bigint | null => {
  let fraction = '';
  const text = value.trim().replace(/(:\d{2})[.,](\d+)/, (_, seconds, digits) => {
    fraction = digits;
    return seconds;
  });
  const ms = text ? new Date(text).getTime() : NaN;
  return Number.isNaN(ms) ? null : BigInt(ms) * 1_000_000n + BigInt(fraction.slice(0, 9).padEnd(9, '0'));
};

const floorDiv = (a: bigint, b: bigint) => (a % b < 0n ? a / b - 1n : a / b);

/** Date rounded down to the second, and the decimals (3, 6 or 9 digits) that follow it. */
const split = (ns: bigint) => {
  const seconds = floorDiv(ns, SECOND);
  const digits = (ns - seconds * SECOND).toString().padStart(9, '0');
  return {
    date: new Date(Number(seconds) * 1000),
    fraction: digits.replace(/^(\d{3})000000$|^(\d{6})000$/, '$1$2'),
  };
};

export const toIso = (ns: bigint): string => {
  const { date, fraction } = split(ns);
  return date.toISOString().replace('.000Z', `.${fraction}Z`);
};

/** The same instant in the time zone of the browser, e.g. 2026-01-02 03:04:05.678 +07:00 */
export const toLocal = (ns: bigint): string => {
  const { date, fraction } = split(ns);
  const offset = -date.getTimezoneOffset();
  const shifted = new Date(date.getTime() + offset * 60_000);
  if (Number.isNaN(shifted.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const minutes = Math.abs(offset);
  return (
    shifted.toISOString().replace('T', ' ').replace('.000Z', `.${fraction}`) +
    ` ${offset < 0 ? '-' : '+'}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
  );
};

export const toUnits = (ns: bigint) => ({
  s: floorDiv(ns, SECOND).toString(),
  ms: floorDiv(ns, 1_000_000n).toString(),
  ns: ns.toString(),
});
