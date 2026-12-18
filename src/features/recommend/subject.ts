// What is being recommended: a catalogue film, or a published collection
// (never a private one, R8/R11). Runs with the caller's client, so RLS applies.
import type { SupabaseClient } from "@supabase/supabase-js";
import { joinNames } from "@/components/film/format";
import { filmCountLabel } from "@/features/explore/format";
import { getPublishedCollection, toFilmCard, type PublishedCollection } from "@/features/explore/queries";
import { FILM_CARD_COLUMNS, type FilmCardData, type RecommendKind } from "@/lib/contracts";
import type { Database } from "@/lib/db/types";

type Client = SupabaseClient<Database>;

export type RecommendSubject =
  | { kind: "film"; id: string; title: string; detail: string; film: FilmCardData }
  | { kind: "collection"; id: string; title: string; detail: string; collection: PublishedCollection };

export function filmDetail(film: FilmCardData): string {
  return [film.year ? String(film.year) : "", joinNames(film.directors), film.countries.slice(0, 2).join(", ")]
    .filter(Boolean)
    .join(" · ");
}

export function collectionDetail(collection: PublishedCollection): string {
  return `Curated by ${collection.curatorName} · ${filmCountLabel(collection.filmCount)}`;
}

const FILM_ID = /^Q\d{1,12}$/;

/** The film or public collection, or null when there is none (or it is private). */
export async function loadRecommendSubject(
  client: Client,
  kind: RecommendKind,
  id: string,
): Promise<RecommendSubject | null> {
  if (kind === "film") {
    if (!FILM_ID.test(id)) return null;
    const { data, error } = await client.from("films").select(FILM_CARD_COLUMNS).eq("id", id).maybeSingle();
    if (error) throw new Error(`Could not load the film: ${error.message}`);
    if (!data) return null;
    const film = toFilmCard(data);
    return { kind, id: film.id, title: film.title, detail: filmDetail(film), film };
  }
  const collection = await getPublishedCollection(client, id);
  if (!collection) return null;
  return {
    kind,
    id: collection.id,
    title: collection.title,
    detail: collectionDetail(collection),
    collection,
  };
}

/** The member's display name, as their friends will see it. */
export async function loadDisplayName(client: Client, userId: string): Promise<string | null> {
  const { data } = await client.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  return data?.display_name ?? null;
}
