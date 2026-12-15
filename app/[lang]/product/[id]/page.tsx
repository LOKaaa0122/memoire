import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PRODUCTS, getProduct } from "@/lib/products";
import { insidesFor, liveProduct } from "@/lib/catalog";
import Editor from "@/components/Editor";
import { getI18n } from "@/app/[lang]/i18n";

export const generateStaticParams = () => PRODUCTS.map((p) => ({ id: p.id }));

export async function generateMetadata({ params }: PageProps<"/[lang]/product/[id]">): Promise<Metadata> {
  const { lang } = await getI18n();
  const p = getProduct((await params).id, lang);
  return p ? { title: p.name, description: p.blurb } : {};
}

export default async function ProductPage({ params }: PageProps<"/[lang]/product/[id]">) {
  const { id } = await params;
  const p = await liveProduct(id);
  if (!p) notFound();
  return <main className="studio-page"><Editor productId={id} price={p.price} insides={p.book ? await insidesFor(p.book) : []} /></main>;
}
