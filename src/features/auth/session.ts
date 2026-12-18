// The signed-in member, for Server Components, Server Actions and Route Handlers.
// The proxy already sends signed-out page requests to sign-in; these helpers
// are the second check inside the page or action (and the only one for /api).
import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/server";
import { SIGN_IN_PATH } from "./paths";

export type SessionUser = { id: string; email: string | null };

/** The signed-in member, or null. Verifies the session with Supabase Auth. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || !sub) return null;
  const email = data.claims.email;
  return { id: sub, email: typeof email === "string" ? email : null };
}

/** The signed-in member; redirects to sign-in when there is none. */
export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(SIGN_IN_PATH);
  return user;
}
