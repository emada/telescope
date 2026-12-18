// The sign-in wall (R2), run by src/proxy.ts on every request it matches.
// Refreshes the Supabase session cookie (the @supabase/ssr pattern), then:
// - signed out, a page   -> 307 to /sign-in?next=<path+query>
// - signed out, /api/... -> 401 JSON
// - signed in, /sign-in or /sign-up -> to their `next` (default /discover)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/db/env";
import { SIGN_IN_PATH, SIGN_UP_PATH, isAuthPath } from "./paths";
import { safeNext } from "./safe-next";

/** The sign-in URL (path + query) that returns to `pathname + search`. */
export function signInRedirectPath(pathname: string, search: string): string {
  const next = safeNext(`${pathname}${search}`, "");
  return next ? `${SIGN_IN_PATH}?next=${encodeURIComponent(next)}` : SIGN_IN_PATH;
}

function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

export async function authProxy(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Do not run code between createServerClient and getClaims: it refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search, searchParams } = request.nextUrl;

  // Keep refreshed cookies (and their cache headers) on any redirect.
  const withSession = (target: NextResponse): NextResponse => {
    for (const cookie of response.cookies.getAll()) target.cookies.set(cookie);
    const cacheControl = response.headers.get("cache-control");
    if (cacheControl) target.headers.set("cache-control", cacheControl);
    return target;
  };

  if (isAuthPath(pathname)) {
    const path = pathname.replace(/\/+$/, "");
    if (signedIn && (path === SIGN_IN_PATH || path === SIGN_UP_PATH)) {
      const target = safeNext(searchParams.get("next"));
      return withSession(NextResponse.redirect(new URL(target, request.url)));
    }
    return response;
  }

  if (signedIn) return response;

  if (isApiPath(pathname)) {
    return withSession(NextResponse.json({ error: "Sign in required" }, { status: 401 }));
  }

  const target = signInRedirectPath(pathname, search);
  return withSession(NextResponse.redirect(new URL(target, request.url)));
}
