import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Montserrat } from "next/font/google";
import { LOCALES } from "@/lib/i18n";
import { I18nProvider } from "@/components/I18n";
import { getI18n } from "@/app/[lang]/i18n";
import "../globals.css";

// cyrillic-ext carries Mongolian Ө ө Ү ү
const serif = Cormorant_Garamond({ variable: "--font-serif", subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["500", "600"], style: ["normal", "italic"] });
const sans = Montserrat({ variable: "--font-sans", subsets: ["latin", "cyrillic", "cyrillic-ext"] });

export const generateStaticParams = () => LOCALES.map((lang) => ({ lang }));

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: t.meta.title, template: "%s · Mémoire" },
    description: t.meta.description,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])) },
  };
}
export const viewport: Viewport = { themeColor: "#fafaf9" };

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const { lang } = await getI18n();
  return (
    <html lang={lang} className={`${serif.variable} ${sans.variable}`}>
      <body>
        <I18nProvider lang={lang}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
