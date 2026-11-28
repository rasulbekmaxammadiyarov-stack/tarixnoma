import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import uz from './uz.json';
import kaa from './kaa.json';
import ru from './ru.json';
import { ruOf } from './ruContent';
import type { L, Lang } from '@/data/types';

const dictionaries: Record<Lang, unknown> = { uz, kaa, ru };
const STORAGE_KEY = 'tarixnoma.lang';

type Vars = Record<string, string | number>;

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Translate a dotted key from the JSON dictionaries, e.g. t('tabs.lesson') */
  t: (key: string, vars?: Vars) => string;
  /** Pick the current language from a bilingual content object */
  tr: (value: L | string | undefined) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

function lookup(dict: unknown, key: string): string | undefined {
  let cur: unknown = dict;
  for (const part of key.split('.')) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else return undefined;
  }
  return typeof cur === 'string' ? cur : undefined;
}

function interpolate(s: string, vars?: Vars) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

function initialLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'uz' || v === 'kaa' || v === 'ru') return v;
  } catch { /* storage unavailable */ }
  // Karakalpak is the platform's primary language
  return 'kaa';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch { /* ignore */ }
  }, []);

  const t = useCallback(
    (key: string, vars?: Vars) =>
      interpolate(lookup(dictionaries[lang], key) ?? lookup(dictionaries.uz, key) ?? key, vars),
    [lang],
  );

  const tr = useCallback(
    (value: L | string | undefined) => {
      if (!value) return '';
      if (typeof value === 'string') return value;
      if (lang === 'ru') return ruOf(value);
      return value[lang] || value.uz;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t, tr }), [lang, setLang, t, tr]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
