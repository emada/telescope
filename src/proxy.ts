// Next.js 16 proxy (formerly middleware): the sign-in wall on every page (R2).
// The logic lives in src/features/auth/proxy.ts.
import type { NextRequest } from "next/server";
import { authProxy } from "@/features/auth/proxy";

export async function proxy(request: NextRequest) {
  return authProxy(request);
}

export const config = {
  matcher: [
    // Everything except Next.js internals, the favicon and public files (by extension).
    "/((?!_next/static|_next/image|_next/data|favicon\\.ico|.*\\.(?:svg|png|jpe?g|gif|webp|avif|ico|txt|xml|webmanifest|json|woff2?|ttf|css|js|map)$).*)",
  ],
};
