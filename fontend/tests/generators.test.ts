import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hashFile, hashText } from '../lib/hash';
import { getValidity, relativeTime, signJwt } from '../lib/jwt';
import { AMBIGUOUS, generatePassword } from '../lib/password';
import { detectUnit, parseDate, parseTimestamp, toIso, toLocal, toUnits } from '../lib/timestamp';

describe('password', () => {
  it('always has a character of every set', () => {
    const sets = ['ABC', 'abc', '012', '!@#'];
    for (let i = 0; i < 500; i++) {
      const password = generatePassword(4, sets);
      expect(password).toHaveLength(4);
      expect(sets.every(set => [...password].some(char => set.includes(char)))).toBe(true);
    }
  });

  it('returns nothing when the request is impossible', () => {
    expect(generatePassword(10, [])).toBe('');
    expect(generatePassword(1, ['a', 'b'])).toBe('');
    expect(AMBIGUOUS).toContain('O');
  });
});

describe('timestamp', () => {
  it.each([
    ['1700000000', 's'],
    ['1700000000.123456789', 's'],
    ['1700000000123', 'ms'],
    ['1700000000123456', 'us'],
    ['1700000000123456789', 'ns'],
    ['0', 's'],
  ])('detects the unit of %s', (value, unit) => expect(detectUnit(value)).toBe(unit));

  it('keeps every digit', () => {
    expect(toIso(parseTimestamp('1700000000123456789', 'ns')!)).toBe('2023-11-14T22:13:20.123456789Z');
    expect(toIso(parseTimestamp('1700000000.5', 's')!)).toBe('2023-11-14T22:13:20.500Z');
    expect(toIso(parseTimestamp('1700000000123456', 'us')!)).toBe('2023-11-14T22:13:20.123456Z');
    expect(toIso(parseTimestamp('1700000000', 's')!)).toBe('2023-11-14T22:13:20.000Z');
    expect(toUnits(parseDate('2023-11-14T22:13:20.123456789Z')!)).toEqual({
      s: '1700000000',
      ms: '1700000000123',
      ns: '1700000000123456789',
    });
  });

  it('handles times before 1970', () => {
    expect(toIso(parseTimestamp('-1.5', 's')!)).toBe('1969-12-31T23:59:58.500Z');
    expect(parseDate('1969-12-31T23:59:58.5Z')).toBe(-1_500_000_000n);
  });

  it('rejects invalid values', () => {
    for (const value of ['', 'abc', '1e5', '1.2.3', '9'.repeat(30)]) expect(parseTimestamp(value, 's')).toBeNull();
    for (const value of ['', 'abc', '2024-13-45']) expect(parseDate(value)).toBeNull();
  });

  it('shows local time with its offset', () => {
    expect(toLocal(parseTimestamp('1700000000', 's')!)).toBe('2023-11-15 05:13:20.000 +07:00');
  });
});

describe('jwt', () => {
  it.each(['HS256', 'HS384', 'HS512'] as const)('signs with %s', alg => {
    const expected = createHmac(alg.replace('HS', 'sha'), 'sécret').update('a.b').digest('base64url');
    expect(signJwt(alg, 'sécret', 'a.b')).toBe(expected);
  });

  it('reports expiry', () => {
    const now = 1_700_000_000_000;
    expect(getValidity({ exp: 1_700_000_060 }, now)).toEqual({ status: 'active', seconds: 60 });
    expect(getValidity({ exp: 1_700_000_000 }, now)).toEqual({ status: 'expired', seconds: 0 });
    expect(getValidity({ exp: 1_800_000_000, nbf: 1_700_000_010 }, now)).toEqual({ status: 'notYetValid', seconds: 10 });
    expect(getValidity({ sub: 'x' }, now)).toBeNull();
    expect(relativeTime(-7200, 'en')).toBe('2 hours ago');
    expect(relativeTime(90, 'vi')).toBe('sau 1 phút nữa');
  });
});

describe('hash', () => {
  const names = { 'MD5': 'md5', 'SHA-1': 'sha1', 'SHA-256': 'sha256', 'SHA-512': 'sha512', 'RIPEMD-160': 'ripemd160' };

  it('matches the reference implementation for text and HMAC', () => {
    for (const [name, algorithm] of Object.entries(names)) {
      expect(hashText('xin chào')[name]).toBe(createHash(algorithm).update('xin chào').digest('hex'));
      expect(hashText('xin chào', 'khóa')[name]).toBe(createHmac(algorithm, 'khóa').update('xin chào').digest('hex'));
    }
  });

  it('hashes files in pieces', async () => {
    const bytes = new Uint8Array(1024 * 1024 + 7).map((_, i) => i * 31);
    const progress: number[] = [];
    const hashes = await hashFile(new Blob([bytes]), '', ratio => progress.push(ratio), new AbortController().signal);
    expect(hashes['SHA-256']).toBe(createHash('sha256').update(bytes).digest('hex'));
    expect(progress.at(-1)).toBe(1);
  });

  it('stops when aborted', async () => {
    await expect(hashFile(new Blob(['a']), '', () => {}, AbortSignal.abort())).rejects.toThrow();
  });
});
