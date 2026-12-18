// The film fields every card needs. Shared by the discovery stream, the film
// card and every lane that shows films, so a card never needs the whole row.
import { z } from "zod";
import type { Film } from "@/lib/db/types";

export const FilmImageSchema = z.object({
  file: z.string().min(1),
  url: z.url(),
  page: z.url(),
});

export const FilmCardDataSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  year: z.number().int().nullable(),
  directors: z.array(z.string()),
  countries: z.array(z.string()),
  image: FilmImageSchema.nullable(),
});

/** What a FilmCard shows: title, year, directors, countries and the optional Commons image. */
export type FilmCardData = z.infer<typeof FilmCardDataSchema>;

/** The columns to select from `films` for a FilmCard. */
export const FILM_CARD_COLUMNS = "id, title, year, directors, countries, image" as const;

/** Narrows a catalogue row (or anything wider) to the card fields. */
export function toFilmCardData(
  film: Pick<Film, "id" | "title" | "year" | "directors" | "countries" | "image">,
): FilmCardData {
  return {
    id: film.id,
    title: film.title,
    year: film.year,
    directors: [...film.directors],
    countries: [...film.countries],
    image: film.image ? { ...film.image } : null,
  };
}
