// Minimal, dependency-free translations. To add a language: copy es.js,
// translate the values, and register it here. Tests check that no key is missing.

import en from './en.js';
import es from './es.js';
import pt from './pt.js';

export const MESSAGES = { en, es, pt };
export const LANGS = { en: 'English', es: 'Español', pt: 'Português' };

let lang = 'en';
export const getLang = () => lang;
export function setLang(l) { lang = Object.hasOwn(MESSAGES, l) ? l : 'en'; return lang; }

/** `?lang=` wins, then the saved choice, then the browser's languages, then English. */
export function detectLang(search = '', saved = null, preferred = []) {
  const candidates = [new URLSearchParams(search).get('lang'), saved, ...preferred];
  for (const c of candidates) {
    const base = c?.toLowerCase().split('-')[0];
    if (base && Object.hasOwn(MESSAGES, base)) return base;
  }
  return 'en';
}

export function t(key, params = {}) {
  const text = MESSAGES[lang][key] ?? MESSAGES.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ''));
}

/** Replaces the English text in index.html. Values are trusted strings from this repo. */
export function translateDom(root) {
  if (lang === 'en') return;
  const msg = MESSAGES[lang];
  root.querySelectorAll('[data-i18n]').forEach((el) => { if (msg[el.dataset.i18n]) el.innerHTML = msg[el.dataset.i18n]; });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { if (msg[el.dataset.i18nTitle]) el.title = msg[el.dataset.i18nTitle]; });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { if (msg[el.dataset.i18nPlaceholder]) el.placeholder = msg[el.dataset.i18nPlaceholder]; });
}
