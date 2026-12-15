import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { pool } from "./db";

export const auth = betterAuth({
  database: pool,
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
  plugins: [nextCookies()], // keep last
});

export const getUser = async () => (await auth.api.getSession({ headers: await headers() }))?.user ?? null;

// ponytail: admins are an email allowlist (ADMIN_EMAILS, comma-separated). Move to a role column when staff need self-service.
const ADMINS = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
export const isAdmin = (u: { email: string } | null) => !!u && ADMINS.includes(u.email.toLowerCase());
