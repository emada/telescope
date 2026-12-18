// The dark, cinematic frame around every page. The nav appears only for a
// signed-in member and never on the auth pages.
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { getSessionUser } from "@/features/auth/session";
import { AppNav } from "./app-nav";

/** The nav when a member is signed in, otherwise nothing. */
export async function SessionNav() {
  // The session belongs to the request: never prerender past this point.
  await connection();
  const user = await getSessionUser().catch(() => null);
  if (!user) return null;
  return <AppNav />;
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div
      data-slot="app-shell"
      className="relative isolate flex min-h-dvh w-full flex-1 flex-col overflow-x-clip has-[[data-slot=bottom-nav]]:pb-[calc(64px+env(safe-area-inset-bottom))] md:has-[[data-slot=bottom-nav]]:pb-0"
    >
      {/* A dim projector glow from the top of the screen. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(1200px_500px_at_50%_-200px,#1b1726_0%,transparent_70%)]"
      />
      <Suspense fallback={null}>
        <SessionNav />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
