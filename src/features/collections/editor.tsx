"use client";
// The owner's collection editor: title, introduction, a note per film, remove
// a film, publish or unpublish, delete (R7, R9). Publishing and removing save
// the form first, so nothing typed is lost.
import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { FilmCard } from "@/components/film";
import { collectionsHref, discoveriesHref, exploreHref, recommendHref } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { removeCollection, saveCollection, type CollectionFormState } from "./actions";
import type { OwnCollection } from "./repository";
import { INTRODUCTION_MAX, NOTE_MAX, TITLE_MAX, noteFieldName } from "./schemas";
import {
  FormAlert,
  FormStatus,
  StatusChip,
  TextAreaField,
  TextField,
  dangerButtonClass,
  ghostButtonClass,
  panelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "./ui";

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );
}

export function CollectionEditor({ collection, notice }: { collection: OwnCollection; notice?: string }) {
  const [state, action, pending] = useActionState<CollectionFormState, FormData>(saveCollection, {
    message: notice,
  });
  const errors = state.fieldErrors;
  // Unique ids: Next keeps recently visited pages mounted (hidden), so fixed ids would collide.
  const uid = useId();
  const formId = `${uid}form`;
  const values = state.values;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form id={formId} action={action} noValidate className="flex min-w-0 flex-col gap-6">
        {/* The form's default button, so Enter in a field saves. Without it the
            first submit button in the form is a film's Remove (Save sits in the
            aside, after the form), and Enter would remove that film. Visually
            hidden rather than display:none so every browser still uses it for
            implicit submission; kept out of the tab order and the a11y tree,
            since the visible Save button does the same thing. */}
        <button
          type="submit"
          name="intent"
          value="save"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          disabled={pending}
        >
          Save changes
        </button>
        <input type="hidden" name="collectionId" value={collection.id} />
        <div className={cn(panelClass, "flex flex-col gap-4")}>
          <TextField
            id={`${uid}title`}
            name="title"
            label="Title"
            required
            maxLength={TITLE_MAX}
            defaultValue={values?.title ?? collection.title}
            error={errors?.title}
          />
          <TextAreaField
            id={`${uid}introduction`}
            name="introduction"
            label="Introduction"
            rows={3}
            maxLength={INTRODUCTION_MAX}
            placeholder="What ties these films together?"
            defaultValue={values?.introduction ?? collection.introduction}
            error={errors?.introduction}
          />
        </div>

        <section aria-labelledby={`${uid}films`} className="flex min-w-0 flex-col gap-4">
          <h2 id={`${uid}films`} className="text-xs tracking-[0.12em] text-[#9b99ad] uppercase">
            Films and notes
          </h2>
          {collection.films.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-[#3a3a4a] px-4 py-8 text-center text-[#9b99ad]">
              No films left. Add some from a{" "}
              <Link href={discoveriesHref()} className="text-[#ecebf2] underline underline-offset-4">
                discovery
              </Link>
              .
            </p>
          ) : (
            collection.films.map(({ film, note }) => {
              const name = noteFieldName(film.id);
              const id = `${uid}${name}`;
              return (
                <FilmCard
                  key={film.id}
                  film={film}
                  explanation={
                    <TextAreaField
                      id={id}
                      name={name}
                      label="Note"
                      rows={3}
                      maxLength={NOTE_MAX}
                      defaultValue={values?.notes?.[film.id] ?? note}
                      error={errors?.notes?.[film.id]}
                    />
                  }
                  actions={
                    <button
                      type="submit"
                      name="intent"
                      value={`remove:${film.id}`}
                      className={ghostButtonClass}
                      disabled={pending}
                      aria-label={`Remove ${film.title}`}
                    >
                      Remove
                    </button>
                  }
                />
              );
            })
          )}
        </section>
      </form>

      <aside className={cn(panelClass, "flex min-w-0 flex-col gap-4 lg:sticky lg:top-20")} aria-label="Collection status">
        <div className="flex flex-col gap-2">
          <div>
            <StatusChip isPublic={collection.isPublic} />
          </div>
          <p className="text-sm text-[#9b99ad]">
            {collection.isPublic
              ? `Published${collection.publishedAt ? ` ${formatDate(collection.publishedAt)}` : ""}. Members see it in Explore.`
              : "Only you can see this collection."}
          </p>
        </div>

        <FormAlert message={state.error} />
        <FormStatus message={pending ? undefined : state.message} />

        <button
          type="submit"
          form={formId}
          name="intent"
          value="save"
          className={cn(primaryButtonClass, "w-full")}
          disabled={pending}
        >
          {pending ? "Saving…" : "Save changes"}
        </button>
        <button
          type="submit"
          form={formId}
          name="intent"
          value={collection.isPublic ? "unpublish" : "publish"}
          className={cn(secondaryButtonClass, "w-full")}
          disabled={pending}
        >
          {collection.isPublic ? "Unpublish" : "Publish to Explore"}
        </button>

        {collection.isPublic ? (
          <div className="flex flex-wrap gap-2">
            <Link href={exploreHref(collection.id)} className={ghostButtonClass}>
              View in Explore
            </Link>
            <Link href={recommendHref("collection", collection.id)} className={ghostButtonClass}>
              Recommend
            </Link>
          </div>
        ) : (
          <p className="text-sm text-[#6e6c80]">Publish it to recommend it to a friend.</p>
        )}

        <hr className="border-[#2a2a36]" />
        <DeleteCollection collectionId={collection.id} title={collection.title} />
      </aside>
    </div>
  );
}

function DeleteCollection({ collectionId, title }: { collectionId: string; title: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState<CollectionFormState, FormData>(removeCollection, {});

  if (!confirming) {
    return (
      <div>
        <button type="button" className={dangerButtonClass} onClick={() => setConfirming(true)}>
          Delete collection
        </button>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-3 rounded-lg border border-[#ff7a7a]/40 bg-[#ff7a7a]/10 p-3">
      <input type="hidden" name="collectionId" value={collectionId} />
      <p className="text-sm [overflow-wrap:anywhere] text-[#ffd0d0]">
        Delete &ldquo;{title}&rdquo;? This can&apos;t be undone.
      </p>
      <FormAlert message={state.error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={dangerButtonClass} disabled={pending}>
          {pending ? "Deleting…" : "Delete"}
        </button>
        <button type="button" className={ghostButtonClass} onClick={() => setConfirming(false)} disabled={pending}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function AllCollectionsLink() {
  return (
    <Link href={collectionsHref()} className={ghostButtonClass}>
      All collections
    </Link>
  );
}

