"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setBag, useBag } from "@/lib/bag";
import { placeOrder } from "@/lib/actions";
import { getProduct, lineLabel } from "@/lib/products";
import { fmt } from "@/lib/i18n";
import { useI18n } from "./I18n";

export default function CheckoutForm({ name }: { name: string }) {
  const { lang, t, href } = useI18n();
  const c = t.checkout;
  const bag = useBag();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = bag.reduce((s, i) => s + i.price * i.qty, 0);
  const stale = bag.filter((i) => !i.print || !getProduct(i.productId)); // pre-print-file items or retired products

  if (!bag.length) return <div className="empty"><p className="muted">{t.bag.empty}</p><Link className="cta" href={href("/")}>{t.bag.start}</Link></div>;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try {
      const r = await placeOrder({
        items: bag.map(({ productId, design, color, qty, print, printBack, inside, thumb }) => ({ productId, design, color, qty, print, printBack, inside, thumb })),
        fullName: String(f.get("fullName")), phone: String(f.get("phone")), address: String(f.get("address")),
      });
      if (!r.ok) {
        if (r.error === "signin") return router.push(href(`/sign-in?next=${href("/checkout")}`));
        setError(c.error);
        return;
      }
      setBag([]);
      router.push(href(`/orders/${r.data}`));
    } catch {
      setError(c.errorNetwork);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="editor">
      <form className="form" onSubmit={submit}>
        <h3>{c.delivery}</h3>
        <label>{c.fullName} <input type="text" name="fullName" required maxLength={100} defaultValue={name} autoComplete="name" /></label>
        <label>{c.phone} <input type="tel" name="phone" required maxLength={30} autoComplete="tel" /></label>
        <label>{c.address} <textarea name="address" required maxLength={500} rows={3} autoComplete="street-address" /></label>
        {stale.length > 0 && <p className="notice error">{c.stale} <Link href={href("/bag")}>{t.bag.title}</Link></p>}
        {error && <p className="notice error" role="alert">{error}</p>}
        <button className="cta block" disabled={busy || stale.length > 0}>{busy ? c.placing : fmt(c.place, { total: `$${total}` })}</button>
      </form>
      <div>
        <h3>{c.summary}</h3>
        {bag.map((i) => {
          const l = lineLabel(i, lang);
          return (
            <div key={i.id} className="line">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
              <img src={i.thumb} alt={l.name} />
              <div className="grow">{l.name}<br /><small>{l.design} · {t.colors[i.color] ?? i.color} · ×{i.qty}</small></div>
              <div className="price">${i.price * i.qty}</div>
            </div>
          );
        })}
        <p className="checkout"><strong>{c.total}</strong><strong>${total}</strong></p>
      </div>
    </div>
  );
}
