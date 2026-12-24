import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { knownDevice } from "@/lib/admin/device";
import { endSession, isCurrent, newStamp } from "@/lib/admin/session-token";
import { safeEqual, verifyPassword } from "@/lib/password";
import { allowSignInAttempt, clearSignInAttempts } from "@/lib/rate-limit";

class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

const credentialsSchema = z.object({
  username: z.string().min(1).max(128),
  password: z.string().min(1).max(512),
});

// dummy hash so failed logins take the same time
const DUMMY_HASH =
  "scrypt:32768:8:1:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

// the last address is the one our own proxy added, the ones before it can be made up
function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

// no route handlers: the login form is the only way in
export const { auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  pages: { signIn: "/admin/login" },
  callbacks: {
    // runs on sign in and on every check after it, null ends the session
    jwt({ token, user }) {
      if (user) return { ...token, ...newStamp() };
      return isCurrent(token) ? token : null;
    },
  },
  events: {
    signOut(message) {
      if ("token" in message && message.token) endSession(message.token);
    },
  },
  providers: [
    Credentials({
      credentials: { username: {}, password: {} },
      async authorize(raw, request) {
        const ip = clientIp(request);
        const device = await knownDevice();
        if (!allowSignInAttempt(ip, device)) {
          console.warn(`[auth] sign-in blocked, too many attempts (${ip})`);
          throw new RateLimited();
        }

        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const username = process.env.ADMIN_USERNAME ?? "";
        const hash = process.env.ADMIN_PASSWORD_HASH ?? "";
        if (!username || !hash) {
          console.warn("[auth] ADMIN_USERNAME / ADMIN_PASSWORD_HASH are not set.");
        }

        // always verify so timing doesn't leak anything
        const passwordOk = await verifyPassword(parsed.data.password, hash || DUMMY_HASH);
        const usernameOk = username !== "" && safeEqual(parsed.data.username, username);
        if (!passwordOk || !usernameOk || !hash) {
          console.warn(`[auth] sign-in failed (${ip})`);
          return null;
        }

        clearSignInAttempts(ip, device);
        console.info(`[auth] signed in (${ip})`);
        return { id: "admin", name: "Josh" };
      },
    }),
  ],
});
