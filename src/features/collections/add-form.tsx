"use client";
// Save films selected in a discovery to a new or an existing collection, each
// with a note prefilled from TeleScope's explanation (R7).
import { useActionState, useId, useState } from "react";
import { FilmCard } from "@/components/film";
import type { FilmCardData } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { addToCollection, type CollectionFormState } from "./actions";
import type { CollectionChoice } from "./repository";
import { INTRODUCTION_MAX, NOTE_MAX, TITLE_MAX, noteFieldName } from "./schemas";
import {
  Eyebrow,
  FormAlert,
  TextAreaField,
  TextField,
  panelClass,
  primaryButtonClass,
} from "./ui";

export type AddFormFilm = { film: FilmCardData; note: string };

export function AddToCollectionForm({
  films,
  choices,
}: {
  films: readonly AddFormFilm[];
  choices: readonly CollectionChoice[];
}) {
  const [state, action, pending] = useActionState<CollectionFormState, FormData>(addToCollection, {});
  const [mode, setMode] = useState<"new" | "existing">("new");
  const errors = state.fieldErrors;
  // Unique ids: Next keeps recently visited pages mounted (hidden), so fixed ids would collide.
  const uid = useId();

  return (
    <form action={action} noValidate className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <input type="hidden" name="films" value={films.map((f) => f.film.id).join(",")} />

      <section aria-labelledby={`${uid}films`} className="flex min-w-0 flex-col gap-4">
        <h2 id={`${uid}films`} className="text-xs tracking-[0.12em] text-[#9b99ad] uppercase">
          Films and notes
        </h2>
        {films.map(({ film, note }) => {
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
                  label="Your note"
                  rows={4}
                  maxLength={NOTE_MAX}
                  defaultValue={state.values?.notes?.[film.id] ?? note}
                  placeholder="Why does this film belong here?"
                  error={errors?.notes?.[film.id]}
                />
              }
            />
          );
        })}
      </section>

      <aside className={cn(panelClass, "flex min-w-0 flex-col gap-4 lg:sticky lg:top-20")}>
        <Eyebrow>Where to</Eyebrow>
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Collection</legend>
          <ModeOption
            value="new"
            checked={mode === "new"}
            onSelect={setMode}
            title="New collection"
            hint="Private until you publish it."
          />
          <ModeOption
            value="existing"
            checked={mode === "existing"}
            onSelect={setMode}
            disabled={choices.length === 0}
            title="Existing collection"
            hint={choices.length > 0 ? `${choices.length} of yours` : "You have none yet."}
          />
        </fieldset>

        {mode === "new" ? (
          <div className="flex flex-col gap-4">
            <TextField
              id={`${uid}title`}
              name="title"
              label="Title"
              required
              maxLength={TITLE_MAX}
              placeholder="e.g. Leaving everything behind"
              defaultValue={state.values?.title}
              error={errors?.title}
            />
            <TextAreaField
              id={`${uid}introduction`}
              name="introduction"
              label="Introduction"
              rows={3}
              maxLength={INTRODUCTION_MAX}
              placeholder="What ties these films together? (optional)"
              defaultValue={state.values?.introduction}
              error={errors?.introduction}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${uid}collection`} className="text-sm font-medium text-[#ecebf2]">
              Collection
            </label>
            <select
              id={`${uid}collection`}
              name="collection"
              className="h-10 w-full min-w-0 rounded-lg border border-[#3a3a4a] bg-[#0f0f15] px-3 text-[#ecebf2] outline-none focus-visible:border-[#e9b44c] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/30"
              aria-invalid={errors?.collection ? true : undefined}
              aria-describedby={errors?.collection ? `${uid}collection-error` : undefined}
            >
              {choices.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.title}
                  {choice.isPublic ? " (published)" : ""}
                </option>
              ))}
            </select>
            {errors?.collection ? (
              <p id={`${uid}collection-error`} className="text-sm text-[#ff7a7a]">
                {errors.collection}
              </p>
            ) : null}
          </div>
        )}

        <FormAlert message={state.error ?? errors?.films} />
        <button type="submit" className={cn(primaryButtonClass, "w-full")} disabled={pending}>
          {pending ? "Saving…" : "Save to collection"}
        </button>
      </aside>
    </form>
  );
}

function ModeOption({
  value,
  checked,
  disabled,
  onSelect,
  title,
  hint,
}: {
  value: "new" | "existing";
  checked: boolean;
  disabled?: boolean;
  onSelect: (value: "new" | "existing") => void;
  title: string;
  hint: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#3a3a4a] p-3",
        checked && "border-[#6b5320] bg-[#1f1a0e]",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <input
        type="radio"
        name="mode"
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onSelect(value)}
        className="mt-1 accent-[#e9b44c]"
      />
      <span className="min-w-0">
        <strong className="font-medium text-[#ecebf2]">{title}</strong>
        <br />
        <span className="text-sm text-[#9b99ad]">{hint}</span>
      </span>
    </label>
  );
}
