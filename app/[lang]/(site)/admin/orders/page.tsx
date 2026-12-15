import Link from "next/link";
import { pool } from "@/lib/db";
import { getUser, isAdmin } from "@/lib/auth";
import { ORDER_ROW_SQL, ORDER_STATUSES } from "@/lib/orders";
import { fmt } from "@/lib/i18n";
import OrdersTable from "@/components/admin/OrdersTable";
import { getI18n } from "@/app/[lang]/i18n";

export default async function AdminOrders({ searchParams }: PageProps<"/[lang]/admin/orders">) {
  if (!isAdmin(await getUser())) return null; // layout already 404s; belt and braces for direct renders
  const { t, href } = await getI18n();
  const a = t.admin;
  const sp = await searchParams;
  const status = typeof sp.status === "string" && (ORDER_STATUSES as readonly string[]).includes(sp.status) ? sp.status : null;
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim().slice(0, 100) : null;
  const link = (s: string | null) => href(`/admin/orders?${new URLSearchParams({ ...(s && { status: s }), ...(q && { q }) })}`);

  // ponytail: ilike scan, fine for thousands of orders; add trigram index if it gets slow
  const { rows } = await pool.query(
    `${ORDER_ROW_SQL}
      where ($1::text is null or o.status = $1)
        and ($2::text is null or o.full_name ilike $2 or u.email ilike $2 or o.phone ilike $2 or o.id::text ilike $2)
      order by o.created_at desc limit 200`, [status, q && `%${q.replace(/[%_\\]/g, "\\$&")}%`]);

  return (
    <>
      <div className="section-head">
        <h2>{a.orders}</h2>
        <span className="muted">{fmt(a.count, { n: rows.length })}</span>
      </div>
      <form className="row admin-search" role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <label className="sr-only" htmlFor="q">{a.search}</label>
        <input id="q" name="q" type="search" defaultValue={q ?? ""} placeholder={a.searchHint} />
        <button className="ghost">{a.search}</button>
      </form>
      <nav className="filters" aria-label={a.status}>
        <Link href={link(null)} aria-current={!status ? "page" : undefined}>{a.all}</Link>
        {ORDER_STATUSES.map((s) => (
          <Link key={s} href={link(s)} aria-current={status === s ? "page" : undefined}>{t.order.status[s]}</Link>
        ))}
      </nav>
      <OrdersTable rows={rows} />
    </>
  );
}
