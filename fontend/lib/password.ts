export const AMBIGUOUS = 'Il1O0o';

const randomIndex = (max: number): number => {
  // Drop values from the incomplete last range so every index is equally likely
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
};

/**
 * Generates a password that has at least one character of every set.
 * Incomplete candidates are discarded whole, which keeps all valid passwords equally likely.
 */
export const generatePassword = (length: number, sets: string[]): string => {
  if (!sets.length || length < sets.length) return '';
  const charset = sets.join('');
  for (;;) {
    const password = Array.from({ length }, () => charset[randomIndex(charset.length)]);
    if (sets.every(set => password.some(char => set.includes(char)))) return password.join('');
  }
};
