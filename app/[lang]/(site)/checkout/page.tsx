import type { Metadata } from "next";
import { Suspense } from "react";
import Loader from "@/components/Loader";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import CheckoutForm from "@/components/CheckoutForm";
import { getI18n } from "@/app/[lang]/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.checkout.title };
}

export default async function CheckoutPage() {
  const { t } = await getI18n();
  return <main className="bag"><h2>{t.checkout.title}</h2><Suspense fallback={<Loader />}><Gate /></Suspense></main>;
}

async function Gate() {
  const { href } = await getI18n();
  const user = await getUser();
  if (!user) redirect(href(`/sign-in?next=${href("/checkout")}`));
  return <CheckoutForm name={user.name} />;
}
