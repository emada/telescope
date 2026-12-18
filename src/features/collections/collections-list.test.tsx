// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { FIXTURE_FILMS } from "@/lib/contracts";
import { CollectionsList } from "./collections-list";
import type { CollectionSummary } from "./repository";

afterEach(cleanup);

const films = FIXTURE_FILMS.map((event) => event.film);

function collection(overrides: Partial<CollectionSummary>): CollectionSummary {
  return {
    id: "6f1c2b9e-3a4d-4f5e-8a7b-1c2d3e4f5a6b",
    title: "Leaving everything behind",
    introduction: "Quiet departures.",
    isPublic: false,
    publishedAt: null,
    createdAt: "2026-12-18T00:00:00Z",
    updatedAt: "2026-12-18T00:00:00Z",
    films: films.slice(0, 3),
    ...overrides,
  };
}

describe("CollectionsList", () => {
  it("links each collection to its editor with status and film count", () => {
    render(
      <CollectionsList
        collections={[
          collection({}),
          collection({ id: "7f1c2b9e-3a4d-4f5e-8a7b-1c2d3e4f5a6b", title: "Published one", isPublic: true, films: films.slice(0, 1) }),
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "Your collections" });
    const first = within(list).getByRole("link", { name: /Leaving everything behind/ });
    expect(first.getAttribute("href")).toBe("/collections/6f1c2b9e-3a4d-4f5e-8a7b-1c2d3e4f5a6b");
    expect(first.textContent).toContain("Private");
    expect(first.textContent).toContain("3 films");
    const second = within(list).getByRole("link", { name: /Published one/ });
    expect(second.textContent).toContain("Published");
    expect(second.textContent).toContain("1 film");
  });

  it("shows how to start when there are no collections", () => {
    render(<CollectionsList collections={[]} />);
    expect(screen.getByText(/No collections yet/)).toBeDefined();
    expect(screen.getByRole("link", { name: "Discover films" }).getAttribute("href")).toBe("/discover");
  });
});
