import Link from "next/link";
import { pool } from "@/lib/db";
import { getUser, isAdmin } from "@/lib/auth";
import { ORDER_ROW_SQL } from "@/lib/orders";
import { getProduct } from "@/lib/products";
import OrdersTable from "@/components/admin/OrdersTable";
import { getI18n } from "@/app/[lang]/i18n";

const PAID = `('paid', 'printing', 'shipped')`;

export default async function Dashboard() {
  if (!isAdmin(await getUser())) return null;
  const { lang, t, href } = await getI18n();
  const a = t.admin;

  const [stats, users, top, recent] = await Promise.all([
    pool.query(`select
        count(*) filter (where status = 'awaiting_payment')::int as awaiting,
        count(*) filter (where status = 'paid')::int as paid,
        count(*) filter (where status = 'printing')::int as printing,
        count(*) filter (where created_at > now() - interval '1 day')::int as today,
        coalesce(sum(total) filter (where status in ${PAID}), 0)::int as revenue,
        coalesce(sum(total) filter (where status in ${PAID} and created_at >= date_trunc('month', now())), 0)::int as month
      from "order"`),
    pool.query(`select count(*)::int as n from "user"`),
    pool.query(`select i->>'productId' as id, sum((i->>'qty')::int)::int as qty, sum((i->>'qty')::int * (i->>'price')::int)::int as sales
        from "order" o, jsonb_array_elements(o.items) i where o.status in ${PAID}
        group by 1 order by sales desc limit 5`),
    pool.query(`${ORDER_ROW_SQL} order by o.created_at desc limit 5`),
  ]);
  const s = stats.rows[0];

  const cards: [string, string | number, string?][] = [
    [a.toPay, s.awaiting, "/admin/orders?status=awaiting_payment"],
    [a.toPrint, s.paid, "/admin/orders?status=paid"],
    [t.order.status.printing, s.printing, "/admin/orders?status=printing"],
    [a.today, s.today, "/admin/orders"],
    [a.revenueMonth, `$${s.month}`],
    [a.revenueAll, `$${s.revenue}`],
    [a.customers, users.rows[0].n, "/admin/customers"],
  ];

  return (
    <>
      <h2>{a.dashboard}</h2>
      <div className="stats">
        {cards.map(([label, value, to]) => {
          const body = <><span className="stat-value">{value}</span><span className="muted">{label}</span></>;
          return to ? <Link key={label} className="stat" href={href(to)}>{body}</Link> : <div key={label} className="stat">{body}</div>;
        })}
      </div>

      <div className="section-head section"><h3>{a.recent}</h3><Link className="link" href={href("/admin/orders")}>{a.allOrders}</Link></div>
      <OrdersTable rows={recent.rows} />

      <h3 className="section">{a.topProducts}</h3>
      {top.rows.length === 0 ? <p className="muted">{a.noSales}</p> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{a.product}</th><th className="num">{a.sold}</th><th className="num">{a.sales}</th></tr></thead>
            <tbody>{top.rows.map((r) => (
              <tr key={r.id}><td>{getProduct(r.id, lang)?.name ?? r.id}</td><td className="num">{r.qty}</td><td className="num">${r.sales}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
