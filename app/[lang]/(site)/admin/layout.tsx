import type { Metadata } from "next";
import { Suspense } from "react";
import Loader from "@/components/Loader";
import { notFound } from "next/navigation";
import { getUser, isAdmin } from "@/lib/auth";
import AdminNav from "@/components/admin/AdminNav";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Every admin page sits behind this check. Non-admins get a plain 404.
export default async function AdminLayout({ children }: LayoutProps<"/[lang]/admin">) {
  return <main><Suspense fallback={<Loader />}><Gate>{children}</Gate></Suspense></main>;
}

async function Gate({ children }: { children: React.ReactNode }) {
  if (!isAdmin(await getUser())) notFound();
  return <><AdminNav />{children}</>;
}
