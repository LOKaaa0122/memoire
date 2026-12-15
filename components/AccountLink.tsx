"use client";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import Icon from "./Icon";
import { useI18n } from "./I18n";

export default function AccountLink() {
  const { t, href } = useI18n();
  const { data } = authClient.useSession();
  return (
    <Link href={href(data ? "/account" : "/sign-in")} className="icon-link">
      <Icon name="user" /><span className="label">{data ? t.nav.account : t.nav.signIn}</span>
    </Link>
  );
}
