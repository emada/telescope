// @vitest-environment jsdom
// Explore's mapping and screens, offline (R10).
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { CollectionDetail } = await import("./collection-detail");
const { ExploreList } = await import("./explore-list");
const { sortNewestFirst, toFilmImage, toPublishedCollection } = await import("./queries");
type CollectionRow = import("./queries").CollectionRow;

afterEach(cleanup);

const film = (id: string, title: string) => ({
  id,
  title,
  year: 1985,
  directors: ["Agnès Varda"],
  countries: ["France"],
  image: null,
});

const row: CollectionRow = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Walking Away",
  introduction: "People who step off the path.",
  published_at: "2026-12-12T10:00:00Z",
  user_id: "curator-1",
  profiles: { display_name: "Margot Lindqvist" },
  collection_films: [
    { note: "Second note", position: 1, films: film("Q2", "Wanda") },
    { note: "First note", position: 0, films: film("Q1", "Vagabond") },
    { note: "Missing film", position: 2, films: null },
  ],
};

describe("toPublishedCollection", () => {
  it("orders films by position, counts them and names the curator", () => {
    const view = toPublishedCollection(row);
    expect(view.films.map((f) => f.film.title)).toEqual(["Vagabond", "Wanda"]);
    expect(view.films[0].note).toBe("First note");
    expect(view.filmCount).toBe(2);
    expect(view.curatorName).toBe("Margot Lindqvist");
    expect(view.curatorId).toBe("curator-1");
  });

  it("accepts the embedded profile as an array and falls back when it is missing", () => {
    expect(toPublishedCollection({ ...row, profiles: [{ display_name: "Tomás" }] }).curatorName).toBe("Tomás");
    expect(toPublishedCollection({ ...row, profiles: null }).curatorName).toBe("A member");
  });

  it("keeps a well-formed Commons image and drops a malformed one", () => {
    const image = { file: "a.jpg", url: "https://commons.wikimedia.org/a.jpg", page: "https://commons.wikimedia.org/p" };
    expect(toFilmImage(image)).toEqual(image);
    expect(toFilmImage({ file: "a.jpg" })).toBeNull();
    expect(toFilmImage(null)).toBeNull();
  });
});

describe("sortNewestFirst", () => {
  it("puts the most recently published first", () => {
    const list = [
      { id: "a", publishedAt: "2026-12-01T00:00:00Z" },
      { id: "b", publishedAt: "2026-12-18T00:00:00Z" },
      { id: "c", publishedAt: null },
      { id: "d", publishedAt: "2026-12-10T00:00:00Z" },
    ];
    expect(sortNewestFirst(list).map((c) => c.id)).toEqual(["b", "d", "a", "c"]);
  });
});

describe("ExploreList", () => {
  it("shows curator, title, introduction, film count and a strip, linking to the collection", () => {
    render(<ExploreList collections={[toPublishedCollection(row)]} viewerId="someone-else" />);
    const link = screen.getByRole("link", { name: /Walking Away/ });
    expect(link.getAttribute("href")).toBe(`/explore/${row.id}`);
    expect(link.textContent).toContain("Curated by Margot Lindqvist");
    expect(link.textContent).toContain("12 Dec 2026");
    expect(link.textContent).toContain("People who step off the path.");
    expect(link.textContent).toContain("2 films");
    expect(within(link).getByRole("list", { name: "Films in Walking Away" })).toBeDefined();
  });

  it("says when nothing is published", () => {
    render(<ExploreList collections={[]} />);
    expect(screen.getByText("Nothing published yet.")).toBeDefined();
  });
});

describe("CollectionDetail", () => {
  it("shows the films with their notes and links to recommend the collection and each film", () => {
    render(<CollectionDetail collection={toPublishedCollection(row)} viewerId="someone-else" />);
    expect(screen.getByRole("heading", { level: 1, name: "Walking Away" })).toBeDefined();
    const vagabond = screen.getByRole("article", { name: "Vagabond" });
    expect(within(vagabond).getByText("First note")).toBeDefined();
    expect(within(vagabond).getByRole("link", { name: "Recommend" }).getAttribute("href")).toBe("/recommend/film/Q1");
    expect(screen.getByRole("link", { name: "Recommend this collection" }).getAttribute("href")).toBe(
      `/recommend/collection/${row.id}`,
    );
    expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
  });

  it("offers Edit to the curator", () => {
    render(<CollectionDetail collection={toPublishedCollection(row)} viewerId="curator-1" />);
    expect(screen.getByRole("link", { name: "Edit" }).getAttribute("href")).toBe(`/collections/${row.id}`);
    expect(screen.getByText(/Curated by you/)).toBeDefined();
  });
});
