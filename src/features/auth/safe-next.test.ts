import { describe, expect, it } from "vitest";
import { DEFAULT_NEXT, isAuthPath, withNext } from "./paths";
import { firstParam, safeNext } from "./safe-next";

describe("safeNext", () => {
  it.each([
    ["/collections/abc", "/collections/abc"],
    ["/collections/abc?tab=films#notes", "/collections/abc?tab=films#notes"],
    ["/explore/123", "/explore/123"],
    ["/", "/"],
    ["/recommend/film/f%2F1", "/recommend/film/f%2F1"],
  ])("keeps the same-site path %s", (raw, expected) => {
    expect(safeNext(raw)).toBe(expected);
  });

  it.each([
    ["https://evil.example/x"],
    ["http://evil.example"],
    ["//evil.example/x"],
    ["///evil.example"],
    ["/\\evil.example"],
    ["\\\\evil.example"],
    ["javascript:alert(1)"],
    ["data:text/html,hi"],
    ["evil.example"],
    ["collections/abc"],
    ["/\tevil"],
    ["/\nevil"],
    [""],
    ["/" + "a".repeat(3000)],
  ])("rejects %j", (raw) => {
    expect(safeNext(raw)).toBe(DEFAULT_NEXT);
  });

  it("rejects the auth pages themselves (no loops)", () => {
    expect(safeNext("/sign-in?next=/x")).toBe(DEFAULT_NEXT);
    expect(safeNext("/sign-up")).toBe(DEFAULT_NEXT);
    expect(safeNext("/sign-out/")).toBe(DEFAULT_NEXT);
  });

  it("rejects non-strings and uses the given fallback", () => {
    expect(safeNext(null)).toBe(DEFAULT_NEXT);
    expect(safeNext(undefined)).toBe(DEFAULT_NEXT);
    expect(safeNext(42)).toBe(DEFAULT_NEXT);
    expect(safeNext("//x", "/home")).toBe("/home");
  });

  it("normalises dot segments without leaving the site", () => {
    expect(safeNext("/a/../../collections/x")).toBe("/collections/x");
  });

  it.each([
    ["/.//evil.com"],
    ["/%2e//evil.com"],
    ["/%2E//evil.com"],
    ["/a/..//evil.com"],
    ["/a/%2e%2e//evil.com"],
    ["/.//evil.com/x?y=1#z"],
    ["/%5cevil.com"],
    ["/%5Cevil.com"],
    ["/./%5cevil.com"],
  ])("rejects %j, which normalises to a protocol-relative path", (raw) => {
    expect(safeNext(raw)).toBe(DEFAULT_NEXT);
  });
});

describe("firstParam", () => {
  it("takes the first of a repeated parameter", () => {
    expect(firstParam(["/a", "/b"])).toBe("/a");
    expect(firstParam("/a")).toBe("/a");
    expect(firstParam(undefined)).toBeUndefined();
  });
});

describe("paths", () => {
  it("recognises the auth pages", () => {
    expect(isAuthPath("/sign-in")).toBe(true);
    expect(isAuthPath("/sign-up/")).toBe(true);
    expect(isAuthPath("/sign-out")).toBe(true);
    expect(isAuthPath("/sign-in-later")).toBe(false);
    expect(isAuthPath("/")).toBe(false);
  });

  it("carries next on links between auth pages, except the default", () => {
    expect(withNext("/sign-up", "/collections/a?b=1")).toBe(
      "/sign-up?next=%2Fcollections%2Fa%3Fb%3D1",
    );
    expect(withNext("/sign-up", DEFAULT_NEXT)).toBe("/sign-up");
  });
});
