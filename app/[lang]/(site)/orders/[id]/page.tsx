import { Suspense } from "react";
import Loader from "@/components/Loader";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { fileUrl } from "@/lib/upload";
import { lineLabel } from "@/lib/products";
import { DATE_LOCALE, fmt, type Dict } from "@/lib/i18n";
import type { Metadata } from "next";
import { getI18n } from "@/app/[lang]/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.order.title };
}

type Item = { productId: string; name: string; design: string; color: string; qty: number; price: number; print: string; printBack?: string | null; inside?: { id: string; name: string; name_mn: string } | null; thumb: string };

export default async function OrderPage({ params }: PageProps<"/[lang]/orders/[id]">) {
  return <main className="bag"><Suspense fallback={<Loader />}><Order params={params} /></Suspense></main>;
}

async function Order({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { lang, t, href } = await getI18n();
  const user = await getUser();
  if (!user) redirect(href(`/sign-in?next=${href(`/orders/${id}`)}`));
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const r = await pool.query(`select * from "order" where id = $1 and user_id = $2`, [id, user.id]);
  if (!r.rowCount) notFound();
  const o = r.rows[0];

  return (
    <>
      <h2>{fmt(t.account.order, { id: o.id.slice(0, 8) })}</h2>
      <p className="muted">{fmt(t.order.placed, { date: new Date(o.created_at).toLocaleString(DATE_LOCALE[lang]) })} · <span className={`status ${o.status}`}>{t.order.status[o.status] ?? o.status}</span></p>

      {o.status === "awaiting_payment" && <QPayPlaceholder total={o.total} t={t} />}

      <h3 className="section">{t.order.items}</h3>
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
      <p className="checkout"><strong>{t.order.total}</strong><strong>${o.total}</strong></p>

      <h3 className="section">{t.order.delivery}</h3>
      <p>{o.full_name}<br />{o.phone}<br />{o.address}</p>
    </>
  );
}

// ponytail: static stand-in. Replace with a QPay invoice (QR + bank deeplinks) and a payment callback that sets status = 'paid'.
function QPayPlaceholder({ total, t }: { total: number; t: Dict }) {
  const q = t.order.qpay;
  return (
    <div className="qpay">
      <div className="qr" aria-hidden>QR</div>
      <div>
        <h3>{q.title}</h3>
        <p>{q.amount}: <strong>${total}</strong></p>
        <p className="muted">{q.scan}</p>
        <button className="cta" disabled>{q.cta}</button>
      </div>
    </div>
  );
}
