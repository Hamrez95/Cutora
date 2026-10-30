import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Locale = 'fa' | 'en';

interface LanguageState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  text: (persian: string, english: string) => string;
  number: (value: number, options?: Intl.NumberFormatOptions) => string;
}

const LanguageContext = createContext<LanguageState | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => localStorage.getItem('cutora-locale') === 'en' ? 'en' : 'fa');
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.dataset.locale = locale;
    localStorage.setItem('cutora-locale', locale);
  }, [locale]);
  const value: LanguageState = {
    locale,
    setLocale,
    text: (persian, english) => locale === 'fa' ? persian : english,
    number: (value, options) => value.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US', options),
  };
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageState {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('LanguageProvider is missing.');
  return context;
}
