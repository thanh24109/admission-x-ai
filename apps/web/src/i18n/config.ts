import viMessages from "../../messages/vi.json" with { type: "json" };
import enMessages from "../../messages/en.json" with { type: "json" };

export const LOCALES = ["vi", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "vi";
export const COOKIE_NAME = "epu_home_locale";

export const MESSAGES: Record<Locale, typeof viMessages> = {
  vi: viMessages,
  en: enMessages,
};

export function isValidLocale(val: unknown): val is Locale {
  return typeof val === "string" && (val === "vi" || val === "en");
}

export function parseLocale(val: unknown): Locale {
  if (isValidLocale(val)) {
    return val;
  }
  return DEFAULT_LOCALE;
}
