import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MESSAGES, detectLang } from '../src/i18n/index.js';

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const htmlKeys = [...html.matchAll(/data-i18n(?:-title|-placeholder)?="([^"]+)"/g)].map((m) => m[1]);
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe.each(['es', 'pt'])('translations: %s', (lang) => {
  const msg = MESSAGES[lang];
  it('has every code and HTML key', () => {
    expect([...Object.keys(MESSAGES.en), ...htmlKeys].filter((k) => !msg[k])).toEqual([]);
  });
  it('keeps the same placeholders as English', () => {
    for (const [k, v] of Object.entries(MESSAGES.en)) expect(placeholders(msg[k]), k).toEqual(placeholders(v));
  });
});

it('picks the language from the URL, then the saved choice, then the browser', () => {
  expect(detectLang('?lang=pt', 'es', ['en-US'])).toBe('pt');
  expect(detectLang('', 'es', ['pt-BR'])).toBe('es');
  expect(detectLang('', null, ['fr-FR', 'pt-BR'])).toBe('pt');
  expect(detectLang('?lang=constructor', null, [])).toBe('en');
});
