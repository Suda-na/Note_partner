export { default as zh } from './locales/zh';
export { default as en } from './locales/en';

export type Locale = 'zh' | 'en';

export const locales: Record<Locale, { name: string; flag: string }> = {
  zh: { name: '简体中文', flag: '🇨🇳' },
  en: { name: 'English', flag: '🇺🇸' },
};
