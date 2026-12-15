"use client";
import { createContext, useContext } from "react";
import { getDict, type Locale } from "@/lib/i18n";

const Ctx = createContext<Locale>("mn");

export function I18nProvider({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

// t: dictionary, href("/bag") → "/mn/bag"
export function useI18n() {
  const lang = useContext(Ctx);
  return { lang, t: getDict(lang), href: (path: string) => `/${lang}${path}` };
}
