import type { Metadata } from "next";
import { Suspense } from "react";
import Loader from "@/components/Loader";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, isAdmin } from "@/lib/auth";
import { pool } from "@/lib/db";
import { deleteDesign } from "@/lib/actions";
import { getProduct } from "@/lib/products";
import { DATE_LOCALE, fmt } from "@/lib/i18n";
import SignOut from "@/components/SignOut";
import { getI18n } from "@/app/[lang]/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.account.title };
}

export default async function AccountPage() {
  return <main><Suspense fallback={<Loader />}><Account /></Suspense></main>;
}

async function Account() {
  const { lang, t, href } = await getI18n();
  const a = t.account;
  const user = await getUser();
  if (!user) redirect(href(`/sign-in?next=${href("/account")}`));

  const [designs, orders] = await Promise.all([
    pool.query(`select id, product_id, thumb, updated_at from design where user_id = $1 order by updated_at desc`, [user.id]),
    pool.query(`select id, total, status, created_at, jsonb_array_length(items) as n from "order" where user_id = $1 order by created_at desc`, [user.id]),
  ]);

  return (
    <>
      <div className="row spread">
        <h2>{fmt(a.hello, { name: user.name })}</h2>
        <div className="row">
          {isAdmin(user) && <Link className="ghost" href={href("/admin")}>{t.admin.open}</Link>}
          <SignOut />
        </div>
      </div>

      <h3 className="section">{a.saved}</h3>
      {designs.rowCount === 0 && <p className="muted">{a.noSaved}</p>}
      <div className="grid">
        {designs.rows.map((d) => (
          <div key={d.id} className="item">
            <Link href={href(`/product/${d.product_id}?design=${d.id}`)} className="thumb">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
              <img src={d.thumb} alt="" className="paper" />
            </Link>
            <div>{getProduct(d.product_id, lang)?.name}</div>
            <div className="row">
              <Link className="link" href={href(`/product/${d.product_id}?design=${d.id}`)}>{a.edit}</Link>
              <form action={deleteDesign.bind(null, d.id)}><button className="link">{a.delete}</button></form>
            </div>
          </div>
        ))}
      </div>

      <h3 className="section">{a.orders}</h3>
      {orders.rowCount === 0 && <p className="muted">{a.noOrders}</p>}
      {orders.rows.map((o) => (
        <Link key={o.id} href={href(`/orders/${o.id}`)} className="line">
          <div className="grow">
            <div>{fmt(a.order, { id: o.id.slice(0, 8) })}</div>
            <small>{new Date(o.created_at).toLocaleDateString(DATE_LOCALE[lang])} · {fmt(a.items, { n: o.n })}</small>
          </div>
          <span className={`status ${o.status}`}>{t.order.status[o.status] ?? o.status}</span>
          <div className="price">${o.total}</div>
        </Link>
      ))}
    </>
  );
}
