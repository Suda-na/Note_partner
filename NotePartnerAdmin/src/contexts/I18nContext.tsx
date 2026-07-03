import { createContext, useContext, useState, useMemo, useCallback, type ReactNode } from 'react';
import { zh, en, type Locale, locales } from '../i18n';

type Translations = typeof zh;

interface I18nContextType {
  locale: Locale;
  t: Translations;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  availableLocales: typeof locales;
}

const STORAGE_KEY = 'locale';

const translations: Record<Locale, Translations> = {
  zh,
  en,
};

// 从本地存储获取保存的语言
const getSavedLocale = (): Locale => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && saved in translations) {
    return saved as Locale;
  }
  // 检测浏览器语言
  const browserLang = navigator.language.toLowerCase();
  if (browserLang.startsWith('zh')) return 'zh';
  return 'en';
};

const I18nContext = createContext<I18nContextType | undefined>(undefined);

interface I18nProviderProps {
  children: ReactNode;
}

export function I18nProvider({ children }: I18nProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(getSavedLocale);

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    localStorage.setItem(STORAGE_KEY, newLocale);
    // 更新 HTML lang 属性
    document.documentElement.lang = newLocale;
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'zh' ? 'en' : 'zh');
  }, [locale, setLocale]);

  const t = useMemo(() => translations[locale], [locale]);

  const contextValue = useMemo(
    () => ({
      locale,
      t,
      setLocale,
      toggleLocale,
      availableLocales: locales,
    }),
    [locale, t, setLocale, toggleLocale]
  );

  return (
    <I18nContext.Provider value={contextValue}>
      {children}
    </I18nContext.Provider>
  );
}

export const useI18n = (): I18nContextType => {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
};

// 便捷的翻译hook
export const useTranslation = () => {
  const { t } = useI18n();
  return t;
};

export default I18nContext;
