// Form input for collections (R7, R9): title, introduction and per-film notes.
// Pure: parses FormData into checked values, so actions and tests share it.
import { z } from "zod";

export const TITLE_MAX = 120; // collections.title allows up to 200
export const INTRODUCTION_MAX = 2000;
export const NOTE_MAX = 2000;
export const MAX_FILMS_PER_ADD = 20;

/** Film ids are Wikidata ids, e.g. Q200437. */
export const FILM_ID_PATTERN = /^Q\d{1,12}$/;
/** Collection ids are UUIDs. */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCollectionId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function isFilmId(value: unknown): value is string {
  return typeof value === "string" && FILM_ID_PATTERN.test(value);
}

export const titleSchema = z
  .string({ error: "A collection needs a title." })
  .trim()
  .min(1, { error: "A collection needs a title." })
  .max(TITLE_MAX, { error: `Keep the title under ${TITLE_MAX} characters.` });

export const introductionSchema = z
  .string()
  .trim()
  .max(INTRODUCTION_MAX, { error: `Keep the introduction under ${INTRODUCTION_MAX} characters.` });

export const noteSchema = z
  .string()
  .trim()
  .max(NOTE_MAX, { error: `Keep each note under ${NOTE_MAX} characters.` });

export type FieldErrors = Partial<Record<"title" | "introduction" | "collection" | "films", string>> & {
  /** Errors per film note, by film id. */
  notes?: Record<string, string>;
};

export type FilmNote = { filmId: string; note: string };

/** The name of a note field for one film. */
export function noteFieldName(filmId: string): string {
  return `note-${filmId}`;
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** Reads the notes of the given films from the form; returns errors per film when too long. */
export function parseNotes(
  formData: FormData,
  filmIds: readonly string[],
): { notes: FilmNote[]; errors?: Record<string, string> } {
  const notes: FilmNote[] = [];
  const errors: Record<string, string> = {};
  for (const filmId of filmIds) {
    const parsed = noteSchema.safeParse(text(formData, noteFieldName(filmId)));
    if (parsed.success) notes.push({ filmId, note: parsed.data });
    else errors[filmId] = parsed.error.issues[0]?.message ?? "This note is not valid.";
  }
  return Object.keys(errors).length > 0 ? { notes, errors } : { notes };
}

/** The film ids listed in the form's "films" field (comma separated), deduplicated and checked. */
export function parseFilmIds(formData: FormData): string[] {
  return [
    ...new Set(
      text(formData, "films")
        .split(",")
        .map((id) => id.trim())
        .filter(isFilmId),
    ),
  ].slice(0, MAX_FILMS_PER_ADD);
}

export type AddInput =
  | { mode: "new"; title: string; introduction: string; filmIds: string[]; notes: FilmNote[] }
  | { mode: "existing"; collectionId: string; filmIds: string[]; notes: FilmNote[] };

/** Parses the "add selected films to a collection" form. */
export function parseAddForm(
  formData: FormData,
): { ok: true; value: AddInput } | { ok: false; fieldErrors: FieldErrors } {
  const filmIds = parseFilmIds(formData);
  const fieldErrors: FieldErrors = {};
  if (filmIds.length === 0) fieldErrors.films = "Select at least one film first.";

  const { notes, errors: noteErrors } = parseNotes(formData, filmIds);
  if (noteErrors) fieldErrors.notes = noteErrors;

  const mode = text(formData, "mode") === "existing" ? "existing" : "new";
  if (mode === "existing") {
    const collectionId = text(formData, "collection");
    if (!isCollectionId(collectionId)) fieldErrors.collection = "Choose a collection.";
    if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
    return { ok: true, value: { mode, collectionId, filmIds, notes } };
  }

  const title = titleSchema.safeParse(text(formData, "title"));
  if (!title.success) fieldErrors.title = title.error.issues[0]?.message;
  const introduction = introductionSchema.safeParse(text(formData, "introduction"));
  if (!introduction.success) fieldErrors.introduction = introduction.error.issues[0]?.message;
  if (!title.success || !introduction.success || Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }
  return {
    ok: true,
    value: { mode, title: title.data, introduction: introduction.data, filmIds, notes },
  };
}

export type EditInput = { title: string; introduction: string; notes: FilmNote[] };

/** Parses the collection editor: title, introduction and the notes of the collection's films. */
export function parseEditForm(
  formData: FormData,
  filmIds: readonly string[],
): { ok: true; value: EditInput } | { ok: false; fieldErrors: FieldErrors } {
  const fieldErrors: FieldErrors = {};
  const title = titleSchema.safeParse(text(formData, "title"));
  if (!title.success) fieldErrors.title = title.error.issues[0]?.message;
  const introduction = introductionSchema.safeParse(text(formData, "introduction"));
  if (!introduction.success) fieldErrors.introduction = introduction.error.issues[0]?.message;
  // Only notes present in the form are changed.
  const present = filmIds.filter((id) => formData.has(noteFieldName(id)));
  const { notes, errors } = parseNotes(formData, present);
  if (errors) fieldErrors.notes = errors;
  if (!title.success || !introduction.success || errors) return { ok: false, fieldErrors };
  return { ok: true, value: { title: title.data, introduction: introduction.data, notes } };
}
