/** Removes diacritics, including Vietnamese đ/Đ which Unicode does not decompose. */
export const removeAccents = (str: string): string =>
  str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

/** Splits text into words at spaces, punctuation and camelCase boundaries, in any script. */
export const splitWords = (str: string): string[] =>
  str
    .normalize('NFC')
    .match(/(?:\p{Lu}+(?!\p{Ll})|\p{Lu}?\p{Ll}+|[\p{Lo}\p{M}]+)\p{N}*|\p{N}+/gu) ?? [];

export const capitalize = (word: string): string => {
  const [first = '', ...rest] = word;
  return first.toUpperCase() + rest.join('').toLowerCase();
};
