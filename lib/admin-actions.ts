"use server";
import { refresh, updateTag } from "next/cache";
import { getUser, isAdmin } from "./auth";
import { pool } from "./db";
import { ORDER_STATUSES } from "./orders";
import { getProduct } from "./products";
import { PATH_RE } from "./upload";

export async function setOrderStatus(id: string, form: FormData) {
  if (!isAdmin(await getUser())) return; // silently ignore: the UI is admin-only anyway
  const status = String(form.get("status"));
  if (!/^[0-9a-f-]{36}$/.test(id) || !(ORDER_STATUSES as readonly string[]).includes(status)) return;
  await pool.query(`update "order" set status = $1 where id = $2`, [status, id]);
  refresh();
}

export async function saveProduct(id: string, form: FormData) {
  if (!isAdmin(await getUser()) || !getProduct(id)) return;
  const raw = String(form.get("price") ?? "").trim();
  const price = raw === "" ? null : Number(raw); // blank = back to catalogue price
  if (price !== null && !(Number.isInteger(price) && price >= 0 && price <= 10_000_000)) return;
  const hidden = form.get("visible") !== "on";
  await pool.query(
    `insert into product_setting (id, price, hidden) values ($1, $2, $3)
     on conflict (id) do update set price = $2, hidden = $3, updated_at = now()`, [id, price, hidden]);
  updateTag("products");
}

/** Set (path) or clear (null) a product's preview photo. The file is uploaded by the browser first. */
export async function setPreview(id: string, path: string | null) {
  if (!isAdmin(await getUser()) || !getProduct(id)) return;
  if (path !== null && !(PATH_RE.test(path) && path.startsWith("previews/"))) return;
  // ponytail: replaced photos stay in Blob; delete them with del() if storage ever matters
  await pool.query(
    `insert into product_setting (id, image) values ($1, $2)
     on conflict (id) do update set image = $2, updated_at = now()`, [id, path]);
  updateTag("products");
}
