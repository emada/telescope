// Live: createTestUser gives a confirmed, signed-in member with a profile
// (the trigger copies user_metadata.display_name), and cleanup removes them.
import { afterAll, describe, expect, it } from "vitest";
import { createAdminClient } from "@/lib/db/admin";
import { cleanupTestUsers, createAnonClient, createTestUser } from "./index";

afterAll(cleanupTestUsers);

describe("createTestUser", () => {
  it("creates a signed-in member whose profile carries the display name", async () => {
    const user = await createTestUser({ displayName: "Integration Curator" });

    const { data: auth } = await user.client.auth.getUser();
    expect(auth.user?.id).toBe(user.id);
    expect(auth.user?.email_confirmed_at).toBeTruthy();

    const { data: profile, error } = await user.client
      .from("profiles")
      .select("id, display_name")
      .eq("id", user.id)
      .single();
    expect(error).toBeNull();
    expect(profile).toEqual({ id: user.id, display_name: "Integration Curator" });
  });

  it("anon (signed out) cannot read profiles", async () => {
    const { data, error } = await createAnonClient().from("profiles").select("id").limit(1);
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });

  it("cleanup deletes the users it created", async () => {
    const user = await createTestUser({ signIn: false });
    await cleanupTestUsers();
    const { data } = await createAdminClient().auth.admin.getUserById(user.id);
    expect(data.user).toBeNull();
  });
});
