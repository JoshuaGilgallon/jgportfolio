import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { safeEqual } from "@/lib/password";

// marks a browser that has signed in before. it only picks which rate limit
// applies, the password is still needed

const COOKIE = "admin-device";
const MAX_AGE = 60 * 60 * 24 * 365;

const sign = (id: string) =>
  createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`device:${id}`).digest("base64url");

export async function knownDevice() {
  if (!process.env.AUTH_SECRET) return null;
  const [id, signature] = (await cookies()).get(COOKIE)?.value.split(".") ?? [];
  return id && signature && safeEqual(signature, sign(id)) ? id : null;
}

export async function rememberDevice() {
  const id = (await knownDevice()) ?? randomUUID();
  (await cookies()).set(COOKIE, `${id}.${sign(id)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: (process.env.SITE_URL ?? "").startsWith("https://"),
    path: "/admin",
    maxAge: MAX_AGE,
  });
}
