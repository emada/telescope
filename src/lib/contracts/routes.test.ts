import { describe, expect, it } from "vitest";
import {
  addToCollectionHref,
  collectionHref,
  collectionsHref,
  discoverHref,
  discoveriesHref,
  exploreHref,
  parseAddToCollectionParams,
  recommendHref,
  toFilmCardData,
} from ".";

describe("routes", () => {
  it("builds every lane's paths", () => {
    expect(discoverHref()).toBe("/discover");
    expect(discoverHref("abc-123")).toBe("/discover/abc-123");
    expect(discoveriesHref()).toBe("/discoveries");
    expect(collectionsHref()).toBe("/collections");
    expect(collectionHref("c1")).toBe("/collections/c1");
    expect(exploreHref()).toBe("/explore");
    expect(exploreHref("c1")).toBe("/explore/c1");
    expect(recommendHref("film", "Q2298257")).toBe("/recommend/film/Q2298257");
    expect(recommendHref("collection", "c1")).toBe("/recommend/collection/c1");
  });

  it("encodes ids so they stay one path segment", () => {
    expect(collectionHref("a/b?c")).toBe("/collections/a%2Fb%3Fc");
  });

  it("round-trips the add-to-collection query", () => {
    const href = addToCollectionHref(["Q1", "Q2", "Q3"], "conv-1");
    expect(href).toBe("/collections/add?films=Q1%2CQ2%2CQ3&conversation=conv-1");
    const url = new URL(href, "http://localhost");
    expect(parseAddToCollectionParams(url.searchParams)).toEqual({
      filmIds: ["Q1", "Q2", "Q3"],
      conversationId: "conv-1",
    });
    expect(parseAddToCollectionParams({ films: ["Q1,Q1, ,Q2"], conversation: undefined })).toEqual({
      filmIds: ["Q1", "Q2"],
      conversationId: null,
    });
  });
});

describe("toFilmCardData", () => {
  it("keeps only the card fields", () => {
    const card = toFilmCardData({
      id: "Q1",
      title: "T",
      year: 2000,
      directors: ["D"],
      countries: ["C"],
      image: null,
      // extra fields of a wider row are dropped
      ...({ summary: "long" } as object),
    });
    expect(card).toEqual({ id: "Q1", title: "T", year: 2000, directors: ["D"], countries: ["C"], image: null });
  });
});
