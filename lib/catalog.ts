import { cacheTag } from "next/cache";
import { pool } from "./db";
import { getProduct, productsFor, type InsideDesign, type Product } from "./products";
import type { Locale } from "./i18n";

// Admin overrides (price, hidden) on top of the code catalogue. Cached; admin saves call updateTag("products").
export type Setting = { price: number | null; hidden: boolean; image: string | null };

export async function getSettings(): Promise<Record<string, Setting>> {
  "use cache";
  cacheTag("products");
  const { rows } = await pool.query(`select id, price, hidden, image from product_setting`);
  return Object.fromEntries(rows.map((r) => [r.id, { price: r.price, hidden: r.hidden, image: r.image }]));
}

const apply = (p: Product, s?: Setting): Product => ({ ...p, price: s?.price ?? p.price, image: s?.image ?? undefined });

/** Products customers can see, with admin prices. */
export async function shopProducts(lang: Locale) {
  const s = await getSettings();
  return productsFor(lang).filter((p) => !s[p.id]?.hidden).map((p) => apply(p, s[p.id]));
}

/** One product as sold right now, or undefined if unknown or hidden. */
export async function liveProduct(id: string, lang: Locale = "en") {
  const p = getProduct(id, lang);
  const s = (await getSettings())[id];
  return p && !s?.hidden ? apply(p, s) : undefined;
}

/** Premade inside-page designs a book can be ordered with (admin-hidden ones left out). */
export async function insidesFor(book: InsideDesign["book"]): Promise<InsideDesign[]> {
  "use cache";
  cacheTag("insides");
  const { rows } = await pool.query(`select id, book, name, name_mn, spec from inside_design where book = $1 and not hidden order by sort`, [book]);
  return rows;
}
