import en, { type Dict } from "./en";
import mn from "./mn";

export const LOCALES = ["mn", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "mn"; // primary market
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_NAMES: Record<Locale, string> = { mn: "Монгол", en: "English" };
export const DATE_LOCALE: Record<Locale, string> = { mn: "mn-MN", en: "en-GB" };

export const hasLocale = (l: string): l is Locale => (LOCALES as readonly string[]).includes(l);
export const getDict = (l: Locale): Dict => (l === "mn" ? mn : en);

// "Hello, {name}" + { name: "Ada" } → "Hello, Ada"
export const fmt = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

export type { Dict };
