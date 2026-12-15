"use client";
import { LOCALE_COOKIE, LOCALE_NAMES, LOCALES } from "@/lib/i18n";
import { useI18n } from "./I18n";

// Switch to the same page in the other language and remember the choice (proxy.ts reads the cookie).
// The href is the other language's home so it works without JS and keeps pages prerenderable;
// on click we keep the current path instead.
export default function LanguageSwitch() {
  const { lang, t } = useI18n();
  const other = LOCALES.find((l) => l !== lang)!;
  return (
    <a
      href={`/${other}`}
      className="icon-link lang-switch"
      hrefLang={other}
      lang={other}
      aria-label={`${t.nav.language}: ${LOCALE_NAMES[other]}`}
      onClick={(e) => {
        e.preventDefault();
        document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`;
        const { pathname, search } = location;
        location.assign(pathname.replace(/^\/(mn|en)(?=\/|$)/, `/${other}`) + search);
      }}
    >
      {other.toUpperCase()}
    </a>
  );
}
