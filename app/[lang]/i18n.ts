import { lang as rootLang } from "next/root-params";
import { notFound } from "next/navigation";
import { getDict, hasLocale } from "@/lib/i18n";

// Server-side locale for any component under app/[lang] (no prop drilling).
export async function getI18n() {
  const lang = await rootLang();
  if (!lang || !hasLocale(lang)) notFound();
  return { lang, t: getDict(lang), href: (path: string) => `/${lang}${path}` };
}
