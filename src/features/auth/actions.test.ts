// The sign-up / sign-in / sign-out actions with Supabase and Next mocked.
import { beforeEach, describe, expect, it, vi } from "vitest";

const createUser = vi.fn();
const signInWithPassword = vi.fn();
const signOutMock = vi.fn();

vi.mock("@/lib/db/admin", () => ({
  createAdminClient: () => ({ auth: { admin: { createUser } } }),
}));
vi.mock("@/lib/db/server", () => ({
  createClient: async () => ({ auth: { signInWithPassword, signOut: signOutMock } }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));

class RedirectSignal extends Error {
  constructor(public url: string) {
    super(`redirect ${url}`);
  }
}

const { signIn, signOut, signUp } = await import("./actions");

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
}

async function redirectOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof RedirectSignal) return error.url;
    throw error;
  }
  throw new Error("expected a redirect");
}

const signUpFields = {
  displayName: "Ada Lovelace",
  email: "ada@example.com",
  password: "long-enough",
};

beforeEach(() => {
  createUser.mockReset().mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  signInWithPassword.mockReset().mockResolvedValue({ data: {}, error: null });
  signOutMock.mockReset().mockResolvedValue({ error: null });
});

describe("signUp", () => {
  it("creates a confirmed user with the display name, signs in, and goes to next", async () => {
    const url = await redirectOf(signUp({}, form({ ...signUpFields, next: "/collections/abc?x=1" })));
    expect(url).toBe("/collections/abc?x=1");
    expect(createUser).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "long-enough",
      email_confirm: true,
      user_metadata: { display_name: "Ada Lovelace" },
    });
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "long-enough",
    });
  });

  it("defaults to /discover and never follows an off-site next", async () => {
    expect(await redirectOf(signUp({}, form(signUpFields)))).toBe("/discover");
    expect(await redirectOf(signUp({}, form({ ...signUpFields, next: "//evil.example" })))).toBe(
      "/discover",
    );
    expect(
      await redirectOf(signUp({}, form({ ...signUpFields, next: "https://evil.example/" }))),
    ).toBe("/discover");
  });

  it("returns field errors without calling Supabase when the input is invalid", async () => {
    const state = await signUp({}, form({ ...signUpFields, password: "short" }));
    expect(state.fieldErrors?.password).toMatch(/at least 8/);
    expect(state.values).toEqual({ email: "ada@example.com", displayName: "Ada Lovelace" });
    expect(createUser).not.toHaveBeenCalled();
  });

  it("explains a duplicate email and does not sign in", async () => {
    createUser.mockResolvedValue({
      data: { user: null },
      error: { code: "email_exists", message: "already registered", status: 422 },
    });
    const state = await signUp({}, form(signUpFields));
    expect(state.fieldErrors?.email).toMatch(/already exists/);
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("never returns the password in the form state", async () => {
    createUser.mockResolvedValue({ data: { user: null }, error: { code: "unexpected_failure" } });
    const state = await signUp({}, form(signUpFields));
    expect(state.error).toBeTruthy();
    expect(JSON.stringify(state)).not.toContain("long-enough");
  });
});

describe("signIn", () => {
  it("signs in and returns to next", async () => {
    const url = await redirectOf(
      signIn({}, form({ email: "ada@example.com", password: "pw", next: "/explore/9" })),
    );
    expect(url).toBe("/explore/9");
  });

  it("shows an error for wrong credentials", async () => {
    signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });
    const state = await signIn({}, form({ email: "ada@example.com", password: "wrong" }));
    expect(state.error).toBe("Wrong email or password.");
    expect(state.values).toEqual({ email: "ada@example.com" });
  });

  it("rejects an off-site next after a good sign-in", async () => {
    const url = await redirectOf(
      signIn({}, form({ email: "ada@example.com", password: "pw", next: "/\\evil.example" })),
    );
    expect(url).toBe("/discover");
  });
});

describe("signOut", () => {
  it("clears the session and goes to /sign-in", async () => {
    expect(await redirectOf(signOut())).toBe("/sign-in");
    expect(signOutMock).toHaveBeenCalled();
  });
});
