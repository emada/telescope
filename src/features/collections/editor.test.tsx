// @vitest-environment jsdom
// Which intent the collection editor sends: Enter in a field must save, never
// remove a film (the first film's Remove used to be the form's default button).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { FIXTURE_FILMS } from "@/lib/contracts";
import type { OwnCollection } from "./repository";

const saveCollection = vi.fn<(prev: unknown, formData: FormData) => Promise<object>>(async () => ({}));

vi.mock("./actions", () => ({
  saveCollection: (prev: unknown, formData: FormData) => saveCollection(prev, formData),
  removeCollection: vi.fn(async () => ({})),
}));

const { CollectionEditor } = await import("./editor");

const films = FIXTURE_FILMS.map((event) => event.film);

const collection: OwnCollection = {
  id: "6f1c2b9e-3a4d-4f5e-8a7b-1c2d3e4f5a6b",
  title: "Leaving everything behind",
  introduction: "Quiet departures.",
  isPublic: false,
  publishedAt: null,
  createdAt: "2026-12-18T00:00:00Z",
  updatedAt: "2026-12-18T00:00:00Z",
  films: films.slice(0, 2).map((film, position) => ({ film, note: "", position })),
};

/**
 * The form's default button as the HTML spec defines it: the first submit
 * button in tree order whose form owner is the form. Implicit submission
 * (Enter in a text field) submits through it; jsdom does not implement
 * implicit submission, so the test performs it the way a browser does.
 */
function defaultButton(form: HTMLFormElement): HTMLButtonElement | HTMLInputElement | undefined {
  return Array.from(form.elements).find(
    (el): el is HTMLButtonElement | HTMLInputElement =>
      (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) && el.type === "submit",
  );
}

async function pressEnterIn(input: HTMLInputElement) {
  const form = input.form!;
  const submitter = defaultButton(form);
  expect(submitter).toBeDefined();
  expect(submitter!.disabled).toBe(false);
  await act(async () => {
    form.requestSubmit(submitter!);
  });
}

async function submittedIntent(): Promise<FormDataEntryValue | null> {
  await vi.waitFor(() => expect(saveCollection).toHaveBeenCalledTimes(1));
  return saveCollection.mock.calls[0][1].get("intent");
}

beforeEach(() => {
  saveCollection.mockClear();
});

afterEach(cleanup);

describe("CollectionEditor", () => {
  it("saves, and removes nothing, when Enter is pressed in the title", async () => {
    render(<CollectionEditor collection={collection} />);
    const title = screen.getByRole("textbox", { name: /Title/ }) as HTMLInputElement;

    const submitter = defaultButton(title.form!);
    expect(submitter?.getAttribute("value")).toBe("save");

    await pressEnterIn(title);
    expect(await submittedIntent()).toBe("save");
  });

  it("keeps the default save button out of the tab order and the accessibility tree", () => {
    render(<CollectionEditor collection={collection} />);
    const form = (screen.getByRole("textbox", { name: /Title/ }) as HTMLInputElement).form!;
    const hidden = defaultButton(form)!;
    expect(hidden.tabIndex).toBe(-1);
    expect(hidden.getAttribute("aria-hidden")).toBe("true");
    // The only Save button a screen reader finds is the visible one.
    expect(screen.getAllByRole("button", { name: "Save changes" })).toHaveLength(1);
  });

  it("still sends remove:<id> from a film's Remove button", async () => {
    render(<CollectionEditor collection={collection} />);
    const first = films[0];
    const remove = screen.getByRole("button", { name: `Remove ${first.title}` });

    await act(async () => {
      remove.click();
    });
    expect(await submittedIntent()).toBe(`remove:${first.id}`);
  });
});
