import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { clientEnv } from '@/config/env';
import enCommon from '@/locales/en/common.json';
import hiCommon from '@/locales/hi/common.json';
import mrCommon from '@/locales/mr/common.json';

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { common: enCommon },
      hi: { common: hiCommon },
      mr: { common: mrCommon },
    },
    supportedLngs: clientEnv.VITE_SUPPORTED_LANGUAGES,
    fallbackLng: clientEnv.VITE_DEFAULT_LANGUAGE,
    defaultNS: 'common',
    ns: ['common'],
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'school-erp-language',
    },
  });

export { i18n };
