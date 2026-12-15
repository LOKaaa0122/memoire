import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES } from "@/lib/products";
import { shopProducts } from "@/lib/catalog";
import ProductGrid from "@/components/ProductGrid";
import { getI18n } from "@/app/[lang]/i18n";

export const generateStaticParams = () => CATEGORIES.map((category) => ({ category }));

export async function generateMetadata({ params }: PageProps<"/[lang]/shop/[category]">): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.cats[(await params).category] };
}

export default async function Category({ params }: PageProps<"/[lang]/shop/[category]">) {
  const { category } = await params;
  if (!CATEGORIES.includes(category)) notFound();
  const { lang, t } = await getI18n();
  return (
    <main>
      <h2>{t.cats[category]}</h2>
      <ProductGrid products={(await shopProducts(lang)).filter((p) => p.cat === category)} />
    </main>
  );
}
