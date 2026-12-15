"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "../I18n";

export default function AdminNav() {
  const { t, href } = useI18n();
  const path = usePathname();
  const tabs = [["", t.admin.dashboard], ["/orders", t.admin.orders], ["/products", t.admin.products], ["/customers", t.admin.customers]] as const;
  return (
    <nav className="filters admin-nav" aria-label={t.admin.title}>
      {tabs.map(([to, label]) => {
        const url = href(`/admin${to}`);
        const current = to ? path.startsWith(url) : path === url;
        return <Link key={to} href={url} aria-current={current ? "page" : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
