// Validates the `next` parameter so sign-in and sign-up only ever return to a
// path on this site (no open redirect).
import { DEFAULT_NEXT, isAuthPath } from "./paths";

const BASE = "http://telescope.invalid";

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/**
 * True when a path would be read as protocol-relative (`//host`) by a browser:
 * a second slash, a backslash, or an encoded backslash right after the first `/`.
 */
function isProtocolRelative(path: string): boolean {
  return /^\/(?:\/|\\|%5c)/i.test(path);
}

/**
 * Returns `raw` as a same-site path (path + query + hash) when it is one, and
 * `fallback` otherwise. Rejects absolute URLs, protocol-relative URLs (`//x`),
 * backslashes (`/\x`, which browsers treat as `//x`), control characters and
 * the auth pages themselves (to avoid loops). The checks run again on the
 * normalised path, since dot segments can collapse into `//` (`/.//x`,
 * `/%2e//x` and `/a/..//x` all normalise to `//x`).
 */
export function safeNext(raw: unknown, fallback: string = DEFAULT_NEXT): string {
  if (typeof raw !== "string") return fallback;
  if (raw.length === 0 || raw.length > 2048) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (raw.includes("\\") || hasControlCharacter(raw)) return fallback;

  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  if (isProtocolRelative(url.pathname)) return fallback;
  if (isAuthPath(url.pathname)) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}

/** The first value of a search param that may be repeated. */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
