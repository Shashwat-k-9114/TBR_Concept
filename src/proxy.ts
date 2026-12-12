import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/admin/session";

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

const PRIVATE_HEADERS = (res: NextResponse) => {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.headers.set("Cache-Control", "no-store");
  return res;
};

/**
 * First gate for every private surface. Pages, actions and route handlers check the role again themselves.
 *  - /admin/sheets and /api/admin: the legacy Google-Sheet viewer, behind the ADMIN_PASSWORD cookie.
 *  - /admin, /portal, /api/console: Supabase sign-in. The session cookie is refreshed here on every request.
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (pathname.startsWith("/admin/sheets") || pathname.startsWith("/api/admin/")) {
    const open = pathname === "/admin/sheets/login" || pathname === "/api/admin/login";
    if (!open && !(await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value))) {
      if (isApi) return NextResponse.json({ error: "unauthorized", message: "Please sign in again." }, { status: 401, headers: { "Cache-Control": "no-store" } });
      const url = new URL("/admin/sheets/login", req.url);
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
    return PRIVATE_HEADERS(NextResponse.next());
  }

  // Without Supabase the console renders its own setup screen.
  if (!SB_URL || !SB_KEY) return PRIVATE_HEADERS(NextResponse.next());

  let res = NextResponse.next({ request: req });
  const sb = createServerClient(SB_URL, SB_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await sb.auth.getUser();
  const signedIn = Boolean(data.user);

  const loginFor = pathname.startsWith("/portal") ? "/portal/login" : "/admin/login";
  const open = pathname === "/admin/login" || pathname === "/portal/login";
  if (!signedIn && !open) {
    if (isApi) return NextResponse.json({ error: "unauthorized", message: "Please sign in again." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    const url = new URL(loginFor, req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return PRIVATE_HEADERS(res);
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*", "/portal/:path*", "/api/console/:path*"] };
