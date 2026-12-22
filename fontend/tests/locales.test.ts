import { expect, it } from 'vitest';
import en from '../locales/en.json';
import vi from '../locales/vi.json';
import tools from '../data/internalTools.json';

const keys = (value: object, prefix = ''): string[] =>
  Object.entries(value).flatMap(([key, child]) =>
    typeof child === 'object' ? keys(child, `${prefix}${key}.`) : [prefix + key]
  );

it('has the same keys in both languages', () => {
  expect(keys(vi).sort()).toEqual(keys(en).sort());
});

it('has unique tool ids and links', () => {
  expect(new Set(tools.map(tool => tool.id)).size).toBe(tools.length);
  expect(new Set(tools.map(tool => tool.url)).size).toBe(tools.length);
});
