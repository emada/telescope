// The collection server actions with the session, Supabase and the repository
// mocked: authorisation, validation and what each button does.
import { beforeEach, describe, expect, it, vi } from "vitest";

const getSessionUser = vi.fn();
const revalidatePath = vi.fn();
const repo = {
  addFilmsToCollection: vi.fn(),
  createCollectionWithFilms: vi.fn(),
  deleteCollection: vi.fn(),
  getOwnCollection: vi.fn(),
  removeFilmFromCollection: vi.fn(),
  setCollectionPublished: vi.fn(),
  updateCollection: vi.fn(),
};
const db = { marker: "member-client" };

class RedirectSignal extends Error {
  constructor(public url: string) {
    super(`redirect ${url}`);
  }
}

vi.mock("@/features/auth/session", () => ({ getSessionUser }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => db }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));
vi.mock("./repository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./repository")>();
  return { ...actual, ...repo };
});

const { CollectionError } = await import("./repository");
const { addToCollection, removeCollection, saveCollection } = await import("./actions");

const USER = { id: "user-1", email: "a@example.com" };
const COLLECTION_ID = "6f1c2b9e-3a4d-4f5e-8a7b-1c2d3e4f5a6b";
const film = (id: string, title: string) => ({
  film: { id, title, year: 1990, directors: [], countries: [], image: null },
  note: "",
  position: 0,
});
const OWN = {
  id: COLLECTION_ID,
  title: "Mine",
  introduction: "",
  isPublic: false,
  publishedAt: null,
  createdAt: "",
  updatedAt: "",
  films: [film("Q1", "Vagabond"), film("Q2", "Stalker")],
};

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function redirectOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof RedirectSignal) return error.url;
    throw error;
  }
  throw new Error("expected a redirect");
}

beforeEach(() => {
  vi.clearAllMocks();
  getSessionUser.mockResolvedValue(USER);
  repo.getOwnCollection.mockResolvedValue(OWN);
  repo.updateCollection.mockResolvedValue(undefined);
  repo.setCollectionPublished.mockResolvedValue({ isPublic: true, publishedAt: "2026-12-18T00:00:00Z" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("addToCollection", () => {
  it("creates a private collection with the selected films and notes, then opens it", async () => {
    repo.createCollectionWithFilms.mockResolvedValue({ id: COLLECTION_ID, added: 3 });
    const url = await redirectOf(
      addToCollection(
        {},
        form({ films: "Q1,Q2,Q3", mode: "new", title: "Leaving", "note-Q1": "a", "note-Q2": "b", "note-Q3": "c" }),
      ),
    );
    expect(url).toBe(`/collections/${COLLECTION_ID}?added=3`);
    expect(repo.createCollectionWithFilms).toHaveBeenCalledWith(db, USER.id, {
      title: "Leaving",
      introduction: "",
      films: [
        { filmId: "Q1", note: "a" },
        { filmId: "Q2", note: "b" },
        { filmId: "Q3", note: "c" },
      ],
    });
    expect(revalidatePath).toHaveBeenCalledWith("/collections");
  });

  it("adds to an existing collection and reports films already there", async () => {
    repo.addFilmsToCollection.mockResolvedValue({ added: 1, skipped: 1 });
    const url = await redirectOf(
      addToCollection({}, form({ films: "Q1,Q2", mode: "existing", collection: COLLECTION_ID })),
    );
    expect(url).toBe(`/collections/${COLLECTION_ID}?added=1&skipped=1`);
    expect(repo.addFilmsToCollection).toHaveBeenCalledWith(db, USER.id, COLLECTION_ID, [
      { filmId: "Q1", note: "" },
      { filmId: "Q2", note: "" },
    ]);
  });

  it("refuses a collection that is not the member's", async () => {
    repo.addFilmsToCollection.mockRejectedValue(new CollectionError("not_found", "nope"));
    const state = await addToCollection({}, form({ films: "Q1", mode: "existing", collection: COLLECTION_ID }));
    expect(state.fieldErrors?.collection).toBe("Choose one of your collections.");
  });

  it("does nothing when signed out", async () => {
    getSessionUser.mockResolvedValue(null);
    const state = await addToCollection({}, form({ films: "Q1", mode: "new", title: "x" }));
    expect(state.error).toMatch(/Sign in again/);
    expect(repo.createCollectionWithFilms).not.toHaveBeenCalled();
  });

  it("keeps what was typed when the title is missing", async () => {
    const state = await addToCollection({}, form({ films: "Q1", mode: "new", title: "", "note-Q1": "mine" }));
    expect(state.fieldErrors?.title).toBe("A collection needs a title.");
    expect(state.values?.notes?.Q1).toBe("mine");
    expect(repo.createCollectionWithFilms).not.toHaveBeenCalled();
  });
});

describe("saveCollection", () => {
  const fields = { collectionId: COLLECTION_ID, title: "Mine, edited", introduction: "Intro", "note-Q1": "New note" };

  it("saves the title, introduction and edited notes", async () => {
    const state = await saveCollection({}, form({ ...fields, intent: "save" }));
    expect(state).toEqual({ message: "Changes saved." });
    expect(repo.getOwnCollection).toHaveBeenCalledWith(db, USER.id, COLLECTION_ID);
    expect(repo.updateCollection).toHaveBeenCalledWith(db, USER.id, COLLECTION_ID, {
      title: "Mine, edited",
      introduction: "Intro",
      notes: [{ filmId: "Q1", note: "New note" }],
    });
    expect(repo.setCollectionPublished).not.toHaveBeenCalled();
  });

  it("publishes after saving, and unpublishes", async () => {
    const published = await saveCollection({}, form({ ...fields, intent: "publish" }));
    expect(repo.updateCollection).toHaveBeenCalled();
    expect(repo.setCollectionPublished).toHaveBeenLastCalledWith(db, USER.id, COLLECTION_ID, true);
    expect(published.message).toMatch(/Published/);
    expect(revalidatePath).toHaveBeenCalledWith("/explore");

    const unpublished = await saveCollection({}, form({ ...fields, intent: "unpublish" }));
    expect(repo.setCollectionPublished).toHaveBeenLastCalledWith(db, USER.id, COLLECTION_ID, false);
    expect(unpublished.message).toMatch(/Unpublished/);
  });

  it("removes one film after saving", async () => {
    const state = await saveCollection({}, form({ ...fields, intent: "remove:Q2" }));
    expect(repo.removeFilmFromCollection).toHaveBeenCalledWith(db, USER.id, COLLECTION_ID, "Q2");
    expect(state.message).toBe("Removed Stalker.");
  });

  it("answers not found for another member's collection and changes nothing", async () => {
    repo.getOwnCollection.mockResolvedValue(null);
    const state = await saveCollection({}, form({ ...fields, intent: "publish" }));
    expect(state.error).toMatch(/isn't yours/);
    expect(repo.updateCollection).not.toHaveBeenCalled();
    expect(repo.setCollectionPublished).not.toHaveBeenCalled();
  });

  it("does not publish when the title is missing", async () => {
    const state = await saveCollection({}, form({ ...fields, title: " ", intent: "publish" }));
    expect(state.fieldErrors?.title).toBeDefined();
    expect(repo.setCollectionPublished).not.toHaveBeenCalled();
  });

  it("rejects a malformed id and a signed-out member", async () => {
    expect((await saveCollection({}, form({ ...fields, collectionId: "abc" }))).error).toMatch(/isn't yours/);
    getSessionUser.mockResolvedValue(null);
    expect((await saveCollection({}, form(fields))).error).toMatch(/Sign in again/);
    expect(repo.getOwnCollection).not.toHaveBeenCalled();
  });

  it("reports a failure without claiming success", async () => {
    repo.updateCollection.mockRejectedValue(new CollectionError("failed", "db down"));
    const state = await saveCollection({}, form({ ...fields, intent: "save" }));
    expect(state.error).toMatch(/nothing was changed/);
    expect(state.message).toBeUndefined();
    expect(state.values?.notes?.Q1).toBe("New note");
  });
});

describe("removeCollection", () => {
  it("deletes the member's collection and goes back to the list", async () => {
    const url = await redirectOf(removeCollection({}, form({ collectionId: COLLECTION_ID })));
    expect(url).toBe("/collections");
    expect(repo.deleteCollection).toHaveBeenCalledWith(db, USER.id, COLLECTION_ID);
  });

  it("answers not found when the collection is not theirs", async () => {
    repo.deleteCollection.mockRejectedValue(new CollectionError("not_found", "nope"));
    const state = await removeCollection({}, form({ collectionId: COLLECTION_ID }));
    expect(state.error).toMatch(/isn't yours/);
  });
});
