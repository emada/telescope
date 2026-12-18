// Explore, live against the Supabase project (R10, R9, R8): the 3 seeded
// collections are listed with their curators, a newly published collection
// comes first, and a private one is never listed or opened by another member.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import seed from "../../../data/seed/collections.json";
import { cleanupTestUsers, createTestUser, type TestUser } from "@/lib/testing";
import { getPublishedCollection, listPublishedCollections } from "./queries";

const FILM_IDS = ["Q2298257", "Q381528", "Q1811058"];

let curator: TestUser;
let viewer: TestUser;
let publishedId: string;
let privateId: string;

async function createCollection(owner: TestUser, title: string, isPublic: boolean): Promise<string> {
  const { data, error } = await owner.client
    .from("collections")
    .insert({ title, introduction: `Introduction of ${title}`, is_public: false })
    .select("id")
    .single();
  if (error) throw error;
  const rows = FILM_IDS.map((film_id, position) => ({
    collection_id: data.id,
    film_id,
    note: `Note ${position + 1}`,
    position,
  }));
  const { error: filmsError } = await owner.client.from("collection_films").insert(rows);
  if (filmsError) throw filmsError;
  if (isPublic) {
    const { error: publishError } = await owner.client.from("collections").update({ is_public: true }).eq("id", data.id);
    if (publishError) throw publishError;
  }
  return data.id;
}

beforeAll(async () => {
  curator = await createTestUser({ displayName: "Explore Curator", emailPrefix: "explore" });
  viewer = await createTestUser({ displayName: "Explore Viewer", emailPrefix: "explore" });
  privateId = await createCollection(curator, `Private ${Date.now()}`, false);
  publishedId = await createCollection(curator, `Published ${Date.now()}`, true);
});

afterAll(cleanupTestUsers);

describe("Explore (live)", () => {
  it("lists the 3 seeded collections with their curators, introductions, films and counts", async () => {
    const list = await listPublishedCollections(viewer.client);
    const curators = new Map(seed.curators.map((c) => [c.key, c.display_name]));
    for (const seeded of seed.collections) {
      const found = list.find((c) => c.title === seeded.title);
      expect(found, seeded.title).toBeDefined();
      expect(found!.curatorName).toBe(curators.get(seeded.curator));
      expect(found!.introduction).toBe(seeded.introduction);
      expect(found!.filmCount).toBe(seeded.films.length);
      expect(found!.films.map((f) => f.film.id)).toEqual(seeded.films.map((f) => f.id));
      expect(found!.films[0].note).toBe(seeded.films[0].note);
    }
  });

  it("puts a newly published collection first, newest first throughout", async () => {
    const list = await listPublishedCollections(viewer.client);
    const times = list.map((c) => Date.parse(c.publishedAt ?? "0"));
    expect([...times].sort((a, b) => b - a)).toEqual(times);

    const index = list.findIndex((c) => c.id === publishedId);
    expect(index).toBeGreaterThanOrEqual(0);
    // Other lanes may publish at the same moment; nothing published before ours may precede it.
    const ours = Date.parse(list[index].publishedAt!);
    for (const before of list.slice(0, index)) {
      expect(Date.parse(before.publishedAt!)).toBeGreaterThanOrEqual(ours);
    }
    for (const seeded of seed.collections) {
      expect(index).toBeLessThan(list.findIndex((c) => c.title === seeded.title));
    }
    const mine = list[index];
    expect(mine.curatorName).toBe("Explore Curator");
    expect(mine.filmCount).toBe(3);
    expect(mine.films.map((f) => f.note)).toEqual(["Note 1", "Note 2", "Note 3"]);
  });

  it("opens a published collection for another member", async () => {
    const collection = await getPublishedCollection(viewer.client, publishedId);
    expect(collection?.id).toBe(publishedId);
    expect(collection?.films).toHaveLength(3);
  });

  it("never lists or opens a private collection, even for its owner in Explore", async () => {
    const forViewer = await listPublishedCollections(viewer.client);
    expect(forViewer.some((c) => c.id === privateId)).toBe(false);
    expect(await getPublishedCollection(viewer.client, privateId)).toBeNull();
    expect(await getPublishedCollection(curator.client, privateId)).toBeNull();
    expect(await getPublishedCollection(viewer.client, "not-a-uuid")).toBeNull();
  });

  it("drops a collection from Explore when it is unpublished", async () => {
    const { error } = await curator.client.from("collections").update({ is_public: false }).eq("id", publishedId);
    expect(error).toBeNull();
    const list = await listPublishedCollections(viewer.client);
    expect(list.some((c) => c.id === publishedId)).toBe(false);
    expect(await getPublishedCollection(viewer.client, publishedId)).toBeNull();
  });
});
