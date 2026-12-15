import Link from "next/link";
import { CATEGORIES } from "@/lib/products";
import BagCount from "@/components/BagCount";
import AccountLink from "@/components/AccountLink";
import LanguageSwitch from "@/components/LanguageSwitch";
import Icon from "@/components/Icon";
import { getI18n } from "@/app/[lang]/i18n";

// Shop chrome (banner, header, footer). The design studio (/product/[id]) sits outside this group and fills the screen.
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { t, href } = await getI18n();
  return (
    <>
      <div className="banner">{t.banner}</div>
      <header>
        <Link href={href("/")} className="logo" aria-label={t.nav.home}>Mémoire</Link>
        <nav aria-label={t.nav.categories}>
          {CATEGORIES.map((c) => <Link key={c} href={href(`/shop/${c}`)}>{t.cats[c]}</Link>)}
        </nav>
        <div className="header-actions">
          <LanguageSwitch />
          <AccountLink />
          <Link href={href("/bag")} className="icon-link">
            <Icon name="bag" /><span className="label">{t.nav.bag}</span> <BagCount />
          </Link>
        </div>
      </header>
      {children}
      <footer>
        <div>
          <Link href={href("/")} className="logo">Mémoire</Link>
          <p>{t.footer.tagline}<br />{t.footer.demo}</p>
        </div>
        <div>
          <strong>{t.footer.shop}</strong>
          <ul>{CATEGORIES.map((c) => <li key={c}><Link href={href(`/shop/${c}`)}>{t.cats[c]}</Link></li>)}</ul>
        </div>
        <div>
          <strong>{t.footer.account}</strong>
          <ul>
            <li><Link href={href("/account")}>{t.footer.saved}</Link></li>
            <li><Link href={href("/account")}>{t.footer.orders}</Link></li>
            <li><Link href={href("/bag")}>{t.footer.bag}</Link></li>
          </ul>
        </div>
      </footer>
    </>
  );
}
