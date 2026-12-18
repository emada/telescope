import { describe, expect, it, vi } from "vitest";
import { MAX_FILMS_PER_TURN, readDiscoverStream, type DiscoverEvent } from "@/lib/contracts";
import type { FilmMatch } from "@/lib/db/types";
import { CONVERSATION_NOT_FOUND, DISCOVERY_FAILED, startDiscoveryTurn, type DiscoveryDeps } from "./engine";
import { handleDiscoverRequest } from "./handler";
import { buildUserPrompt, SHORTLIST_SIZE, SYSTEM_PROMPT } from "./prompt";
import { conversationTitle, type DiscoveryStore, type StoredConversation } from "./store";

const CONVERSATION_ID = "6f1c3a52-8d4e-4b7a-9c21-5e0d7f3b9a10";

function film(id: string, overrides: Partial<FilmMatch> = {}): FilmMatch {
  return {
    id,
    title: `Film ${id}`,
    year: 1980,
    directors: ["A Director"],
    countries: ["France"],
    languages: ["French"],
    genres: ["drama"],
    text_kind: "plot",
    text_content: `Plot of ${id}.`,
    summary: "",
    imdb_votes: 1200,
    imdb_rating: 7.1,
    image: null,
    similarity: 0.4,
    ...overrides,
  };
}

type Saved = { conversations: string[]; messages: { conversationId: string; content: string }[]; picks: unknown[] };

function memoryStore(options: { existing?: StoredConversation; shortlist?: FilmMatch[] } = {}) {
  const saved: Saved = { conversations: [], messages: [], picks: [] };
  const matchCalls: { count: number; excludeIds: string[] }[] = [];
  const store: DiscoveryStore = {
    async createConversation(title) {
      saved.conversations.push(title);
      return CONVERSATION_ID;
    },
    async loadConversation(id) {
      return options.existing && options.existing.id === id ? options.existing : null;
    },
    async addUserMessage(conversationId, content) {
      saved.messages.push({ conversationId, content });
      return `message-${saved.messages.length}`;
    },
    async addPick(pick) {
      saved.picks.push(pick);
    },
    async matchFilms(_embedding, count, excludeIds) {
      matchCalls.push({ count, excludeIds });
      return options.shortlist ?? [film("Q1"), film("Q2"), film("Q3"), film("Q4")];
    },
  };
  return { store, saved, matchCalls };
}

function aiSaying(...chunks: string[]) {
  const calls: { system: string; user: string }[] = [];
  const streamText: DiscoveryDeps["streamText"] = (input) => {
    calls.push(input);
    return (async function* () {
      for (const chunk of chunks) yield chunk;
    })();
  };
  return { streamText, calls };
}

async function collect(events: AsyncIterable<DiscoverEvent>) {
  const out: DiscoverEvent[] = [];
  for await (const event of events) out.push(event);
  return out;
}

describe("startDiscoveryTurn", () => {
  it("streams checked films only: an invented title and a repeat are discarded (R3, R4)", async () => {
    const { store, saved, matchCalls } = memoryStore();
    const ai = aiSaying(
      '{"id":"Q2","explanation":"Quiet and searching."}\n',
      '{"id":"Q999","explanation":"The Invented Masterpiece fits perfectly."}\n',
      '{"id":"Q2","explanation":"Again."}\n{"id":"Q3","explanation":"A slow drift."}\n',
    );
    const embed = vi.fn(async () => [0.1, 0.2]);
    const start = await startDiscoveryTurn({ store, embed, streamText: ai.streamText }, { message: "Slow films" });
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    const events = await collect(start.events);

    expect(events.map((e) => e.type)).toEqual(["conversation", "film", "film", "done"]);
    expect(events[0]).toEqual({ type: "conversation", conversationId: CONVERSATION_ID });
    const films = events.filter((e) => e.type === "film");
    expect(films.map((e) => [e.film.id, e.position, e.explanation])).toEqual([
      ["Q2", 0, "Quiet and searching."],
      ["Q3", 1, "A slow drift."],
    ]);
    expect(films[0].film).toEqual({
      id: "Q2",
      title: "Film Q2",
      year: 1980,
      directors: ["A Director"],
      countries: ["France"],
      image: null,
    });

    // Saved: the conversation, the request, and exactly the sent picks.
    expect(saved.conversations).toEqual(["Slow films"]);
    expect(saved.messages).toEqual([{ conversationId: CONVERSATION_ID, content: "Slow films" }]);
    expect(saved.picks).toEqual([
      { conversationId: CONVERSATION_ID, messageId: "message-1", filmId: "Q2", explanation: "Quiet and searching.", position: 0 },
      { conversationId: CONVERSATION_ID, messageId: "message-1", filmId: "Q3", explanation: "A slow drift.", position: 1 },
    ]);
    expect(embed).toHaveBeenCalledWith("Slow films");
    expect(matchCalls).toEqual([{ count: SHORTLIST_SIZE, excludeIds: [] }]);
    expect(ai.calls[0].system).toBe(SYSTEM_PROMPT);
    expect(ai.calls[0].user).toContain('id="Q1"');
  });

  it("refines a stored conversation: whole conversation embedded, shown films excluded and never repeated (R5)", async () => {
    const existing: StoredConversation = {
      id: CONVERSATION_ID,
      requests: ["Films about leaving ordinary life"],
      shown: [{ id: "Q1", title: "Vagabond" }],
    };
    // Even if the search returned a shown film, the filter refuses it.
    const { store, saved, matchCalls } = memoryStore({ existing, shortlist: [film("Q1"), film("Q5"), film("Q6")] });
    const ai = aiSaying('{"id":"Q1","explanation":"Shown already."}\n{"id":"Q5","explanation":"More inward."}\n');
    const embed = vi.fn(async () => [0.3]);
    const start = await startDiscoveryTurn(
      { store, embed, streamText: ai.streamText },
      { message: "More introspective, European", conversationId: CONVERSATION_ID },
    );
    if (!start.ok) throw new Error("expected ok");
    const events = await collect(start.events);

    expect(events.filter((e) => e.type === "film").map((e) => e.film.id)).toEqual(["Q5"]);
    expect(saved.conversations).toEqual([]);
    expect(saved.messages).toEqual([{ conversationId: CONVERSATION_ID, content: "More introspective, European" }]);
    expect(embed).toHaveBeenCalledWith("Films about leaving ordinary life\nMore introspective, European");
    expect(matchCalls[0].excludeIds).toEqual(["Q1"]);
    expect(ai.calls[0].user).toContain("Films already shown in this conversation: Vagabond.");
    expect(ai.calls[0].user).toContain("Request 2: More introspective, European");
  });

  it("answers 404 for a conversation that is not the member's, storing nothing", async () => {
    const { store, saved } = memoryStore();
    const start = await startDiscoveryTurn(
      { store, embed: async () => [1], streamText: aiSaying().streamText },
      { message: "Hello", conversationId: CONVERSATION_ID },
    );
    expect(start).toEqual({ ok: false, status: 404, message: CONVERSATION_NOT_FOUND });
    expect(saved.messages).toEqual([]);
  });

  it("keeps the request saved and ends with an error event when the AI fails mid-stream", async () => {
    const { store, saved } = memoryStore();
    const streamText: DiscoveryDeps["streamText"] = () =>
      (async function* () {
        yield '{"id":"Q1","explanation":"Good."}\n';
        throw new Error("overloaded");
      })();
    const log = vi.fn();
    const start = await startDiscoveryTurn({ store, embed: async () => [1], streamText, log }, { message: "Anything" });
    if (!start.ok) throw new Error("expected ok");
    const events = await collect(start.events);
    expect(events.map((e) => e.type)).toEqual(["conversation", "film", "error"]);
    expect(events.at(-1)).toEqual({ type: "error", message: DISCOVERY_FAILED });
    expect(saved.messages).toHaveLength(1);
    expect(saved.picks).toHaveLength(1);
    expect(log).toHaveBeenCalled();
  });

  it("never sends more than 5 films", async () => {
    const shortlist = Array.from({ length: 8 }, (_, i) => film(`Q${i + 1}`));
    const { store } = memoryStore({ shortlist });
    const ai = aiSaying(...shortlist.map((f) => `{"id":"${f.id}","explanation":"Fit."}\n`));
    const start = await startDiscoveryTurn({ store, embed: async () => [1], streamText: ai.streamText }, { message: "x" });
    if (!start.ok) throw new Error("expected ok");
    const events = await collect(start.events);
    expect(events.filter((e) => e.type === "film")).toHaveLength(MAX_FILMS_PER_TURN);
    expect(events.at(-1)).toEqual({ type: "done" });
  });
});

describe("handleDiscoverRequest", () => {
  const deps = (store: DiscoveryStore, ai = aiSaying('{"id":"Q1","explanation":"Fits."}\n')) => ({
    store,
    embed: async () => [1],
    streamText: ai.streamText,
  });

  it("refuses a signed-out request with 401 before doing anything", async () => {
    const createDeps = vi.fn();
    const response = await handleDiscoverRequest(
      new Request("http://x/api/discover", { method: "POST", body: JSON.stringify({ message: "x" }) }),
      { getUserId: async () => null, createDeps },
    );
    expect(response.status).toBe(401);
    expect(createDeps).not.toHaveBeenCalled();
  });

  it("rejects an empty or malformed request with 400", async () => {
    const context = { getUserId: async () => "user-1", createDeps: async () => deps(memoryStore().store) };
    const empty = await handleDiscoverRequest(
      new Request("http://x", { method: "POST", body: JSON.stringify({ message: "  " }) }),
      context,
    );
    expect(empty.status).toBe(400);
    const broken = await handleDiscoverRequest(new Request("http://x", { method: "POST", body: "{nope" }), context);
    expect(broken.status).toBe(400);
  });

  it("answers 404 for someone else's conversation", async () => {
    const response = await handleDiscoverRequest(
      new Request("http://x", { method: "POST", body: JSON.stringify({ message: "x", conversationId: CONVERSATION_ID }) }),
      { getUserId: async () => "user-1", createDeps: async () => deps(memoryStore().store) },
    );
    expect(response.status).toBe(404);
  });

  it("streams NDJSON events that the shared reader understands", async () => {
    const response = await handleDiscoverRequest(
      new Request("http://x", { method: "POST", body: JSON.stringify({ message: "Quiet films" }) }),
      { getUserId: async () => "user-1", createDeps: async () => deps(memoryStore().store) },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/x-ndjson");
    const events = await collect(readDiscoverStream(response.body!));
    expect(events.map((e) => e.type)).toEqual(["conversation", "film", "done"]);
  });
});

describe("prompt", () => {
  it("lists candidates with ids, countries and votes, and every request in order", () => {
    const text = buildUserPrompt({
      requests: ["First", "Second"],
      candidates: [film("Q1", { title: 'Say "Hi"', countries: ["Italy"], imdb_votes: 4321 })],
    });
    expect(text).toContain('id="Q1" title="Say &quot;Hi&quot;"');
    expect(text).toContain('countries="Italy" imdb_votes="4,321"');
    expect(text).toContain("Request 1: First\nRequest 2: Second");
    expect(text).not.toContain("already shown");
  });

  it("asks for catalogue-only picks, hidden gems and no spoilers", () => {
    expect(SYSTEM_PROMPT).toMatch(/ONLY films from the <candidates> list/);
    expect(SYSTEM_PROMPT).toMatch(/fewer IMDb votes/);
    expect(SYSTEM_PROMPT).toMatch(/Never reveal how the film ends/);
  });

  it("titles a conversation from its first request", () => {
    expect(conversationTitle("  Slow   films ")).toBe("Slow films");
    const long = conversationTitle("Films about people who abandon conventional lives to pursue something meaningful. Philosophical");
    expect(long.length).toBeLessThanOrEqual(81);
    expect(long.endsWith("…")).toBe(true);
  });
});
