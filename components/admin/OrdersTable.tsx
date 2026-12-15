import Link from "next/link";
import { DATE_LOCALE } from "@/lib/i18n";
import { getI18n } from "@/app/[lang]/i18n";

export type OrderRow = { id: string; created_at: Date; total: number; status: string; full_name: string; n: number; email: string };

export default async function OrdersTable({ rows }: { rows: OrderRow[] }) {
  const { lang, t, href } = await getI18n();
  const a = t.admin;
  if (!rows.length) return <p className="muted">{a.noOrders}</p>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>#</th><th>{a.date}</th><th>{a.customer}</th><th>{a.items}</th><th>{a.status}</th><th className="num">{a.total}</th></tr></thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id}>
              <td><Link className="link" href={href(`/admin/orders/${o.id}`)}>{o.id.slice(0, 8)}</Link></td>
              <td>{new Date(o.created_at).toLocaleString(DATE_LOCALE[lang])}</td>
              <td>{o.full_name}<br /><small className="muted">{o.email}</small></td>
              <td>{o.n}</td>
              <td><span className={`status ${o.status}`}>{t.order.status[o.status as keyof typeof t.order.status]}</span></td>
              <td className="num">${o.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
