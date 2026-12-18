// Live: the collections repository as real members, with Row Level Security
// (R7 create from 3 films with notes, edit a note; R8 owner only; R9 publish).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanupTestUsers, createTestUser, type TestUser } from "@/lib/testing";
import {
  CollectionError,
  addFilmsToCollection,
  createCollectionWithFilms,
  deleteCollection,
  getFilmCards,
  getOwnCollection,
  getPickExplanations,
  isPublicCollection,
  listCollectionChoices,
  listOwnCollections,
  removeFilmFromCollection,
  setCollectionPublished,
  updateCollection,
} from "./repository";

let owner: TestUser;
let other: TestUser;
let filmIds: string[];

beforeAll(async () => {
  [owner, other] = await Promise.all([
    createTestUser({ displayName: "Collections Owner", emailPrefix: "col-owner" }),
    createTestUser({ displayName: "Collections Other", emailPrefix: "col-other" }),
  ]);
  const { data, error } = await owner.client.from("films").select("id").order("id").limit(4);
  if (error || !data || data.length < 4) throw new Error(`need 4 catalogue films: ${error?.message}`);
  filmIds = data.map((row) => row.id);
});

afterAll(cleanupTestUsers);

async function rejectsNotFound(promise: Promise<unknown>) {
  await expect(promise).rejects.toSatisfy(
    (error: unknown) => error instanceof CollectionError && error.code === "not_found",
  );
}

describe("collections (live)", () => {
  it("creates a private collection from 3 selected films with their notes, and an edited note persists", async () => {
    const [a, b, c] = filmIds;
    const { id, added } = await createCollectionWithFilms(owner.client, owner.id, {
      title: "Leaving everything behind",
      introduction: "Quiet departures.",
      films: [
        { filmId: a, note: "Note A" },
        { filmId: b, note: "Note B" },
        { filmId: c, note: "Note C" },
        { filmId: "Q999999999999", note: "not in the catalogue" },
      ],
    });
    expect(added).toBe(3);

    const created = await getOwnCollection(owner.client, owner.id, id);
    expect(created?.isPublic).toBe(false);
    expect(created?.publishedAt).toBeNull();
    expect(created?.films.map((e) => [e.film.id, e.note])).toEqual([
      [a, "Note A"],
      [b, "Note B"],
      [c, "Note C"],
    ]);
    expect(created?.films[0].film.title).toBeTruthy();

    await updateCollection(owner.client, owner.id, id, {
      title: "Leaving it all",
      introduction: "Edited.",
      notes: [{ filmId: b, note: "My own words" }],
    });
    const edited = await getOwnCollection(owner.client, owner.id, id);
    expect(edited?.title).toBe("Leaving it all");
    expect(edited?.films.find((e) => e.film.id === b)?.note).toBe("My own words");
    expect(edited?.films.find((e) => e.film.id === a)?.note).toBe("Note A");

    const list = await listOwnCollections(owner.client, owner.id);
    expect(list.map((x) => x.id)).toContain(id);
    expect((await listCollectionChoices(owner.client, owner.id)).map((x) => x.id)).toContain(id);
  });

  it("adds films to an existing collection, skipping ones already there, and removes one", async () => {
    const [a, b, , d] = filmIds;
    const { id } = await createCollectionWithFilms(owner.client, owner.id, {
      title: "Add later",
      introduction: "",
      films: [{ filmId: a, note: "" }],
    });
    expect(await addFilmsToCollection(owner.client, owner.id, id, [
      { filmId: a, note: "dup" },
      { filmId: b, note: "B" },
      { filmId: d, note: "D" },
    ])).toEqual({ added: 2, skipped: 1 });

    let collection = await getOwnCollection(owner.client, owner.id, id);
    expect(collection?.films.map((e) => e.film.id)).toEqual([a, b, d]);

    await removeFilmFromCollection(owner.client, owner.id, id, b);
    collection = await getOwnCollection(owner.client, owner.id, id);
    expect(collection?.films.map((e) => e.film.id)).toEqual([a, d]);
  });

  it("keeps a private collection invisible and unchangeable for another member (R8)", async () => {
    const { id } = await createCollectionWithFilms(owner.client, owner.id, {
      title: "Private draft",
      introduction: "",
      films: [{ filmId: filmIds[0], note: "secret" }],
    });

    expect(await getOwnCollection(other.client, other.id, id)).toBeNull();
    expect(await isPublicCollection(other.client, id)).toBe(false);
    const { data: direct } = await other.client.from("collections").select("id").eq("id", id);
    expect(direct).toEqual([]);
    const { data: notes } = await other.client.from("collection_films").select("note").eq("collection_id", id);
    expect(notes).toEqual([]);

    await rejectsNotFound(updateCollection(other.client, other.id, id, { title: "Hijacked", introduction: "", notes: [] }));
    await rejectsNotFound(setCollectionPublished(other.client, other.id, id, true));
    await rejectsNotFound(addFilmsToCollection(other.client, other.id, id, [{ filmId: filmIds[1], note: "x" }]));
    await rejectsNotFound(removeFilmFromCollection(other.client, other.id, id, filmIds[0]));
    await rejectsNotFound(deleteCollection(other.client, other.id, id));

    // Around the repository, RLS refuses too: even with the owner's id, nothing changes.
    await other.client.from("collections").update({ title: "Hijacked", is_public: true }).eq("id", id);
    await other.client.from("collection_films").update({ note: "hijacked" }).eq("collection_id", id);
    await other.client.from("collections").delete().eq("id", id);
    const { error: insertError } = await other.client
      .from("collection_films")
      .insert({ collection_id: id, film_id: filmIds[2], note: "x", position: 9 });
    expect(insertError).not.toBeNull();

    const unchanged = await getOwnCollection(owner.client, owner.id, id);
    expect(unchanged?.title).toBe("Private draft");
    expect(unchanged?.isPublic).toBe(false);
    expect(unchanged?.films.map((e) => [e.film.id, e.note])).toEqual([[filmIds[0], "secret"]]);
  });

  it("publishing makes it readable by members; unpublishing hides it again (R9)", async () => {
    const { id } = await createCollectionWithFilms(owner.client, owner.id, {
      title: "To publish",
      introduction: "",
      films: [{ filmId: filmIds[0], note: "public note" }],
    });

    const published = await setCollectionPublished(owner.client, owner.id, id, true);
    expect(published.isPublic).toBe(true);
    expect(published.publishedAt).toBeTruthy();
    expect(await isPublicCollection(other.client, id)).toBe(true);
    const { data: seen } = await other.client.from("collection_films").select("note").eq("collection_id", id);
    expect(seen).toEqual([{ note: "public note" }]);
    // Still not editable by the other member, even though it is visible.
    expect(await getOwnCollection(other.client, other.id, id)).toBeNull();
    await rejectsNotFound(setCollectionPublished(other.client, other.id, id, false));

    const unpublished = await setCollectionPublished(owner.client, owner.id, id, false);
    expect(unpublished).toEqual({ isPublic: false, publishedAt: null });
    expect(await isPublicCollection(other.client, id)).toBe(false);
  });

  it("prefills notes from the member's own discovery only", async () => {
    const { data: conversation, error } = await owner.client
      .from("conversations")
      .insert({ title: "Leaving" })
      .select("id")
      .single();
    if (error || !conversation) throw new Error(error?.message);
    const { error: picksError } = await owner.client.from("picks").insert([
      { conversation_id: conversation.id, film_id: filmIds[0], explanation: "It fits because A.", position: 0 },
      { conversation_id: conversation.id, film_id: filmIds[1], explanation: "It fits because B.", position: 1 },
    ]);
    if (picksError) throw new Error(picksError.message);

    expect(await getPickExplanations(owner.client, conversation.id, [filmIds[0], filmIds[1], filmIds[2]])).toEqual({
      [filmIds[0]]: "It fits because A.",
      [filmIds[1]]: "It fits because B.",
    });
    expect(await getPickExplanations(other.client, conversation.id, [filmIds[0]])).toEqual({});
  });

  it("loads catalogue films in the order asked and drops unknown ids", async () => {
    const cards = await getFilmCards(owner.client, [filmIds[2], "Q999999999999", filmIds[0]]);
    expect(cards.map((c) => c.id)).toEqual([filmIds[2], filmIds[0]]);
  });

  it("deletes the owner's collection", async () => {
    const { id } = await createCollectionWithFilms(owner.client, owner.id, {
      title: "To delete",
      introduction: "",
      films: [{ filmId: filmIds[0], note: "" }],
    });
    await deleteCollection(owner.client, owner.id, id);
    expect(await getOwnCollection(owner.client, owner.id, id)).toBeNull();
    await rejectsNotFound(deleteCollection(owner.client, owner.id, id));
  });
});
