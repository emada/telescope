// Auth routes and the page a member lands on after signing in.

export const SIGN_IN_PATH = "/sign-in";
export const SIGN_UP_PATH = "/sign-up";
export const SIGN_OUT_PATH = "/sign-out";

/** Where sign-in and sign-up go when no valid `next` is given. */
export const DEFAULT_NEXT = "/discover";

/** Pages reachable while signed out. */
export const PUBLIC_PATHS = [SIGN_IN_PATH, SIGN_UP_PATH, SIGN_OUT_PATH] as const;

/** True for /sign-in, /sign-up and /sign-out (with or without a trailing slash). */
export function isAuthPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return (PUBLIC_PATHS as readonly string[]).includes(path);
}

/** A link to an auth page that carries `next` along. */
export function withNext(path: string, next: string): string {
  if (next === DEFAULT_NEXT) return path;
  return `${path}?next=${encodeURIComponent(next)}`;
}
