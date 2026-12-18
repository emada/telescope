import { describe, expect, it } from "vitest";
import { firstFieldErrors, signInSchema, signUpSchema } from "./schemas";

const valid = { displayName: "Ada", email: "Ada@Example.com ", password: "long-enough" };

describe("signUpSchema", () => {
  it("accepts a valid sign-up and normalises email and name", () => {
    const parsed = signUpSchema.parse({ ...valid, displayName: "  Ada  " });
    expect(parsed).toEqual({ displayName: "Ada", email: "ada@example.com", password: "long-enough" });
  });

  it("rejects a short password", () => {
    const result = signUpSchema.safeParse({ ...valid, password: "short" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstFieldErrors(result.error)).toEqual({ password: "Use at least 8 characters." });
    }
  });

  it("rejects an invalid email and a blank display name", () => {
    const result = signUpSchema.safeParse({ ...valid, email: "nope", displayName: "   " });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = firstFieldErrors(result.error);
      expect(errors.email).toBe("Enter a valid email address.");
      expect(errors.displayName).toBe("Enter a display name.");
    }
  });

  it("rejects a display name longer than the profile allows", () => {
    expect(signUpSchema.safeParse({ ...valid, displayName: "x".repeat(81) }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, displayName: "x".repeat(80) }).success).toBe(true);
  });
});

describe("signInSchema", () => {
  it("requires an email and a password", () => {
    const result = signInSchema.safeParse({ email: "", password: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Object.keys(firstFieldErrors(result.error)).sort()).toEqual(["email", "password"]);
    }
  });

  it("does not apply the sign-up password length to sign-in", () => {
    expect(signInSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });
});
