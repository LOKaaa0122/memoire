"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useI18n } from "@/components/I18n";

export default function SignIn() {
  const { t, href } = useI18n();
  const a = t.auth;
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Only same-site paths, so ?next= can't send people to another site.
  const safeNext = () => {
    const n = new URLSearchParams(location.search).get("next") ?? href("/account");
    return n.startsWith("/") && !n.startsWith("//") ? n : href("/account");
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")), password = String(f.get("password"));
    setBusy(true); setError("");
    const { error } = mode === "in"
      ? await authClient.signIn.email({ email, password })
      : await authClient.signUp.email({ email, password, name: String(f.get("name")) });
    setBusy(false);
    if (error) return setError((error.code && a.errors[error.code]) || a.generic);
    router.push(safeNext());
    router.refresh();
  }

  return (
    <main className="narrow">
      <h2>{mode === "in" ? a.signIn : a.createAccount}</h2>
      <form className="form" onSubmit={submit}>
        {mode === "up" && <label>{a.name} <input type="text" name="name" required maxLength={100} autoComplete="name" /></label>}
        <label>{a.email} <input type="email" name="email" required autoComplete="email" aria-invalid={!!error} aria-describedby={error ? "auth-error" : undefined} /></label>
        <label>{a.password} <input type="password" name="password" required minLength={8} aria-invalid={!!error} aria-describedby={error ? "auth-error" : "pw-help"} autoComplete={mode === "in" ? "current-password" : "new-password"} /><small id="pw-help">{a.pwHelp}</small></label>
        {error && <p id="auth-error" className="notice error" role="alert">{error}</p>}
        <button className="cta block" disabled={busy}>{busy ? a.wait : mode === "in" ? a.signIn : a.create}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(""); }}>
          {mode === "in" ? a.toUp : a.toIn}
        </button>
      </form>
    </main>
  );
}
