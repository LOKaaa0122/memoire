import Link from "next/link";
import { CATEGORIES, PRODUCTS } from "@/lib/products";
import { shopProducts } from "@/lib/catalog";
import DesignCanvas from "@/components/DesignCanvas";
import ProductGrid from "@/components/ProductGrid";
import Preview from "@/components/Preview";
import Icon from "@/components/Icon";
import { getI18n } from "@/app/[lang]/i18n";

const STEP_ICONS = ["pen", "printer", "truck"] as const;

// One representative product per category tile

export default async function Home() {
  const { lang, t, href } = await getI18n();
  const products = await shopProducts(lang);
  const tileFor = (cat: string) => products.find((p) => p.cat === cat) ?? PRODUCTS.find((p) => p.cat === cat)!;
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <span className="eyebrow">{t.home.eyebrow}</span>
          <h1>{t.home.h1a}<br /><i>{t.home.h1b}</i></h1>
          <p>{t.home.intro}</p>
          <div className="row">
            <Link className="cta" href={href("/product/photo-card")}>{t.home.ctaPrimary} <Icon name="arrow" size={18} /></Link>
            <Link className="ghost" href={href("/shop/invitations")}>{t.home.ctaSecondary}</Link>
          </div>
        </div>
        <div className="hero-art"><DesignCanvas productId="classic-notebook" design={1} color="Sage" /></div>
      </section>

      <section className="steps" aria-label={t.home.stepsLabel}>
        {t.home.steps.map((s, i) => (
          <div key={s.title} className="step">
            <Icon name={STEP_ICONS[i]} size={26} />
            <div><strong>{s.title}</strong><p>{s.text}</p></div>
          </div>
        ))}
      </section>

      <main>
        <div className="section-head"><h2>{t.home.byCategory}</h2></div>
        <div className="cats">
          {CATEGORIES.map((c) => (
            <Link key={c} href={href(`/shop/${c}`)} className="cat">
              <Preview p={tileFor(c)} />
              <span>{t.cats[c]}</span>
            </Link>
          ))}
        </div>

        <div className="section-head section">
          <h2>{t.home.bestsellers}</h2>
          <Link className="link" href={href("/shop/cards")}>{t.home.seeAll}</Link>
        </div>
        <ProductGrid products={products} />
      </main>

      <section className="band">
        <span className="eyebrow">{t.home.bandEyebrow}</span>
        <h2>{t.home.bandTitle}</h2>
        <p>{t.home.bandText}</p>
        <Link className="cta" href={href("/product/photo-card")}>{t.home.bandCta}</Link>
      </section>
    </>
  );
}
