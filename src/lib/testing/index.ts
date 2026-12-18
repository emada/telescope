// Test members for integration and end-to-end tests. Server/Node only: uses
// the service-role key. Every user created here is remembered and removed by
// cleanupTestUsers() (call it in afterAll).
//
//   const alice = await createTestUser({ displayName: "Alice" });
//   await alice.client.from("collections").insert({ title: "Mine" });
//   afterAll(cleanupTestUsers);
import { randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/db/admin";
import type { Database } from "@/lib/db/types";
import { supabaseAnonKey, supabaseUrl } from "@/lib/db/env";

export type TestUser = {
  id: string;
  email: string;
  password: string;
  displayName: string;
  /** A client signed in as this user (RLS applies); signed out when `signIn: false`. */
  client: SupabaseClient<Database>;
};

const created = new Set<string>();

/** A unique address on a reserved domain, so no mail ever leaves. */
export function uniqueTestEmail(prefix = "test"): string {
  const id = `${Date.now().toString(36)}${randomBytes(4).toString("hex")}`;
  return `telescope-${prefix}-${id}@example.com`;
}

export function testPassword(): string {
  return `Pw-${randomBytes(12).toString("base64url")}`;
}

/** A Supabase client with the anon key and no stored session (Node). */
export function createAnonClient(): SupabaseClient<Database> {
  return createClient<Database>(supabaseUrl(), supabaseAnonKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Creates a confirmed member through the admin API (as sign-up does, D3).
 * With `signIn` (the default) the returned client is signed in as them;
 * pass `signIn: false` when only the credentials are needed (sign-in counts
 * against Supabase's per-IP rate limit).
 */
export async function createTestUser(
  options: { displayName?: string; emailPrefix?: string; signIn?: boolean } = {},
): Promise<TestUser> {
  const email = uniqueTestEmail(options.emailPrefix);
  const password = testPassword();
  const displayName = options.displayName ?? "Test Member";

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (error || !data.user) {
    throw new Error(`createTestUser: ${error?.message ?? "no user returned"}`);
  }
  created.add(data.user.id);

  const client = createAnonClient();
  if (options.signIn !== false) {
    const { error: signInError } = await client.auth.signInWithPassword({ email, password });
    if (signInError) throw new Error(`createTestUser sign-in: ${signInError.message}`);
  }

  return { id: data.user.id, email, password, displayName, client };
}

/** Remembers a user created some other way (e.g. through the sign-up form) for cleanup. */
export async function trackTestUserByEmail(email: string): Promise<string | null> {
  const id = await findUserIdByEmail(email);
  if (id) created.add(id);
  return id;
}

export async function findUserIdByEmail(email: string): Promise<string | null> {
  const admin = createAdminClient();
  const wanted = email.trim().toLowerCase();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`findUserIdByEmail: ${error.message}`);
    const hit = data.users.find((u) => u.email?.toLowerCase() === wanted);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** Deletes one user (their profile and data go with them by cascade). */
export async function deleteTestUser(id: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error && error.status !== 404) {
    throw new Error(`deleteTestUser: ${error.message}`);
  }
  created.delete(id);
}

/** Deletes every user created or tracked by this module. */
export async function cleanupTestUsers(): Promise<void> {
  const ids = [...created];
  const results = await Promise.allSettled(ids.map((id) => deleteTestUser(id)));
  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length > 0) {
    throw new Error(`cleanupTestUsers: ${failed.length} of ${ids.length} users not deleted`);
  }
}
