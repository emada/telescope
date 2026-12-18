// R1 and R2 end to end: sign-up signs in at once, the sign-in wall returns to
// the requested link, sign-out, wrong password, and no open redirect.
// Pages behind the wall may not exist yet, so these assert on the URL only.
import path from "node:path";
import { config as loadDotenv } from "dotenv";
import { expect, test, type Page } from "@playwright/test";
import {
  cleanupTestUsers,
  createTestUser,
  testPassword,
  trackTestUserByEmail,
  uniqueTestEmail,
} from "../src/lib/testing";

// The helpers read the Supabase settings when called, so loading them here is in time.
loadDotenv({ path: path.resolve(__dirname, "..", ".env.local"), quiet: true });

test.afterAll(async () => {
  await cleanupTestUsers();
});

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

function expectSignInFor(page: Page, next: string) {
  return expect(page).toHaveURL(
    (url) => url.pathname === "/sign-in" && url.searchParams.get("next") === next,
  );
}

test("sign-up signs in at once and lands on the requested page", async ({ page }) => {
  await page.goto("/discover");
  await expectSignInFor(page, "/discover");

  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/sign-up");

  const email = uniqueTestEmail("e2e-signup");
  await page.getByLabel("Display name").fill("E2E Curator");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(testPassword());
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL((url) => url.pathname === "/discover");
  await trackTestUserByEmail(email);

  // Signed in: another walled page is reached directly.
  await page.goto("/collections/after-sign-up");
  await expect(page).toHaveURL((url) => url.pathname === "/collections/after-sign-up");
});

test("sign-up rejects a short password and a taken email", async ({ page }) => {
  const existing = await createTestUser({ signIn: false });

  await page.goto("/sign-up");
  await page.getByLabel("Display name").fill("Someone");
  await page.getByLabel("Email").fill(uniqueTestEmail("e2e-short"));
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

  await page.getByLabel("Email").fill(existing.email);
  await page.getByLabel("Password").fill(testPassword());
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/already exists/)).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === "/sign-up");
});

test("a signed-out collection link goes to sign-in, then back to that link", async ({ page }) => {
  const member = await createTestUser({ signIn: false });

  await page.goto("/collections/abc?tab=notes");
  await expectSignInFor(page, "/collections/abc?tab=notes");

  await signIn(page, member.email, member.password);
  await expect(page).toHaveURL(
    (url) => url.pathname === "/collections/abc" && url.search === "?tab=notes",
  );
});

test("a wrong password shows an error and stays on sign-in", async ({ page }) => {
  const member = await createTestUser({ signIn: false });

  await page.goto("/sign-in");
  await signIn(page, member.email, "not-the-password");
  await expect(
    page.getByRole("alert").filter({ hasText: "Wrong email or password." }),
  ).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === "/sign-in");
});

test("sign-in ignores an off-site next; sign-out ends the session", async ({ page }) => {
  const member = await createTestUser({ signIn: false });

  await page.goto("/sign-in?next=%2F%2Fevil.example%2Fsteal");
  await signIn(page, member.email, member.password);
  await expect(page).toHaveURL("/discover");

  await page.goto("/sign-out");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/sign-in");

  await page.goto("/explore");
  await expectSignInFor(page, "/explore");
});
