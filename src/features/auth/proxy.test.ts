// The sign-in wall with Supabase mocked: who is sent where.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

let claims: { sub: string } | null = null;
let refreshedCookie: { name: string; value: string } | null = null;

vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    options: {
      cookies: {
        setAll: (c: { name: string; value: string; options: object }[], h: object) => void;
      };
    },
  ) => ({
    auth: {
      getClaims: async () => {
        if (refreshedCookie) {
          options.cookies.setAll([{ ...refreshedCookie, options: { path: "/" } }], {
            "Cache-Control": "private, no-cache, no-store",
          });
        }
        return { data: claims ? { claims } : null, error: null };
      },
    },
  }),
}));

process.env.NEXT_PUBLIC_SUPABASE_URL = "http://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";

const { authProxy, signInRedirectPath } = await import("./proxy");

function request(path: string) {
  return new NextRequest(new URL(path, "http://localhost:3000"));
}

beforeEach(() => {
  claims = null;
  refreshedCookie = null;
});

describe("signed out", () => {
  it("sends a collection link to sign-in with next = path + query", async () => {
    const res = await authProxy(request("/collections/abc?tab=notes"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/sign-in?next=%2Fcollections%2Fabc%3Ftab%3Dnotes",
    );
  });

  it.each(["/", "/discover", "/explore/1", "/recommend/film/x", "/discoveries"])(
    "walls %s",
    async (path) => {
      const res = await authProxy(request(path));
      expect(res.status).toBe(307);
      expect(new URL(res.headers.get("location")!).pathname).toBe("/sign-in");
    },
  );

  it.each(["/sign-in", "/sign-in?next=%2Fx", "/sign-up", "/sign-out"])(
    "lets %s through",
    async (path) => {
      const res = await authProxy(request(path));
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("x-middleware-next")).toBe("1");
    },
  );

  it("answers 401 for the API instead of redirecting", async () => {
    const res = await authProxy(request("/api/discover"));
    expect(res.status).toBe(401);
  });
});

describe("signed in", () => {
  beforeEach(() => {
    claims = { sub: "user-1" };
  });

  it("lets pages through", async () => {
    const res = await authProxy(request("/collections/abc"));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends /sign-in to its safe next", async () => {
    const res = await authProxy(request("/sign-in?next=%2Fcollections%2Fabc"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/collections/abc");
  });

  it("never sends /sign-in to an off-site next", async () => {
    const res = await authProxy(request("/sign-in?next=%2F%2Fevil.example"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/discover");
  });

  it.each(["/.//evil.com", "/%2e//evil.com", "/a/..//evil.com"])(
    "never sends /sign-in off-site when next %s normalises to //evil.com",
    async (next) => {
      const res = await authProxy(request(`/sign-in?next=${encodeURIComponent(next)}`));
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("http://localhost:3000/discover");
    },
  );

  it("keeps the refreshed session cookie on the response", async () => {
    refreshedCookie = { name: "sb-test-auth-token", value: "fresh" };
    const res = await authProxy(request("/collections/abc"));
    expect(res.cookies.get("sb-test-auth-token")?.value).toBe("fresh");
  });
});

it("keeps a refreshed cookie on a redirect too", async () => {
  refreshedCookie = { name: "sb-test-auth-token", value: "" };
  const res = await authProxy(request("/discover"));
  expect(res.status).toBe(307);
  expect(res.cookies.get("sb-test-auth-token")).toBeDefined();
});

describe("signInRedirectPath", () => {
  it("encodes next and drops an unsafe one", () => {
    expect(signInRedirectPath("/explore/1", "?a=b")).toBe("/sign-in?next=%2Fexplore%2F1%3Fa%3Db");
    expect(signInRedirectPath("//evil.example", "")).toBe("/sign-in");
  });
});
