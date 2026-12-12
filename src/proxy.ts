import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/admin/session";
import { USER_COOKIE, authConfigured, readSession } from "@/lib/session";

const privateHeaders = (res: NextResponse) => {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.headers.set("Cache-Control", "no-store");
  return res;
};

/**
 * First gate for private surfaces. Pages, server actions and routes check the role again against the database.
 *  - /admin/sheets, /api/admin: the legacy Google-Sheet viewer, behind the ADMIN_PASSWORD cookie.
 *  - /admin, /portal, /api/console: a valid platform session cookie.
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const deny = (login: string) => {
    if (isApi) return NextResponse.json({ error: "unauthorized", message: "Please sign in again." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    const url = new URL(login, req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  };

  if (pathname.startsWith("/admin/sheets") || pathname.startsWith("/api/admin/")) {
    const open = pathname === "/admin/sheets/login" || pathname === "/api/admin/login";
    if (!open && !(await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value))) return deny("/admin/sheets/login");
    return privateHeaders(NextResponse.next());
  }

  // Before the platform is connected the console renders its own setup screen.
  if (!authConfigured()) return privateHeaders(NextResponse.next());

  const open = pathname === "/admin/login" || pathname === "/portal/login";
  if (!open && !(await readSession(req.cookies.get(USER_COOKIE)?.value))) return deny(pathname.startsWith("/portal") ? "/portal/login" : "/admin/login");
  return privateHeaders(NextResponse.next());
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*", "/portal/:path*", "/api/console/:path*"] };
