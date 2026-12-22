import CryptoJS from 'crypto-js';

const ALGORITHMS: Record<string, any> = {
  'MD5': CryptoJS.algo.MD5,
  'RIPEMD-160': CryptoJS.algo.RIPEMD160,
  'SHA-1': CryptoJS.algo.SHA1,
  'SHA-256': CryptoJS.algo.SHA256,
  'SHA-512': CryptoJS.algo.SHA512,
  'SHA-3 (Keccak)': CryptoJS.algo.SHA3,
};

/** Hashers for every algorithm, or HMACs if a key is given. */
const createHashers = (key: string, names = Object.keys(ALGORITHMS)) =>
  Object.entries(ALGORITHMS).filter(([name]) => names.includes(name)).map(([name, algorithm]) => ({
    name,
    hasher: key ? (CryptoJS.algo as any).HMAC.create(algorithm, CryptoJS.enc.Utf8.parse(key)) : algorithm.create(),
  }));

const finish = (hashers: ReturnType<typeof createHashers>): Record<string, string> =>
  Object.fromEntries(hashers.map(({ name, hasher }) => [name, hasher.finalize().toString()]));

export const hashText = (text: string, key = ''): Record<string, string> => {
  const data = CryptoJS.enc.Utf8.parse(text);
  const hashers = createHashers(key);
  hashers.forEach(({ hasher }) => hasher.update(data));
  return finish(hashers);
};

/** Keccak is left out: it takes longer than all the others together. */
export const FILE_ALGORITHMS = Object.keys(ALGORITHMS).filter(name => !name.startsWith('SHA-3'));

const CHUNK_SIZE = 1024 * 1024;

/** Hashes a file piece by piece, so large files neither fill the memory nor freeze the page. */
export const hashFile = async (
  file: Blob,
  key: string,
  onProgress: (ratio: number) => void,
  signal: AbortSignal
): Promise<Record<string, string>> => {
  const hashers = createHashers(key, FILE_ALGORITHMS);
  for (let start = 0; start < file.size; start += CHUNK_SIZE) {
    const chunk = CryptoJS.lib.WordArray.create(new Uint8Array(await file.slice(start, start + CHUNK_SIZE).arrayBuffer()) as any);
    for (const { hasher } of hashers) {
      signal.throwIfAborted();
      hasher.update(chunk);
      await new Promise(resolve => setTimeout(resolve)); // Let the page handle input
    }
    onProgress(Math.min(1, (start + CHUNK_SIZE) / file.size));
  }
  return finish(hashers);
};
