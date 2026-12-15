import Link from "next/link";
import { pool } from "@/lib/db";
import { getUser, isAdmin } from "@/lib/auth";
import { productsFor } from "@/lib/products";
import { getSettings } from "@/lib/catalog";
import { saveProduct } from "@/lib/admin-actions";
import Preview from "@/components/Preview";
import PreviewEdit from "@/components/admin/PreviewEdit";
import { getI18n } from "@/app/[lang]/i18n";

export default async function AdminProducts() {
  if (!isAdmin(await getUser())) return null;
  const { lang, t, href } = await getI18n();
  const a = t.admin;
  const [settings, sold] = await Promise.all([
    getSettings(),
    pool.query(`select i->>'productId' as id, sum((i->>'qty')::int)::int as qty
        from "order" o, jsonb_array_elements(o.items) i where o.status <> 'cancelled' group by 1`),
  ]);
  const soldBy = Object.fromEntries(sold.rows.map((r) => [r.id, r.qty]));

  return (
    <>
      <div className="section-head"><h2>{a.products}</h2></div>
      <p className="muted">{a.productsHint}</p>
      <div className="table-wrap">
        <table className="table products-table">
          <thead><tr><th>{a.product}</th><th>{a.category}</th><th className="num">{a.sold}</th><th>{a.priceVisible}</th></tr></thead>
          <tbody>
            {productsFor(lang).map((p) => {
              const s = settings[p.id];
              return (
                <tr key={p.id} className={s?.hidden ? "is-hidden" : undefined}>
                  <td>
                    <div className="product-cell">
                      <span className="mini"><Preview p={{ ...p, image: s?.image ?? undefined }} /></span>
                      <span>
                        <Link href={href(`/product/${p.id}`)}>{p.name}</Link><br /><small className="muted">{p.id}</small><br />
                        <PreviewEdit id={p.id} hasImage={!!s?.image} />
                      </span>
                    </div>
                  </td>
                  <td>{t.cats[p.cat]}</td>
                  <td className="num">{soldBy[p.id] ?? 0}</td>
                  <td>
                    <form action={saveProduct.bind(null, p.id)} className="row product-form">
                      <label className="price-field">$
                        <input name="price" type="number" min={0} step={1} defaultValue={s?.price ?? ""} placeholder={String(p.price)} aria-label={`${a.price}: ${p.name}`} />
                      </label>
                      <label className="check"><input type="checkbox" name="visible" defaultChecked={!s?.hidden} /> {a.visible}</label>
                      <button className="ghost">{a.save}</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
