import Link from "next/link";
import { pool } from "@/lib/db";
import { getUser, isAdmin } from "@/lib/auth";
import { DATE_LOCALE, fmt } from "@/lib/i18n";
import { getI18n } from "@/app/[lang]/i18n";

export default async function AdminCustomers() {
  if (!isAdmin(await getUser())) return null;
  const { lang, t, href } = await getI18n();
  const a = t.admin;
  const { rows } = await pool.query(
    `select u.id, u.name, u.email, u."createdAt" as joined, count(o.id)::int as orders,
            coalesce(sum(o.total) filter (where o.status <> 'cancelled'), 0)::int as spent, max(o.created_at) as last
       from "user" u left join "order" o on o.user_id = u.id
      group by u.id order by u."createdAt" desc limit 500`);
  const date = (d: Date | null) => (d ? new Date(d).toLocaleDateString(DATE_LOCALE[lang]) : "—");

  return (
    <>
      <div className="section-head"><h2>{a.customers}</h2><span className="muted">{fmt(a.customerCount, { n: rows.length })}</span></div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>{a.customer}</th><th>{a.joined}</th><th className="num">{a.orders}</th><th className="num">{a.spent}</th><th>{a.lastOrder}</th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>{u.name}<br /><a className="link" href={`mailto:${u.email}`}><small>{u.email}</small></a></td>
                <td>{date(u.joined)}</td>
                <td className="num">{u.orders ? <Link className="link" href={href(`/admin/orders?q=${encodeURIComponent(u.email)}`)}>{u.orders}</Link> : 0}</td>
                <td className="num">${u.spent}</td>
                <td>{date(u.last)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
