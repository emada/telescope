// Row types for the app. Generated types live in database.types.ts
// (regenerate with: supabase gen types typescript --remote > src/lib/db/database.types.ts).
import type { Database, Tables } from "./database.types";

export type { Database, Json, Tables, TablesInsert, TablesUpdate } from "./database.types";

/** A Commons image of a film; 22 of 100 films have one. */
export type FilmImage = { file: string; url: string; page: string };

/** A catalogue film as the app uses it: the row without its embedding vector. */
export type Film = Omit<Tables<"films">, "embedding" | "image"> & {
  image: FilmImage | null;
};

/** The columns to select for a Film (everything but the embedding). */
export const FILM_COLUMNS =
  "id, title, year, directors, countries, languages, genres, text_kind, text_section, text_content, text_source_url, text_license, summary, wikipedia_url, wikidata_url, imdb_id, imdb_url, imdb_votes, imdb_rating, image, embedded_at, created_at" as const;

/** One row returned by the match_films RPC. */
export type FilmMatch = Omit<
  Database["public"]["Functions"]["match_films"]["Returns"][number],
  "image"
> & { image: FilmImage | null };

export type Profile = Tables<"profiles">;
export type Conversation = Tables<"conversations">;
export type Message = Tables<"messages">;
/** A film picked in a discovery (named FilmPick to avoid TypeScript's Pick). */
export type FilmPick = Tables<"picks">;
export type Collection = Tables<"collections">;
export type CollectionFilm = Tables<"collection_films">;
