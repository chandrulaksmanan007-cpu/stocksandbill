import React, { createContext, useContext, useState, useCallback } from 'react';
import {
  translations,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
  type TranslationKey,
} from '../i18n/translations';
import { updateLanguage } from '../services/config.api';

interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode, persistBackend?: boolean) => Promise<void>;
  t: (key: TranslationKey) => string;
}

const STORAGE_KEY = 'pos_language';

function getInitialLanguage(): LanguageCode {
  const saved = localStorage.getItem(STORAGE_KEY) as LanguageCode | null;
  if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
    return saved;
  }
  return 'en';
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(getInitialLanguage);

  const setLanguage = useCallback(async (lang: LanguageCode, persistBackend = true) => {
    setLanguageState(lang);
    localStorage.setItem(STORAGE_KEY, lang);
    if (persistBackend && localStorage.getItem('access_token')) {
      try {
        await updateLanguage(lang);
      } catch {
        // Keep local preference even if offline or unauthenticated
      }
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return translations[language]?.[key] ?? translations.en[key] ?? key;
    },
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
