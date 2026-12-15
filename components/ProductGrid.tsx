import Link from "next/link";
import type { Product } from "@/lib/products";
import { fmt } from "@/lib/i18n";
import { getI18n } from "@/app/[lang]/i18n";
import Preview from "./Preview";

// Expects already-localised products (productsFor(lang)).
export default async function ProductGrid({ products }: { products: Product[] }) {
  const { t, href } = await getI18n();
  return (
    <div className="grid">
      {products.map((p) => (
        <Link key={p.id} href={href(`/product/${p.id}`)} className="item">
          <div className="thumb"><Preview p={p} /></div>
          <span className="item-name">{p.name}</span>
          <small>
            {fmt(t.grid.from, { price: `$${p.price}` })} · {fmt(t.grid.designs, { n: p.designs.length })}
            {p.designs.some((d) => d.photo) ? ` · ${t.grid.photo}` : ""}
          </small>
        </Link>
      ))}
    </div>
  );
}
