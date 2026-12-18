"use server";
// Server actions for a member's collections (R7, R8, R9). Each one checks the
// session, validates the form, and acts through the member's own Supabase
// client, so RLS and the owner filter in the repository both apply.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/features/auth/session";
import { collectionHref, collectionsHref, exploreHref } from "@/lib/contracts";
import { createClient } from "@/lib/db/server";
import {
  addFilmsToCollection,
  CollectionError,
  createCollectionWithFilms,
  deleteCollection,
  getOwnCollection,
  removeFilmFromCollection,
  setCollectionPublished,
  updateCollection,
} from "./repository";
import { isCollectionId, isFilmId, parseAddForm, parseEditForm, type FieldErrors } from "./schemas";

export type CollectionFormState = {
  /** A message for the whole form (role="alert"). */
  error?: string;
  /** A confirmation (role="status"), e.g. "Changes saved." */
  message?: string;
  fieldErrors?: FieldErrors;
  /** What was typed, put back in the form after a failed submit. */
  values?: { title?: string; introduction?: string; notes?: Record<string, string> };
};

export type EditorIntent = "save" | "publish" | "unpublish" | `remove:${string}`;

const SIGNED_OUT = "Your session has ended. Sign in again to continue.";
const NOT_FOUND = "This collection doesn't exist, or it isn't yours.";
const FAILED = "Something went wrong, and nothing was changed. Try again.";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function typedValues(formData: FormData): NonNullable<CollectionFormState["values"]> {
  const notes: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("note-") && typeof value === "string") notes[key.slice(5)] = value;
  }
  return { title: text(formData, "title"), introduction: text(formData, "introduction"), notes };
}

function errorState(error: unknown, values?: CollectionFormState["values"]): CollectionFormState {
  if (error instanceof CollectionError && error.code === "not_found") return { error: NOT_FOUND, values };
  console.error("[collections]", error);
  return { error: FAILED, values };
}

function revalidateCollection(collectionId: string) {
  revalidatePath(collectionsHref());
  revalidatePath(collectionHref(collectionId));
  revalidatePath(exploreHref());
  revalidatePath(exploreHref(collectionId));
}

/** Adds the selected films, with their notes, to a new or an existing collection (R7). */
export async function addToCollection(
  _previous: CollectionFormState,
  formData: FormData,
): Promise<CollectionFormState> {
  const values = typedValues(formData);
  const user = await getSessionUser();
  if (!user) return { error: SIGNED_OUT, values };

  const parsed = parseAddForm(formData);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values };
  const input = parsed.value;

  const db = await createClient();
  let collectionId: string;
  let added: number;
  let skipped = 0;
  try {
    if (input.mode === "new") {
      const created = await createCollectionWithFilms(db, user.id, {
        title: input.title,
        introduction: input.introduction,
        films: input.notes,
      });
      collectionId = created.id;
      added = created.added;
    } else {
      const result = await addFilmsToCollection(db, user.id, input.collectionId, input.notes);
      collectionId = input.collectionId;
      added = result.added;
      skipped = result.skipped;
    }
  } catch (error) {
    if (error instanceof CollectionError && error.code === "not_found") {
      return { fieldErrors: { collection: "Choose one of your collections." }, values };
    }
    return errorState(error, values);
  }

  revalidateCollection(collectionId);
  const params = new URLSearchParams({ added: String(added) });
  if (skipped > 0) params.set("skipped", String(skipped));
  redirect(`${collectionHref(collectionId)}?${params.toString()}`);
}

function parseIntent(value: string): EditorIntent {
  if (value === "publish" || value === "unpublish") return value;
  if (value.startsWith("remove:") && isFilmId(value.slice(7))) return value as EditorIntent;
  return "save";
}

/**
 * The collection editor: saves title, introduction and notes, then publishes,
 * unpublishes or removes a film when the button pressed says so (R7, R9).
 */
export async function saveCollection(
  _previous: CollectionFormState,
  formData: FormData,
): Promise<CollectionFormState> {
  const values = typedValues(formData);
  const user = await getSessionUser();
  if (!user) return { error: SIGNED_OUT, values };

  const collectionId = text(formData, "collectionId");
  if (!isCollectionId(collectionId)) return { error: NOT_FOUND, values };
  const intent = parseIntent(text(formData, "intent"));

  const db = await createClient();
  try {
    const collection = await getOwnCollection(db, user.id, collectionId);
    if (!collection) return { error: NOT_FOUND, values };

    const parsed = parseEditForm(
      formData,
      collection.films.map((entry) => entry.film.id),
    );
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values };
    await updateCollection(db, user.id, collectionId, parsed.value);

    let message = "Changes saved.";
    if (intent === "publish") {
      await setCollectionPublished(db, user.id, collectionId, true);
      message = "Published. Members can now find it in Explore.";
    } else if (intent === "unpublish") {
      await setCollectionPublished(db, user.id, collectionId, false);
      message = "Unpublished. It's private again and gone from Explore.";
    } else if (intent.startsWith("remove:")) {
      const filmId = intent.slice(7);
      const entry = collection.films.find((e) => e.film.id === filmId);
      await removeFilmFromCollection(db, user.id, collectionId, filmId);
      message = entry ? `Removed ${entry.film.title}.` : "Changes saved.";
    }
    revalidateCollection(collectionId);
    return { message };
  } catch (error) {
    return errorState(error, values);
  }
}

/** Deletes one of the member's collections, then goes back to the list. */
export async function removeCollection(
  _previous: CollectionFormState,
  formData: FormData,
): Promise<CollectionFormState> {
  const user = await getSessionUser();
  if (!user) return { error: SIGNED_OUT };
  const collectionId = text(formData, "collectionId");
  if (!isCollectionId(collectionId)) return { error: NOT_FOUND };

  const db = await createClient();
  try {
    await deleteCollection(db, user.id, collectionId);
  } catch (error) {
    return errorState(error);
  }
  revalidateCollection(collectionId);
  redirect(collectionsHref());
}

