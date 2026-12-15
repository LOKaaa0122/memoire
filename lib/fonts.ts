import {
  Bad_Script, Balsamiq_Sans, Caveat, Comfortaa, Great_Vibes, Lobster, Lora, Noto_Sans_Mongolian, Oswald,
  Pacifico, Pangolin, Prata, Rubik_Bubbles, Shantell_Sans, Yeseva_One,
} from "next/font/google";

// Extra fonts for custom text elements. Imported by the editor only, so other pages don't load them.
// preload: false = each font downloads when first used. next/font needs literal options in every call.
// Every Cyrillic font includes cyrillic-ext, which holds the Mongolian letters Ө and Ү.
const prata = Prata({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: "400", preload: false, display: "swap" });
const lora = Lora({ subsets: ["latin", "cyrillic", "cyrillic-ext"], preload: false, display: "swap" });
const oswald = Oswald({ subsets: ["latin", "cyrillic", "cyrillic-ext"], preload: false, display: "swap" });
const yeseva = Yeseva_One({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: "400", preload: false, display: "swap" });
const vibes = Great_Vibes({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: "400", preload: false, display: "swap" });
const comfortaa = Comfortaa({ subsets: ["latin", "cyrillic", "cyrillic-ext"], preload: false, display: "swap" });
const caveat = Caveat({ subsets: ["latin", "cyrillic", "cyrillic-ext"], preload: false, display: "swap" });
const pacifico = Pacifico({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: "400", preload: false, display: "swap" });
const pangolin = Pangolin({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: "400", preload: false, display: "swap" });
const balsamiq = Balsamiq_Sans({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["400", "700"], preload: false, display: "swap" });
const shantell = Shantell_Sans({ subsets: ["latin", "cyrillic", "cyrillic-ext"], preload: false, display: "swap" });
const bubbles = Rubik_Bubbles({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: "400", preload: false, display: "swap" });
const badScript = Bad_Script({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: "400", preload: false, display: "swap" });
const lobster = Lobster({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: "400", preload: false, display: "swap" });
const mongol = Noto_Sans_Mongolian({ subsets: ["mongolian"], weight: "400", preload: false, display: "swap" });

type Font = { label: string; group: "classic" | "cute" | "script"; family: string | null; cssVar?: string; vertical?: boolean; sample?: string };

// family: null = the site's own font, read from its CSS variable at draw time
export const FONTS: Record<string, Font> = {
  serif: { label: "Cormorant", group: "classic", family: null, cssVar: "--font-serif" },
  sans: { label: "Montserrat", group: "classic", family: null, cssVar: "--font-sans" },
  prata: { label: "Prata", group: "classic", family: prata.style.fontFamily },
  lora: { label: "Lora", group: "classic", family: lora.style.fontFamily },
  yeseva: { label: "Yeseva One", group: "classic", family: yeseva.style.fontFamily },
  oswald: { label: "Oswald", group: "classic", family: oswald.style.fontFamily },
  vibes: { label: "Great Vibes", group: "classic", family: vibes.style.fontFamily },
  pacifico: { label: "Pacifico", group: "cute", family: pacifico.style.fontFamily },
  lobster: { label: "Lobster", group: "cute", family: lobster.style.fontFamily },
  bubbles: { label: "Rubik Bubbles", group: "cute", family: bubbles.style.fontFamily },
  pangolin: { label: "Pangolin", group: "cute", family: pangolin.style.fontFamily },
  balsamiq: { label: "Balsamiq Sans", group: "cute", family: balsamiq.style.fontFamily },
  shantell: { label: "Shantell Sans", group: "cute", family: shantell.style.fontFamily },
  comfortaa: { label: "Comfortaa", group: "cute", family: comfortaa.style.fontFamily },
  caveat: { label: "Caveat", group: "cute", family: caveat.style.fontFamily },
  badScript: { label: "Bad Script", group: "cute", family: badScript.style.fontFamily },
  // Traditional Mongolian script runs top-to-bottom: drawn as rotated columns (see lib/layers.ts)
  mongol: { label: "ᠮᠣᠩᠭᠣᠯ · Noto Mongolian", group: "script", family: mongol.style.fontFamily, vertical: true, sample: "ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ" },
};
export const FONT_GROUPS = ["classic", "cute", "script"] as const;
