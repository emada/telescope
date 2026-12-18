// Service-role Supabase client: bypasses RLS. Server only (sign-up per D3,
// scripts, test set-up). Never import it from a Client Component.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseServiceRoleKey, supabaseUrl } from "./env";

export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("createAdminClient must only run on the server");
  }
  return createClient<Database>(supabaseUrl(), supabaseServiceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
