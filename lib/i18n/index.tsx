'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Locale } from '@/lib/types';
import { ko, type Dict } from './ko';
import { en } from './en';
import { ja } from './ja';

// 언어 추가: 사전 파일을 만들고 여기에 등록하면 끝.
export const dictionaries: Record<Locale, Dict> = { ko, en, ja };
export const localeLabels: Record<Locale, string> = { ko: '한국어', en: 'English', ja: '日本語' };
export const locales = Object.keys(dictionaries) as Locale[];

interface I18nCtx {
  locale: Locale;
  t: Dict;
  setLocale: (l: Locale) => void;
}

const Ctx = createContext<I18nCtx>({ locale: 'ko', t: ko, setLocale: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('ko');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('casty.locale') as Locale | null;
      if (saved && saved in dictionaries) setLocaleState(saved);
    } catch {}
  }, []);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem('casty.locale', l);
    } catch {}
    document.documentElement.lang = l;
  };

  return <Ctx.Provider value={{ locale, t: dictionaries[locale], setLocale }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
