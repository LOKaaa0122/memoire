"use client";
import Link from "next/link";
import { setBag, useBag } from "@/lib/bag";
import { fileUrl } from "@/lib/upload";
import { lineLabel } from "@/lib/products";
import { useI18n } from "@/components/I18n";

export default function BagPage() {
  const { lang, t, href } = useI18n();
  const bag = useBag();
  const total = bag.reduce((s, i) => s + i.price * i.qty, 0);
  const update = (id: string, qty: number) =>
    setBag(qty > 0 ? bag.map((i) => (i.id === id ? { ...i, qty } : i)) : bag.filter((i) => i.id !== id));

  return (
    <main className="bag">
      <h2>{t.bag.title}</h2>
      {bag.length === 0 && <div className="empty"><p className="muted">{t.bag.empty}</p><Link className="cta" href={href("/")}>{t.bag.start}</Link></div>}
      {bag.map((i) => {
        const l = lineLabel(i, lang);
        return (
          <div key={i.id} className="line">
            {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
            <img src={i.thumb} alt={l.name} />
            <div className="grow">
              <div>{l.name}</div>
              <small>{l.design} · {t.colors[i.color] ?? i.color}{!l.available && ` · ${t.bag.unavailable}`}</small>
              <div className="row">
                {i.state && l.available && <Link className="link" href={href(`/product/${i.productId}?item=${i.id}`)}>{t.bag.edit}</Link>}
                {i.print && <a className="link" href={fileUrl(i.print)} target="_blank" rel="noreferrer">{i.printBack ? t.bag.printFront : t.bag.printFile}</a>}
                {i.printBack && <a className="link" href={fileUrl(i.printBack)} target="_blank" rel="noreferrer">{t.bag.printBack}</a>}
              </div>
            </div>
            <input type="number" min={0} max={500} value={i.qty} aria-label={t.bag.qty}
              onChange={(e) => update(i.id, Math.min(500, Math.max(0, Math.floor(+e.target.value) || 0)))} />
            <div className="price">${i.price * i.qty}</div>
            <button className="link" onClick={() => update(i.id, 0)}>{t.bag.remove}</button>
          </div>
        );
      })}
      {bag.length > 0 && (
        <div className="checkout">
          <strong>{t.bag.total}: ${total}</strong>
          <Link className="cta" href={href("/checkout")}>{t.bag.checkout}</Link>
        </div>
      )}
    </main>
  );
}
