import Link from "next/link";
import { notFound } from "next/navigation";
import { pool } from "@/lib/db";
import { getUser, isAdmin } from "@/lib/auth";
import { ORDER_STATUSES } from "@/lib/orders";
import { setOrderStatus } from "@/lib/admin-actions";
import { lineLabel } from "@/lib/products";
import { fileUrl } from "@/lib/upload";
import { DATE_LOCALE, fmt } from "@/lib/i18n";
import { getI18n } from "@/app/[lang]/i18n";

type Item = { productId: string; name: string; design: string; color: string; qty: number; price: number; print: string; printBack?: string | null; inside?: { id: string; name: string; name_mn: string } | null; thumb: string };

export default async function AdminOrder({ params }: PageProps<"/[lang]/admin/orders/[id]">) {
  if (!isAdmin(await getUser())) notFound();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { lang, t, href } = await getI18n();
  const a = t.admin;

  const r = await pool.query(`select o.*, u.email from "order" o join "user" u on u.id = o.user_id where o.id = $1`, [id]);
  if (!r.rowCount) notFound();
  const o = r.rows[0];

  return (
    <div className="bag">
      <Link className="link" href={href("/admin/orders")}>{a.back}</Link>
      <h2>{fmt(t.account.order, { id: o.id.slice(0, 8) })}</h2>
      <p className="muted">{new Date(o.created_at).toLocaleString(DATE_LOCALE[lang])} · <span className={`status ${o.status}`}>{t.order.status[o.status]}</span></p>

      <form action={setOrderStatus.bind(null, o.id)} className="row status-form">
        <label className="sr-only" htmlFor="status">{a.changeStatus}</label>
        <select id="status" name="status" defaultValue={o.status}>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{t.order.status[s]}</option>)}
        </select>
        <button className="cta">{a.save}</button>
      </form>

      <h3 className="section">{a.customer}</h3>
      <p>
        {o.full_name}<br />
        {a.email}: <a className="link" href={`mailto:${o.email}`}>{o.email}</a><br />
        {a.phone}: <a className="link" href={`tel:${o.phone}`}>{o.phone}</a><br />
        {a.address}: {o.address}
      </p>

      <h3 className="section">{a.items}</h3>
      {(o.items as Item[]).map((i, n) => {
        const l = lineLabel(i, lang);
        return (
          <div key={n} className="line">
            {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
            <img src={i.thumb} alt={l.name} />
            <div className="grow">{l.name}<br /><small>{l.design} · {t.colors[i.color] ?? i.color} · ×{i.qty}</small></div>
            <a className="link" href={fileUrl(i.print)} target="_blank" rel="noreferrer">{i.printBack ? t.order.front : t.order.printFile}</a>
            {i.printBack && <a className="link" href={fileUrl(i.printBack)} target="_blank" rel="noreferrer">{t.order.back}</a>}
            <div className="price">${i.price * i.qty}</div>
          </div>
        );
      })}
      <p className="checkout"><strong>{a.total}</strong><strong>${o.total}</strong></p>
    </div>
  );
}
