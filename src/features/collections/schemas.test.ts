import { describe, expect, it } from "vitest";
import {
  MAX_FILMS_PER_ADD,
  NOTE_MAX,
  TITLE_MAX,
  isCollectionId,
  parseAddForm,
  parseEditForm,
  parseFilmIds,
} from "./schemas";

const COLLECTION_ID = "6f1c2b9e-3a4d-4f5e-8a7b-1c2d3e4f5a6b";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("parseFilmIds", () => {
  it("keeps catalogue-shaped ids once, in order, and drops anything else", () => {
    expect(parseFilmIds(form({ films: "Q2, Q1 ,Q2,,tt0079944,<script>,Q3" }))).toEqual(["Q2", "Q1", "Q3"]);
  });

  it("caps the number of films", () => {
    const ids = Array.from({ length: MAX_FILMS_PER_ADD + 5 }, (_, i) => `Q${i + 1}`).join(",");
    expect(parseFilmIds(form({ films: ids }))).toHaveLength(MAX_FILMS_PER_ADD);
  });
});

describe("parseAddForm", () => {
  it("reads a new collection with trimmed title, introduction and a note per film", () => {
    const result = parseAddForm(
      form({
        films: "Q1,Q2,Q3",
        mode: "new",
        title: "  Leaving everything behind ",
        introduction: " Quiet departures. ",
        "note-Q1": " Why one ",
        "note-Q2": "Why two",
        "note-Q3": "",
      }),
    );
    expect(result).toEqual({
      ok: true,
      value: {
        mode: "new",
        title: "Leaving everything behind",
        introduction: "Quiet departures.",
        filmIds: ["Q1", "Q2", "Q3"],
        notes: [
          { filmId: "Q1", note: "Why one" },
          { filmId: "Q2", note: "Why two" },
          { filmId: "Q3", note: "" },
        ],
      },
    });
  });

  it("requires a title for a new collection and at least one film", () => {
    const result = parseAddForm(form({ films: "", mode: "new", title: "   " }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.title).toBe("A collection needs a title.");
    expect(result.fieldErrors.films).toBe("Select at least one film first.");
  });

  it("rejects a title that is too long and a note that is too long", () => {
    const result = parseAddForm(
      form({ films: "Q1", mode: "new", title: "x".repeat(TITLE_MAX + 1), "note-Q1": "n".repeat(NOTE_MAX + 1) }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.title).toMatch(/under/);
    expect(result.fieldErrors.notes?.Q1).toMatch(/under/);
  });

  it("reads an existing collection by id and needs a valid id", () => {
    const ok = parseAddForm(form({ films: "Q1", mode: "existing", collection: COLLECTION_ID, "note-Q1": "n" }));
    expect(ok).toEqual({
      ok: true,
      value: { mode: "existing", collectionId: COLLECTION_ID, filmIds: ["Q1"], notes: [{ filmId: "Q1", note: "n" }] },
    });
    const bad = parseAddForm(form({ films: "Q1", mode: "existing", collection: "1 or 1=1" }));
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.fieldErrors.collection).toBe("Choose a collection.");
  });
});

describe("parseEditForm", () => {
  it("changes only the notes of films in the collection that are in the form", () => {
    const result = parseEditForm(
      form({ title: "Mine", introduction: "", "note-Q1": " edited ", "note-Q9": "not in the collection" }),
      ["Q1", "Q2"],
    );
    expect(result).toEqual({
      ok: true,
      value: { title: "Mine", introduction: "", notes: [{ filmId: "Q1", note: "edited" }] },
    });
  });

  it("refuses an empty title", () => {
    const result = parseEditForm(form({ title: "", introduction: "" }), []);
    expect(result.ok).toBe(false);
  });
});

describe("isCollectionId", () => {
  it("accepts UUIDs only", () => {
    expect(isCollectionId(COLLECTION_ID)).toBe(true);
    expect(isCollectionId("c-tomasz-draft")).toBe(false);
    expect(isCollectionId(undefined)).toBe(false);
  });
});
