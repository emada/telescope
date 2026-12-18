// Shared end-to-end helpers. Members created here are registered for cleanup:
// call `cleanupTestUsers` (re-exported below) in `test.afterAll`.
//
//   test.afterAll(cleanupTestUsers);
//   const member = await signUpFreshMember(page);
//   await expectNoHorizontalScroll(page);
import path from "node:path";
import { config as loadDotenv } from "dotenv";
import { expect, type Page } from "@playwright/test";
import { cleanupTestUsers, testPassword, trackTestUserByEmail, uniqueTestEmail } from "../src/lib/testing";

// The testing helpers read the Supabase settings when called, so this is in time.
loadDotenv({ path: path.resolve(__dirname, "..", ".env.local"), quiet: true });

export { cleanupTestUsers };

export type MemberCredentials = { email: string; password: string; displayName: string };

/**
 * Signs up a new member through /sign-up (R1) and waits until they are signed
 * in and away from the form. `next` is the page to land on (default /discover).
 */
export async function signUpFreshMember(
  page: Page,
  options: { displayName?: string; next?: string } = {},
): Promise<MemberCredentials> {
  const credentials: MemberCredentials = {
    email: uniqueTestEmail("e2e"),
    password: testPassword(),
    displayName: options.displayName ?? "E2E Member",
  };
  const query = options.next ? `?next=${encodeURIComponent(options.next)}` : "";
  await page.goto(`/sign-up${query}`);
  await page.getByLabel("Display name").fill(credentials.displayName);
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Password").fill(credentials.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).not.toHaveURL((url) => url.pathname === "/sign-up", { timeout: 30_000 });
  await trackTestUserByEmail(credentials.email);
  return credentials;
}

/** Fails when the page can scroll sideways at the current viewport (R12). */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const size = await page.evaluate(() => ({
    scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    size.scrollWidth,
    `page is ${size.scrollWidth}px wide in a ${size.clientWidth}px viewport`,
  ).toBeLessThanOrEqual(size.clientWidth);
}
