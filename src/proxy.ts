import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { resolveShortCode } from "@/lib/short-links";

// just an early redirect, pages and actions check again
const guardAdmin = auth((req) => {
  const isLogin = req.nextUrl.pathname === "/admin/login";
  if (!req.auth && !isLogin) {
    return NextResponse.redirect(new URL("/admin/login", req.nextUrl.origin));
  }
  if (req.auth && isLogin) {
    return NextResponse.redirect(new URL("/admin/posts", req.nextUrl.origin));
  }
}) as unknown as (req: NextRequest, event: NextFetchEvent) => Promise<Response | undefined>;

export default async function proxy(req: NextRequest, event: NextFetchEvent) {
  const { pathname } = req.nextUrl;
  if (/^\/admin(\/|$)/.test(pathname)) return guardAdmin(req, event);

  // short share links. a real redirect, so apps read the page's own preview.
  // anything else carries on to the 404 page
  const path = await resolveShortCode(pathname.slice(1));
  if (!path) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = path;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*", "/:code([a-zA-Z0-9]{4})"],
};
