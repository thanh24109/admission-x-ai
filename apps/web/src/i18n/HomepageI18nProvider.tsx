"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { NextIntlClientProvider } from "next-intl";
import {
  Locale,
  DEFAULT_LOCALE,
  COOKIE_NAME,
  MESSAGES,
  parseLocale,
} from "./config";

type MessagesType = typeof MESSAGES.vi;
type NamespaceKey = keyof MessagesType;

interface HomepageI18nContextValue {
  locale: Locale;
  setLocale: (nextLocale: Locale) => void;
  isHome: boolean;
  t: <N extends NamespaceKey>(namespace: N, key: keyof MessagesType[N]) => string;
}

const defaultContextValue: HomepageI18nContextValue = {
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
  isHome: false,
  t: (namespace, key) => {
    const nsObj = MESSAGES.vi[namespace] as Record<string, string> | undefined;
    return nsObj?.[key as string] ?? (key as string);
  },
};

const HomepageI18nContext = createContext<HomepageI18nContextValue>(defaultContextValue);

export function useHomeI18n(): HomepageI18nContextValue {
  return useContext(HomepageI18nContext);
}

interface HomepageI18nProviderProps {
  initialLocale?: Locale;
  children: React.ReactNode;
}

export function HomepageI18nProvider({
  initialLocale = DEFAULT_LOCALE,
  children,
}: HomepageI18nProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  // Sync document language attribute on the homepage
  useEffect(() => {
    document.documentElement.lang = locale;
    return () => {
      // Restore default Vietnamese lang when navigating away
      document.documentElement.lang = DEFAULT_LOCALE;
    };
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    const valid = parseLocale(nextLocale);
    setLocaleState(valid);

    // Persist to cookie (1 year expiry)
    if (typeof document !== "undefined") {
      document.cookie = `${COOKIE_NAME}=${valid}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = valid;
    }
  }, []);

  const t = useCallback(
    <N extends NamespaceKey>(namespace: N, key: keyof MessagesType[N]): string => {
      const currentDictionary = MESSAGES[locale] ?? MESSAGES.vi;
      const nsObj = currentDictionary[namespace] as Record<string, string> | undefined;
      if (nsObj && typeof nsObj[key as string] === "string") {
        return nsObj[key as string];
      }
      // Fallback to Vietnamese
      const fallbackNs = MESSAGES.vi[namespace] as Record<string, string> | undefined;
      return fallbackNs?.[key as string] ?? (key as string);
    },
    [locale]
  );

  const contextValue = useMemo<HomepageI18nContextValue>(
    () => ({
      locale,
      setLocale,
      isHome: true,
      t,
    }),
    [locale, setLocale, t]
  );

  const activeMessages = MESSAGES[locale] ?? MESSAGES.vi;

  return (
    <HomepageI18nContext.Provider value={contextValue}>
      <NextIntlClientProvider locale={locale} messages={activeMessages}>
        {children}
      </NextIntlClientProvider>
    </HomepageI18nContext.Provider>
  );
}
