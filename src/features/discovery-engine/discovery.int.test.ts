// Live: the demo request and the demo refinement against the real catalogue,
// Voyage embeddings and Claude, as a fresh test member (R3, R4, R5, R6).
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DiscoverEvent, FilmEvent } from "@/lib/contracts";
import { embedText } from "@/lib/embeddings";
import { cleanupTestUsers, createTestUser, type TestUser } from "@/lib/testing";
import { createClaudeStreamer } from "./claude";
import { CONVERSATION_NOT_FOUND, startDiscoveryTurn, type DiscoveryDeps } from "./engine";
import { createSupabaseDiscoveryStore } from "./store";

const DEMO_REQUEST =
  "Films about people who abandon conventional lives to pursue something meaningful. Philosophical rather than motivational, preferably lesser-known films.";
const DEMO_REFINEMENT = "Something more introspective, less adventurous, and preferably European.";

const EUROPEAN = new Set([
  "Soviet Union", "France", "Spain", "Italy", "Germany", "West Germany", "East Germany", "Czechoslovakia",
  "Czech Republic", "Hungary", "Switzerland", "Poland", "United Kingdom", "Denmark", "Russia", "Greece",
  "Belgium", "Norway", "Sweden", "Portugal", "Netherlands", "Finland", "Austria", "Ireland", "Yugoslavia",
  "Romania", "Iceland", "Georgia", "Turkey",
]);

type CatalogueFilm = { id: string; title: string; year: number; directors: string[]; countries: string[] };
const catalogue = new Map(
  (
    JSON.parse(
      readFileSync(path.resolve(import.meta.dirname, "../../../data/catalogue/films.json"), "utf8"),
    ) as CatalogueFilm[]
  ).map((film) => [film.id, film]),
);

function depsFor(user: TestUser): DiscoveryDeps {
  return {
    store: createSupabaseDiscoveryStore(user.client),
    embed: (text) => embedText(text, "query"),
    streamText: createClaudeStreamer(),
    log: (message, detail) => console.warn(message, detail ?? ""),
  };
}

async function runTurn(user: TestUser, message: string, conversationId?: string) {
  const started = performance.now();
  const start = await startDiscoveryTurn(depsFor(user), { message, conversationId });
  if (!start.ok) throw new Error(`turn refused: ${start.message}`);
  const events: DiscoverEvent[] = [];
  let firstFilmMs: number | null = null;
  for await (const event of start.events) {
    if (event.type === "film" && firstFilmMs === null) firstFilmMs = performance.now() - started;
    events.push(event);
  }
  const films = events.filter((e): e is FilmEvent => e.type === "film");
  console.info(
    `discovery: first film ${Math.round(firstFilmMs ?? -1)} ms, total ${Math.round(performance.now() - started)} ms:`,
    films.map((f) => `${f.film.title} (${f.film.countries.join(", ")})`).join("; "),
  );
  return { conversationId: start.conversationId, events, films, firstFilmMs };
}

function expectCatalogueFilms(films: FilmEvent[]) {
  for (const event of films) {
    const record = catalogue.get(event.film.id);
    expect(record, event.film.id).toBeDefined();
    expect(event.film.title).toBe(record!.title);
    expect(event.film.countries).toEqual(record!.countries);
    expect(event.explanation.trim().length).toBeGreaterThan(40);
  }
}

let alice: TestUser;
let bob: TestUser;
let conversationId: string;
let firstPicks: string[] = [];

beforeAll(async () => {
  alice = await createTestUser({ displayName: "Discovery Alice", emailPrefix: "discover" });
  bob = await createTestUser({ displayName: "Discovery Bob", emailPrefix: "discover" });
});
afterAll(cleanupTestUsers);

describe("discovery engine, live", () => {
  it("answers the demo request with 3-5 catalogue films with explanations, the first within 10 s (R3, R4)", async () => {
    const turn = await runTurn(alice, DEMO_REQUEST);
    expect(turn.events[0]).toEqual({ type: "conversation", conversationId: turn.conversationId });
    expect(turn.events.at(-1)).toEqual({ type: "done" });
    expect(turn.films.length).toBeGreaterThanOrEqual(3);
    expect(turn.films.length).toBeLessThanOrEqual(5);
    expectCatalogueFilms(turn.films);
    expect(turn.films.map((f) => f.position)).toEqual(turn.films.map((_, i) => i));
    expect(new Set(turn.films.map((f) => f.film.id)).size).toBe(turn.films.length);
    expect(turn.firstFilmMs).not.toBeNull();
    expect(turn.firstFilmMs!).toBeLessThan(10_000);
    conversationId = turn.conversationId;
    firstPicks = turn.films.map((f) => f.film.id);
  });

  it("saves the conversation, the request and every pick for its owner (R6)", async () => {
    const { data: conversation } = await alice.client
      .from("conversations")
      .select("id, title, user_id")
      .eq("id", conversationId)
      .single();
    expect(conversation).toMatchObject({ id: conversationId, user_id: alice.id });
    expect(conversation!.title).toBeTruthy();

    const { data: messages } = await alice.client
      .from("messages")
      .select("id, role, content")
      .eq("conversation_id", conversationId);
    expect(messages).toEqual([{ id: expect.any(String), role: "user", content: DEMO_REQUEST }]);

    const { data: picks } = await alice.client
      .from("picks")
      .select("film_id, explanation, position, message_id")
      .eq("conversation_id", conversationId)
      .order("position");
    expect(picks!.map((p) => p.film_id)).toEqual(firstPicks);
    expect(picks!.every((p) => p.message_id === messages![0].id && p.explanation.length > 0)).toBe(true);
  });

  it("refines without repeating a film, mostly European (R5)", async () => {
    const turn = await runTurn(alice, DEMO_REFINEMENT, conversationId);
    expect(turn.conversationId).toBe(conversationId);
    expect(turn.events.at(-1)).toEqual({ type: "done" });
    expect(turn.films.length).toBeGreaterThanOrEqual(1);
    expect(turn.films.length).toBeLessThanOrEqual(5);
    expectCatalogueFilms(turn.films);
    for (const event of turn.films) expect(firstPicks).not.toContain(event.film.id);
    const european = turn.films.filter((f) => f.film.countries.some((c) => EUROPEAN.has(c)));
    expect(european.length * 2).toBeGreaterThan(turn.films.length);

    const { data: messages } = await alice.client
      .from("messages")
      .select("content")
      .eq("conversation_id", conversationId)
      .order("created_at");
    expect(messages!.map((m) => m.content)).toEqual([DEMO_REQUEST, DEMO_REFINEMENT]);
  });

  it("does not let another member continue or read the conversation", async () => {
    const start = await startDiscoveryTurn(depsFor(bob), { message: "Hello", conversationId });
    expect(start).toEqual({ ok: false, status: 404, message: CONVERSATION_NOT_FOUND });
    const { data: picks } = await bob.client.from("picks").select("id").eq("conversation_id", conversationId);
    expect(picks ?? []).toEqual([]);
    const { data: messages } = await alice.client.from("messages").select("id").eq("conversation_id", conversationId);
    expect(messages).toHaveLength(2);
  });
});
