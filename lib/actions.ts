"use server";
import { refresh } from "next/cache";
import { getUser } from "./auth";
import { pool } from "./db";
import { getProduct } from "./products";
import { insidesFor, liveProduct } from "./catalog";
import { PATH_RE } from "./upload";
import { validLayers } from "./layers";
import type { SavedDesign } from "./bag";

type Result<T> = { ok: true; data: T } | { ok: false; error: "signin" | "invalid" | "notfound" };

const MAX_THUMB = 100_000; // data URL chars; ours are ~20 KB
const isThumb = (t: unknown): t is string => typeof t === "string" && t.startsWith("data:image/jpeg;base64,") && t.length < MAX_THUMB;
const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{36}$/.test(s);
const str = (s: unknown, max: number) => (typeof s === "string" && s.trim() && s.length <= max ? s.trim() : null);

function validState(productId: string, s: SavedDesign) {
  const p = getProduct(productId);
  return !!p && !!p.designs[s?.design] && typeof s.color === "string"
    && typeof s.texts === "object" && JSON.stringify(s.texts).length < 4000
    && (s.photo === null || (typeof s.photo === "string" && PATH_RE.test(s.photo) && s.photo.startsWith("photos/")))
    && Number.isFinite(s.zoom) && Number.isFinite(s.pan?.x) && Number.isFinite(s.pan?.y)
    && validLayers(s.layers, PATH_RE);
}

// ---- saved designs ----

export async function saveDesign(input: { id: string | null; productId: string; state: SavedDesign; thumb: string }): Promise<Result<string>> {
  const user = await getUser();
  if (!user) return { ok: false, error: "signin" };
  if (!validState(input.productId, input.state) || !isThumb(input.thumb)) return { ok: false, error: "invalid" };

  if (input.id) {
    if (!isUuid(input.id)) return { ok: false, error: "invalid" };
    const r = await pool.query(
      `update design set state = $1, thumb = $2, updated_at = now() where id = $3 and user_id = $4 returning id`,
      [input.state, input.thumb, input.id, user.id]);
    if (r.rowCount) return { ok: true, data: input.id };
  }
  const r = await pool.query(
    `insert into design (user_id, product_id, state, thumb) values ($1, $2, $3, $4) returning id`,
    [user.id, input.productId, input.state, input.thumb]);
  return { ok: true, data: r.rows[0].id };
}

export async function getDesign(id: string): Promise<Result<{ productId: string; state: SavedDesign }>> {
  const user = await getUser();
  if (!user) return { ok: false, error: "signin" };
  if (!isUuid(id)) return { ok: false, error: "notfound" };
  const r = await pool.query(`select product_id, state from design where id = $1 and user_id = $2`, [id, user.id]);
  return r.rowCount ? { ok: true, data: { productId: r.rows[0].product_id, state: r.rows[0].state } } : { ok: false, error: "notfound" };
}

export async function deleteDesign(id: string) {
  const user = await getUser();
  if (user && isUuid(id)) await pool.query(`delete from design where id = $1 and user_id = $2`, [id, user.id]);
  refresh();
}

// ---- orders ----

type OrderInput = {
  items: { productId: string; design: string; color: string; qty: number; print?: string; printBack?: string; inside?: { id?: unknown } | null; thumb: string }[];
  fullName: string; phone: string; address: string;
};

export async function placeOrder(input: OrderInput): Promise<Result<string>> {
  const user = await getUser();
  if (!user) return { ok: false, error: "signin" };

  const fullName = str(input.fullName, 100), phone = str(input.phone, 30), address = str(input.address, 500);
  if (!fullName || !phone || !address || !Array.isArray(input.items) || !input.items.length || input.items.length > 50)
    return { ok: false, error: "invalid" };

  const items = [];
  for (const i of input.items) {
    const p = await liveProduct(i.productId); // hidden products can no longer be ordered
    const okQty = Number.isInteger(i.qty) && i.qty >= 1 && i.qty <= 500;
    const isPrint = (v: unknown): v is string => typeof v === "string" && PATH_RE.test(v) && v.startsWith("designs/");
    const design = p?.designs.find((d) => d.name === i.design);
    // two-sided designs must come with a back file, one-sided ones without
    const okBack = design && (design.back ? isPrint(i.printBack) : i.printBack == null);
    // books need a known inside layout, everything else none
    // books need one of their premade inside designs (names come from the db, not the client); others none
    const insides = p?.book ? await insidesFor(p.book) : [];
    const pick = insides.find((x) => x.id === i.inside?.id);
    const okInside = p?.book ? !!pick : i.inside == null;
    if (!p || !okQty || !isPrint(i.print) || !okBack || !okInside || !isThumb(i.thumb)) return { ok: false, error: "invalid" };
    // price always from the catalogue, never from the client
    items.push({ productId: p.id, name: p.name, design: design.name, color: String(i.color).slice(0, 20), qty: i.qty, price: p.price, print: i.print, printBack: i.printBack ?? null, inside: pick ? { id: pick.id, name: pick.name, name_mn: pick.name_mn } : null, thumb: i.thumb });
  }
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);

  const r = await pool.query(
    `insert into "order" (user_id, items, total, full_name, phone, address) values ($1, $2, $3, $4, $5, $6) returning id`,
    [user.id, JSON.stringify(items), total, fullName, phone, address]);
  return { ok: true, data: r.rows[0].id };
}
