import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loadPrefs, savePrefs } from './preferences.js';
import AR from './ar.js';

/**
 * Site language (English / Arabic). One setting drives both the interface and the
 * language the AI Copilot writes in. Strings are written in English in the code and
 * looked up in the Arabic dictionary; anything missing falls back to English.
 */

export function translate(lang, text, vars) {
  let out = lang === 'ar' && Object.prototype.hasOwnProperty.call(AR, text) ? AR[text] : text;
  if (vars) out = String(out).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
  return out;
}

export function currentLang() {
  return loadPrefs().aiLanguage === 'ar' ? 'ar' : 'en';
}

export function applyLang(lang = currentLang()) {
  const el = document.documentElement;
  el.lang = lang;
  el.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

/** Date formatting that keeps Western digits in Arabic. */
export function formatDate(iso, lang, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', opts);
}

const LangContext = createContext({ lang: 'en', setLang: () => {}, t: (s) => s, dir: 'ltr' });

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(currentLang);

  useEffect(() => {
    applyLang(lang);
  }, [lang]);

  const setLang = useCallback((next) => {
    const l = next === 'ar' ? 'ar' : 'en';
    savePrefs({ aiLanguage: l });
    setLangState(l);
  }, []);

  const t = useCallback((text, vars) => translate(lang, text, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t, dir: lang === 'ar' ? 'rtl' : 'ltr' }), [lang, setLang, t]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useT() {
  return useContext(LangContext);
}
