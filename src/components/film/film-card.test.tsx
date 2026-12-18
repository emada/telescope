// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { FIXTURE_FILMS, type FilmCardData } from "@/lib/contracts";
import { FilmCard, FilmStrip, commonsThumbUrl, joinNames, titleCardPalette } from ".";

afterEach(cleanup);

const withImage = FIXTURE_FILMS.find((event) => event.film.image)!.film; // The Woman in the Dunes
const withoutImage = FIXTURE_FILMS.find((event) => !event.film.image)!.film; // Vagabond

describe("FilmCard", () => {
  it("shows the Commons image with alt text when the film has one", () => {
    render(<FilmCard film={withImage} />);
    const article = screen.getByRole("article", { name: "The Woman in the Dunes" });
    expect(within(article).getByRole("heading", { level: 3, name: "The Woman in the Dunes" })).toBeDefined();
    const img = within(article).getByRole("img", { name: /The Woman in the Dunes \(1964\)/ }) as HTMLImageElement;
    expect(img.tagName).toBe("IMG");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("src")).toContain("Eiga-Hyoron-1965-March-3.jpg");
    expect(img.getAttribute("src")).toContain("width=");
    expect(article.querySelector("[data-slot=title-card]")).toBeNull();
    expect(article.textContent).toContain("Hiroshi Teshigahara");
    expect(article.textContent).toContain("Japan");
  });

  it("shows the designed title card with year, director and country when there is no image", () => {
    render(<FilmCard film={withoutImage} explanation="Because it is about leaving." explanationLabel="Why it fits" />);
    const article = screen.getByRole("article", { name: "Vagabond" });
    const card = within(article).getByRole("img", { name: "Title card: Vagabond, 1985" });
    expect(card.tagName).toBe("DIV");
    expect(card.textContent).toContain("Vagabond");
    expect(card.textContent).toContain("1985");
    expect(card.textContent).toContain("Agnès Varda");
    expect(card.textContent).toContain("France");
    expect(article.querySelector("img")).toBeNull();
    expect(within(article).getByText("Because it is about leaving.")).toBeDefined();
    expect(within(article).getByText("Why it fits")).toBeDefined();
  });

  it("falls back to the title card when the image fails to load", () => {
    render(<FilmCard film={withImage} />);
    fireEvent.error(screen.getByRole("img", { name: /Wikimedia Commons/ }));
    expect(screen.getByRole("img", { name: "Title card: The Woman in the Dunes, 1964" })).toBeDefined();
    expect(document.querySelector("img")).toBeNull();
  });

  it("renders the selection and action slots and the heading level", () => {
    render(
      <FilmCard
        film={withoutImage}
        headingLevel={2}
        selected
        selection={<input type="checkbox" aria-label="Select Vagabond" />}
        actions={<button type="button">Recommend</button>}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Vagabond" })).toBeDefined();
    expect(screen.getByRole("checkbox", { name: "Select Vagabond" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Recommend" })).toBeDefined();
    expect(screen.getByRole("article").getAttribute("data-selected")).toBe("true");
  });

  it("handles a film without year, directors or countries", () => {
    const bare: FilmCardData = { id: "Q0", title: "Untitled", year: null, directors: [], countries: [], image: null };
    render(<FilmCard film={bare} />);
    expect(screen.getByRole("img", { name: "Title card: Untitled" })).toBeDefined();
  });
});

describe("title card palette", () => {
  it("is deterministic per film id and differs between films", () => {
    expect(titleCardPalette("Q2298257")).toEqual(titleCardPalette("Q2298257"));
    const hues = new Set(FIXTURE_FILMS.map((event) => titleCardPalette(event.film.id).hue));
    expect(hues.size).toBe(FIXTURE_FILMS.length);
    const palette = titleCardPalette("Q2298257");
    expect(palette.hue).toBeGreaterThanOrEqual(0);
    expect(palette.hue).toBeLessThan(360);
    expect(palette.background).toMatch(/^radial-gradient\(/);
  });

  it("renders the same colours for the same film twice", () => {
    render(
      <>
        <FilmCard film={withoutImage} />
        <FilmCard film={withoutImage} layout="stacked" />
      </>,
    );
    const cards = screen.getAllByRole("img", { name: "Title card: Vagabond, 1985" });
    expect(cards).toHaveLength(2);
    expect(cards[0].getAttribute("style")).toBe(cards[1].getAttribute("style"));
    expect(cards[0].getAttribute("data-hue")).toBe(String(titleCardPalette(withoutImage.id).hue));
  });
});

describe("FilmStrip", () => {
  const films = FIXTURE_FILMS.map((event) => event.film);

  it("shows every film when they fit", () => {
    render(<FilmStrip films={films} label="Films in Leaving everything" />);
    const list = screen.getByRole("list", { name: "Films in Leaving everything" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(within(list).getByRole("img", { name: "Title card: Old Joy, 2006" })).toBeDefined();
    expect(within(list).getByRole("img", { name: /Two-Lane Blacktop \(1971\)/ })).toBeDefined();
  });

  it("caps the strip with a +N tile and renders nothing when empty", () => {
    const { rerender, container } = render(<FilmStrip films={films} max={3} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText("and 2 more films")).toBeDefined();
    rerender(<FilmStrip films={[]} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("format", () => {
  it("joins names and scales Commons URLs", () => {
    expect(joinNames(["A"])).toBe("A");
    expect(joinNames(["A", "B", "C"])).toBe("A, B and C");
    expect(joinNames(["A", "B", "C", "D", "E"])).toBe("A, B, C and 2 more");
    expect(commonsThumbUrl("https://commons.wikimedia.org/wiki/Special:FilePath/X.jpg", 300)).toBe(
      "https://commons.wikimedia.org/wiki/Special:FilePath/X.jpg?width=300",
    );
    expect(commonsThumbUrl("https://example.com/x.jpg", 300)).toBe("https://example.com/x.jpg");
  });
});
