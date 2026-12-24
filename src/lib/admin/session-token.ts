import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import type { JWT } from "next-auth/jwt";

// what makes a session cookie stop working before it runs out by itself

// each visit renews the cookie, this is where renewing stops
const MAX_SESSION_MS = 24 * 60 * 60 * 1000;

// signed out sessions, until they'd be too old anyway. on globalThis because
// the proxy and the pages are bundled separately. a restart clears it
const globalForSessions = globalThis as unknown as { signedOut?: Map<string, number> };
const signedOut = (globalForSessions.signedOut ??= new Map());

// changes with the username or password, which signs everyone out
const loginStamp = () =>
  createHmac("sha256", process.env.AUTH_SECRET ?? "")
    .update(`login:${process.env.ADMIN_USERNAME ?? ""}:${process.env.ADMIN_PASSWORD_HASH ?? ""}`)
    .digest("base64url");

export const newStamp = () => ({ sid: randomUUID(), signedInAt: Date.now(), login: loginStamp() });

export function isCurrent({ sid, signedInAt, login }: JWT) {
  return (
    typeof sid === "string" &&
    typeof signedInAt === "number" &&
    Date.now() - signedInAt < MAX_SESSION_MS &&
    login === loginStamp() &&
    !signedOut.has(sid)
  );
}

export function endSession({ sid }: JWT) {
  const now = Date.now();
  for (const [id, until] of signedOut) if (until <= now) signedOut.delete(id);
  if (typeof sid === "string") signedOut.set(sid, now + MAX_SESSION_MS);
}
