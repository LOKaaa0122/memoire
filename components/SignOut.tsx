"use client";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useI18n } from "./I18n";

export default function SignOut() {
  const { t, href } = useI18n();
  const router = useRouter();
  return (
    <button className="link" onClick={async () => { await authClient.signOut(); router.push(href("/")); router.refresh(); }}>
      {t.account.signOut}
    </button>
  );
}
