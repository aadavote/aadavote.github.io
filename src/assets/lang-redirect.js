// Root redirect: stored preference first, then browser languages, else English (plan 9.1).

import { clientFromDocument } from './analytics.js';

// Map one BCP 47 tag to a supported site language code, or null.
export function mapLang(tag, supported) {
  const t = String(tag || '').toLowerCase().replace(/_/g, '-');
  if (!t) return null;
  const has = (c) => supported.includes(c) ? c : null;
  const parts = t.split('-');
  const primary = parts[0];
  if (primary === 'zh') {
    if (parts.includes('hant') || ['tw', 'hk', 'mo'].includes(parts[1]) || parts.slice(1).some((p) => ['tw', 'hk', 'mo'].includes(p) && !parts.includes('hans'))) return has('zh-hant');
    return has('zh-hans');
  }
  if (primary === 'tl' || primary === 'fil') return has('fil');
  // White Hmong (mww), Green Hmong (hnj) and the macrolanguage hmn share one site version.
  if (primary === 'hmn' || primary === 'mww' || primary === 'hnj') return has('hmn');
  if (primary === 'pt') return has('pt-br');
  if (supported.includes(t)) return t;
  return has(primary);
}

// Returns {code, method}. method is "stored" or "browser_default".
export function pickLang(stored, navLanguages, supported, fallback = 'en') {
  if (stored && supported.includes(stored)) return { code: stored, method: 'stored' };
  for (const tag of navLanguages || []) {
    const c = mapLang(tag, supported);
    if (c) return { code: c, method: 'browser_default' };
  }
  return { code: supported.includes(fallback) ? fallback : supported[0], method: 'browser_default' };
}

function run(w) {
  const body = w.document.body;
  const supported = (body.getAttribute('data-langs') || 'en').split(',');
  const fallback = body.getAttribute('data-default-lang') || 'en';
  let stored = null;
  try { stored = w.localStorage.getItem('lang_pref'); } catch { stored = null; }
  const langs = w.navigator.languages && w.navigator.languages.length ? w.navigator.languages : [w.navigator.language];
  const choice = pickLang(stored, langs, supported, fallback);
  const client = clientFromDocument(w);
  if (client) client.track('lang_select', { from: fallback, to: choice.code, method: choice.method });
  w.location.replace(`${choice.code}/`);
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => run(window));
  else run(window);
}
