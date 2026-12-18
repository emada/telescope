// Data access for a member's own collections (R7, R8, R9). Every function
// takes a Supabase client acting as the member, so Row Level Security applies,
// and also filters by the owner's id: a collection that is not theirs is
// "not found", even when it is public.
import type { SupabaseClient } from "@supabase/supabase-js";
import { FILM_CARD_COLUMNS, toFilmCardData, type FilmCardData } from "@/lib/contracts";
import type { Database, FilmImage } from "@/lib/db/types";
import type { FilmNote } from "./schemas";

export type Db = SupabaseClient<Database>;

export type CollectionSummary = {
  id: string;
  title: string;
  introduction: string;
  isPublic: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  films: FilmCardData[];
};

export type CollectionFilmEntry = { film: FilmCardData; note: string; position: number };

export type OwnCollection = Omit<CollectionSummary, "films"> & { films: CollectionFilmEntry[] };

export type CollectionChoice = { id: string; title: string; isPublic: boolean };

export class CollectionError extends Error {
  constructor(
    public readonly code: "not_found" | "failed",
    message: string,
  ) {
    super(message);
    this.name = "CollectionError";
  }
}

const COLLECTION_COLUMNS = "id, title, introduction, is_public, published_at, created_at, updated_at";
const FILM_JOIN = `collection_films(film_id, note, position, films(${FILM_CARD_COLUMNS}))`;

type FilmRow = {
  id: string;
  title: string;
  year: number | null;
  directors: string[];
  countries: string[];
  image: unknown;
};
type JoinRow = { film_id: string; note: string; position: number; films: FilmRow | null };
type CollectionRow = {
  id: string;
  title: string;
  introduction: string;
  is_public: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  collection_films?: JoinRow[] | null;
};

function cardOf(row: FilmRow): FilmCardData {
  return toFilmCardData({ ...row, image: (row.image as FilmImage | null) ?? null });
}

function entriesOf(row: CollectionRow): CollectionFilmEntry[] {
  return (row.collection_films ?? [])
    .filter((entry): entry is JoinRow & { films: FilmRow } => entry.films !== null)
    .sort((a, b) => a.position - b.position || a.film_id.localeCompare(b.film_id))
    .map((entry) => ({ film: cardOf(entry.films), note: entry.note, position: entry.position }));
}

function baseOf(row: CollectionRow): Omit<CollectionSummary, "films"> {
  return {
    id: row.id,
    title: row.title,
    introduction: row.introduction,
    isPublic: row.is_public,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function fail(action: string, error: { message: string } | null): never {
  throw new CollectionError("failed", `${action}: ${error?.message ?? "unknown error"}`);
}

/** The member's collections, most recently changed first, with their films in order. */
export async function listOwnCollections(db: Db, userId: string): Promise<CollectionSummary[]> {
  const { data, error } = await db
    .from("collections")
    .select(`${COLLECTION_COLUMNS}, ${FILM_JOIN}`)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) fail("listOwnCollections", error);
  return (data as unknown as CollectionRow[]).map((row) => ({
    ...baseOf(row),
    films: entriesOf(row).map((entry) => entry.film),
  }));
}

/** Titles of the member's collections, for the "existing collection" choice. */
export async function listCollectionChoices(db: Db, userId: string): Promise<CollectionChoice[]> {
  const { data, error } = await db
    .from("collections")
    .select("id, title, is_public")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) fail("listCollectionChoices", error);
  return data.map((row) => ({ id: row.id, title: row.title, isPublic: row.is_public }));
}

/** One collection of the member with its films and notes, or null when it is not theirs. */
export async function getOwnCollection(
  db: Db,
  userId: string,
  collectionId: string,
): Promise<OwnCollection | null> {
  const { data, error } = await db
    .from("collections")
    .select(`${COLLECTION_COLUMNS}, user_id, ${FILM_JOIN}`)
    .eq("id", collectionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    // An id that is not a UUID is simply not found.
    if (error.code === "22P02") return null;
    fail("getOwnCollection", error);
  }
  if (!data) return null;
  const row = data as unknown as CollectionRow;
  return { ...baseOf(row), films: entriesOf(row) };
}

/** Whether a collection exists and is public (for sending non-owners to Explore). */
export async function isPublicCollection(db: Db, collectionId: string): Promise<boolean> {
  const { data, error } = await db
    .from("collections")
    .select("id")
    .eq("id", collectionId)
    .eq("is_public", true)
    .maybeSingle();
  if (error) return false;
  return data !== null;
}

/** Catalogue films by id, in the order asked; unknown ids are dropped (R4). */
export async function getFilmCards(db: Db, filmIds: readonly string[]): Promise<FilmCardData[]> {
  if (filmIds.length === 0) return [];
  const { data, error } = await db.from("films").select(FILM_CARD_COLUMNS).in("id", [...filmIds]);
  if (error) fail("getFilmCards", error);
  const byId = new Map((data as FilmRow[]).map((row) => [row.id, cardOf(row)]));
  return filmIds.flatMap((id) => byId.get(id) ?? []);
}

/**
 * The AI explanations of the given films in one of the member's conversations,
 * used to prefill curator notes (R7). The latest explanation of a film wins.
 * Another member's conversation yields nothing (RLS).
 */
export async function getPickExplanations(
  db: Db,
  conversationId: string | null,
  filmIds: readonly string[],
): Promise<Record<string, string>> {
  if (!conversationId || filmIds.length === 0) return {};
  const { data, error } = await db
    .from("picks")
    .select("film_id, explanation, created_at, position")
    .eq("conversation_id", conversationId)
    .in("film_id", [...filmIds])
    .order("created_at", { ascending: true })
    .order("position", { ascending: true });
  if (error) return {};
  const explanations: Record<string, string> = {};
  for (const row of data) {
    if (row.explanation.trim()) explanations[row.film_id] = row.explanation;
  }
  return explanations;
}

async function assertOwned(db: Db, userId: string, collectionId: string): Promise<void> {
  const { data, error } = await db
    .from("collections")
    .select("id")
    .eq("id", collectionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error && error.code !== "22P02") fail("assertOwned", error);
  if (!data) throw new CollectionError("not_found", "Collection not found.");
}

/** Keeps only catalogue films, in order, and returns their notes. */
async function catalogueNotes(db: Db, films: readonly FilmNote[]): Promise<FilmNote[]> {
  const known = new Set((await getFilmCards(db, films.map((f) => f.filmId))).map((f) => f.id));
  return films.filter((f) => known.has(f.filmId));
}

/** Creates a private collection holding the given films and notes (R7, R9). Returns its id. */
export async function createCollectionWithFilms(
  db: Db,
  userId: string,
  input: { title: string; introduction: string; films: readonly FilmNote[] },
): Promise<{ id: string; added: number }> {
  const films = await catalogueNotes(db, input.films);
  const { data, error } = await db
    .from("collections")
    .insert({ user_id: userId, title: input.title, introduction: input.introduction, is_public: false })
    .select("id")
    .single();
  if (error || !data) fail("createCollection", error);

  if (films.length > 0) {
    const { error: filmsError } = await db.from("collection_films").insert(
      films.map((f, index) => ({
        collection_id: data.id,
        film_id: f.filmId,
        note: f.note,
        position: index,
      })),
    );
    if (filmsError) {
      // No half-made collection is left behind.
      await db.from("collections").delete().eq("id", data.id).eq("user_id", userId);
      fail("createCollection films", filmsError);
    }
  }
  return { id: data.id, added: films.length };
}

/** Adds films to one of the member's collections; films already there are skipped. */
export async function addFilmsToCollection(
  db: Db,
  userId: string,
  collectionId: string,
  input: readonly FilmNote[],
): Promise<{ added: number; skipped: number }> {
  await assertOwned(db, userId, collectionId);
  const films = await catalogueNotes(db, input);

  const { data: existing, error } = await db
    .from("collection_films")
    .select("film_id, position")
    .eq("collection_id", collectionId);
  if (error) fail("addFilms existing", error);
  const present = new Set(existing.map((row) => row.film_id));
  let next = existing.reduce((max, row) => Math.max(max, row.position + 1), 0);

  const fresh = films.filter((f) => !present.has(f.filmId));
  if (fresh.length > 0) {
    const { error: insertError } = await db.from("collection_films").insert(
      fresh.map((f) => ({ collection_id: collectionId, film_id: f.filmId, note: f.note, position: next++ })),
    );
    if (insertError) fail("addFilms insert", insertError);
    await touch(db, userId, collectionId);
  }
  return { added: fresh.length, skipped: films.length - fresh.length };
}

/** Bumps updated_at (the trigger sets it on any update) so the list shows recent work first. */
async function touch(db: Db, userId: string, collectionId: string): Promise<void> {
  const { data } = await db
    .from("collections")
    .select("title")
    .eq("id", collectionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (data) {
    await db.from("collections").update({ title: data.title }).eq("id", collectionId).eq("user_id", userId);
  }
}

/** Saves the title, introduction and notes of one of the member's collections (R7). */
export async function updateCollection(
  db: Db,
  userId: string,
  collectionId: string,
  input: { title: string; introduction: string; notes: readonly FilmNote[] },
): Promise<void> {
  const { data, error } = await db
    .from("collections")
    .update({ title: input.title, introduction: input.introduction })
    .eq("id", collectionId)
    .eq("user_id", userId)
    .select("id");
  if (error && error.code !== "22P02") fail("updateCollection", error);
  if (!data || data.length === 0) throw new CollectionError("not_found", "Collection not found.");

  for (const { filmId, note } of input.notes) {
    const { error: noteError } = await db
      .from("collection_films")
      .update({ note })
      .eq("collection_id", collectionId)
      .eq("film_id", filmId);
    if (noteError) fail("updateCollection note", noteError);
  }
}

/** Publishes or unpublishes one of the member's collections (R9). */
export async function setCollectionPublished(
  db: Db,
  userId: string,
  collectionId: string,
  isPublic: boolean,
): Promise<{ isPublic: boolean; publishedAt: string | null }> {
  const { data, error } = await db
    .from("collections")
    .update({ is_public: isPublic })
    .eq("id", collectionId)
    .eq("user_id", userId)
    .select("is_public, published_at");
  if (error && error.code !== "22P02") fail("setCollectionPublished", error);
  const row = data?.[0];
  if (!row) throw new CollectionError("not_found", "Collection not found.");
  return { isPublic: row.is_public, publishedAt: row.published_at };
}

/** Removes one film from one of the member's collections. */
export async function removeFilmFromCollection(
  db: Db,
  userId: string,
  collectionId: string,
  filmId: string,
): Promise<void> {
  await assertOwned(db, userId, collectionId);
  const { error } = await db
    .from("collection_films")
    .delete()
    .eq("collection_id", collectionId)
    .eq("film_id", filmId);
  if (error) fail("removeFilm", error);
  await touch(db, userId, collectionId);
}

/** Deletes one of the member's collections and its films. */
export async function deleteCollection(db: Db, userId: string, collectionId: string): Promise<void> {
  const { data, error } = await db
    .from("collections")
    .delete()
    .eq("id", collectionId)
    .eq("user_id", userId)
    .select("id");
  if (error && error.code !== "22P02") fail("deleteCollection", error);
  if (!data || data.length === 0) throw new CollectionError("not_found", "Collection not found.");
}
