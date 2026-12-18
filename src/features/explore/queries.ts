// Published collections for Explore (R10). Every query runs with the caller's
// client, so RLS decides what is visible: a private collection never comes back
// unless it belongs to the caller, and these queries also ask for is_public.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FilmCardData } from "@/lib/contracts";
import type { Database, FilmImage, Json } from "@/lib/db/types";

type Client = SupabaseClient<Database>;

export type CollectionFilmView = { film: FilmCardData; note: string; position: number };

export type PublishedCollection = {
  id: string;
  title: string;
  introduction: string;
  publishedAt: string | null;
  curatorId: string;
  curatorName: string;
  filmCount: number;
  /** In the curator's order. */
  films: CollectionFilmView[];
};

const COLLECTION_SELECT =
  "id, title, introduction, published_at, user_id, profiles(display_name), collection_films(note, position, films(id, title, year, directors, countries, image))" as const;

type FilmRow = {
  id: string;
  title: string;
  year: number | null;
  directors: string[];
  countries: string[];
  image: Json | null;
};

export type CollectionRow = {
  id: string;
  title: string;
  introduction: string;
  published_at: string | null;
  user_id: string;
  profiles: { display_name: string } | { display_name: string }[] | null;
  collection_films: { note: string; position: number; films: FilmRow | FilmRow[] | null }[] | null;
};

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** A Commons image from the jsonb column, or null when it is missing or malformed. */
export function toFilmImage(value: Json | null | undefined): FilmImage | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { file, url, page } = value as Record<string, unknown>;
  if (typeof file !== "string" || typeof url !== "string" || typeof page !== "string") return null;
  return { file, url, page };
}

export function toFilmCard(row: FilmRow): FilmCardData {
  return {
    id: row.id,
    title: row.title,
    year: row.year,
    directors: [...(row.directors ?? [])],
    countries: [...(row.countries ?? [])],
    image: toFilmImage(row.image),
  };
}

/** Maps a row of COLLECTION_SELECT to what the pages show; films in position order. */
export function toPublishedCollection(row: CollectionRow): PublishedCollection {
  const films = (row.collection_films ?? [])
    .flatMap((entry) => {
      const film = one(entry.films);
      return film ? [{ film: toFilmCard(film), note: entry.note ?? "", position: entry.position }] : [];
    })
    .sort((a, b) => a.position - b.position || a.film.title.localeCompare(b.film.title));
  return {
    id: row.id,
    title: row.title,
    introduction: row.introduction ?? "",
    publishedAt: row.published_at,
    curatorId: row.user_id,
    curatorName: one(row.profiles)?.display_name ?? "A member",
    filmCount: films.length,
    films,
  };
}

/** Newest first; a collection published at the same moment falls back to its id for a stable order. */
export function sortNewestFirst<T extends { publishedAt: string | null; id: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const at = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const bt = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return bt - at || a.id.localeCompare(b.id);
  });
}

/** Every published collection, newest first (R10). */
export async function listPublishedCollections(client: Client): Promise<PublishedCollection[]> {
  const { data, error } = await client
    .from("collections")
    .select(COLLECTION_SELECT)
    .eq("is_public", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(200);
  if (error) throw new Error(`Explore could not load collections: ${error.message}`);
  return sortNewestFirst((data as unknown as CollectionRow[]).map(toPublishedCollection));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One published collection, or null when it does not exist or is not public. */
export async function getPublishedCollection(
  client: Client,
  id: string,
): Promise<PublishedCollection | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await client
    .from("collections")
    .select(COLLECTION_SELECT)
    .eq("id", id)
    .eq("is_public", true)
    .maybeSingle();
  if (error) throw new Error(`Explore could not load the collection: ${error.message}`);
  return data ? toPublishedCollection(data as unknown as CollectionRow) : null;
}
