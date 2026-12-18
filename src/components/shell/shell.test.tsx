// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

const nav = vi.hoisted(() => ({ pathname: "/discover" }));
const session = vi.hoisted(() => ({
  fail: false,
  user: { id: "u1", email: "member@example.com" } as { id: string; email: string } | null,
}));

vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/features/auth/session", () => ({
  getSessionUser: async () => {
    if (session.fail) throw new Error("Supabase unreachable");
    return session.user;
  },
}));
// The real button posts a Server Action; a plain button keeps the test offline.
vi.mock("@/features/auth/sign-out-button", () => ({
  SignOutButton: ({ children = "Sign out", className }: { children?: React.ReactNode; className?: string }) => (
    <form>
      <button type="submit" className={className}>
        {children}
      </button>
    </form>
  ),
}));

import { AppNav, NAV_ITEMS, Page, PageHeader, SessionNav, isActivePath } from ".";

beforeEach(() => {
  nav.pathname = "/discover";
  session.fail = false;
  session.user = { id: "u1", email: "member@example.com" };
});
afterEach(cleanup);

const expected = [
  ["Discover", "/discover"],
  ["Discoveries", "/discoveries"],
  ["Collections", "/collections"],
  ["Explore", "/explore"],
];

describe("AppNav", () => {
  it("renders the four destinations in the top bar and the bottom bar, and sign out", () => {
    render(<AppNav />);
    const [top, bottom] = screen.getAllByRole("navigation", { name: "Main" });
    for (const bar of [top, bottom]) {
      const links = within(bar).getAllByRole("link");
      expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual(expected);
    }
    expect(bottom.getAttribute("data-slot")).toBe("bottom-nav");
    expect(screen.getByRole("button", { name: "Sign out" })).toBeDefined();
    expect(screen.getByRole("link", { name: "TeleScope" }).getAttribute("href")).toBe("/discover");
  });

  it("marks the current section, including pages below it", () => {
    nav.pathname = "/collections/abc";
    render(<AppNav />);
    const current = screen.getAllByRole("link", { current: "page" });
    expect(current).toHaveLength(2);
    expect(current.every((link) => link.textContent === "Collections")).toBe(true);
  });

  it("stays off the auth pages", () => {
    nav.pathname = "/sign-out";
    const { container } = render(<AppNav />);
    expect(container.innerHTML).toBe("");
  });
});

describe("SessionNav", () => {
  it("shows the nav to a signed-in member", async () => {
    render(await SessionNav());
    expect(screen.getAllByRole("navigation", { name: "Main" })).toHaveLength(2);
  });

  it("shows nothing when signed out or when the session check fails", async () => {
    session.user = null;
    expect(await SessionNav()).toBeNull();
    session.user = { id: "u1", email: "member@example.com" };
    session.fail = true;
    expect(await SessionNav()).toBeNull();
  });
});

describe("isActivePath", () => {
  it("matches the section and its sub-pages only", () => {
    expect(isActivePath("/explore", "/explore")).toBe(true);
    expect(isActivePath("/explore/", "/explore")).toBe(true);
    expect(isActivePath("/explore/c1", "/explore")).toBe(true);
    expect(isActivePath("/explorer", "/explore")).toBe(false);
    expect(isActivePath(null, "/explore")).toBe(false);
    expect(NAV_ITEMS).toHaveLength(4);
  });
});

describe("Page", () => {
  it("gives one main landmark and a level-1 heading", () => {
    render(
      <Page>
        <PageHeader title="Explore" eyebrow="Community" lead="Published collections." />
      </Page>,
    );
    expect(screen.getByRole("main").id).toBe("main");
    expect(screen.getByRole("heading", { level: 1, name: "Explore" })).toBeDefined();
  });
});
