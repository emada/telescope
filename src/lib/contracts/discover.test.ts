import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DiscoverRequestSchema,
  FIXTURE_FILMS,
  UNREADABLE_STREAM_MESSAGE,
  discoverFixtureEvents,
  discoverFixtureResponseStream,
  discoverFixtureStream,
  encodeDiscoverEvent,
  parseDiscoverLine,
  readDiscoverStream,
  type DiscoverEvent,
} from ".";

async function collect(events: AsyncIterable<DiscoverEvent>) {
  const out: DiscoverEvent[] = [];
  for await (const event of events) out.push(event);
  return out;
}

function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

describe("parseDiscoverLine", () => {
  it("parses a good film line", () => {
    const line = encodeDiscoverEvent(FIXTURE_FILMS[0]);
    expect(line.endsWith("\n")).toBe(true);
    const parsed = parseDiscoverLine(line);
    expect(parsed).toEqual({ ok: true, event: FIXTURE_FILMS[0] });
  });

  it("parses conversation, done and error lines", () => {
    expect(
      parseDiscoverLine('{"type":"conversation","conversationId":"6f1c3a52-8d4e-4b7a-9c21-5e0d7f3b9a10"}'),
    ).toMatchObject({ ok: true, event: { type: "conversation" } });
    expect(parseDiscoverLine('{"type":"done"}')).toEqual({ ok: true, event: { type: "done" } });
    expect(parseDiscoverLine('{"type":"error","message":"Claude is busy"}')).toEqual({
      ok: true,
      event: { type: "error", message: "Claude is busy" },
    });
  });

  it("rejects bad lines without throwing", () => {
    expect(parseDiscoverLine("{not json").ok).toBe(false);
    expect(parseDiscoverLine("").ok).toBe(false);
    expect(parseDiscoverLine('{"type":"popcorn"}').ok).toBe(false);
    // A film without an explanation, and a conversation id that is not a uuid.
    const { explanation: _omit, ...noExplanation } = FIXTURE_FILMS[0];
    void _omit;
    expect(parseDiscoverLine(JSON.stringify(noExplanation)).ok).toBe(false);
    expect(parseDiscoverLine('{"type":"conversation","conversationId":"1"}').ok).toBe(false);
  });

  it("refuses to encode an invalid event", () => {
    expect(() => encodeDiscoverEvent({ type: "error", message: "" })).toThrow();
  });
});

describe("DiscoverRequestSchema", () => {
  it("accepts a request and rejects an empty one", () => {
    expect(DiscoverRequestSchema.safeParse({ message: "Slow European films" }).success).toBe(true);
    expect(DiscoverRequestSchema.safeParse({ message: "   " }).success).toBe(false);
  });
});

describe("fixture stream", () => {
  it("is 4 real catalogue films with explanations, in order", () => {
    const catalogue = JSON.parse(
      readFileSync(path.resolve(import.meta.dirname, "../../../data/catalogue/films.json"), "utf8"),
    ) as Array<{ id: string; title: string; year: number; directors: string[]; countries: string[]; image: unknown }>;
    expect(FIXTURE_FILMS).toHaveLength(4);
    for (const event of FIXTURE_FILMS) {
      const record = catalogue.find((film) => film.id === event.film.id);
      expect(record, event.film.id).toBeDefined();
      expect(event.film).toEqual({
        id: record!.id,
        title: record!.title,
        year: record!.year,
        directors: record!.directors,
        countries: record!.countries,
        image: record!.image,
      });
      expect(event.explanation.length).toBeGreaterThan(40);
    }
    expect(FIXTURE_FILMS.some((event) => event.film.image)).toBe(true);
    expect(FIXTURE_FILMS.some((event) => !event.film.image)).toBe(true);
  });

  it("yields conversation, the films in position order, then done", async () => {
    const events = await collect(discoverFixtureStream({ conversationId: "0b7f6a1e-2c3d-4e5f-8a9b-0c1d2e3f4a5b" }));
    expect(events.map((event) => event.type)).toEqual([
      "conversation",
      "film",
      "film",
      "film",
      "film",
      "done",
    ]);
    expect(events[0]).toEqual({ type: "conversation", conversationId: "0b7f6a1e-2c3d-4e5f-8a9b-0c1d2e3f4a5b" });
    const films = events.filter((event) => event.type === "film");
    expect(films.map((event) => event.position)).toEqual([0, 1, 2, 3]);
    expect(films.map((event) => event.film.title)).toEqual([
      "Vagabond",
      "The Woman in the Dunes",
      "Old Joy",
      "Two-Lane Blacktop",
    ]);
    expect(discoverFixtureEvents()).toHaveLength(6);
  });

  it("waits the configured delay before each film", async () => {
    const started = Date.now();
    await collect(discoverFixtureStream({ delayMs: 15 }));
    expect(Date.now() - started).toBeGreaterThanOrEqual(4 * 15 - 5);
  });

  it("can end with an error after some films", async () => {
    const events = await collect(discoverFixtureStream({ errorMessage: "Overloaded", failAfterFilms: 2 }));
    expect(events.map((event) => event.type)).toEqual(["conversation", "film", "film", "error"]);
    expect(events.at(-1)).toEqual({ type: "error", message: "Overloaded" });
  });
});

describe("readDiscoverStream", () => {
  it("round-trips the fixture through NDJSON bytes in order", async () => {
    const events = await collect(readDiscoverStream(discoverFixtureResponseStream()));
    expect(events).toEqual(discoverFixtureEvents());
  });

  it("joins lines split across chunks", async () => {
    const text = discoverFixtureEvents().map(encodeDiscoverEvent).join("");
    const chunks = text.match(/[\s\S]{1,7}/g) ?? [];
    const events = await collect(readDiscoverStream(streamOf(...chunks)));
    expect(events).toEqual(discoverFixtureEvents());
  });

  it("turns an unreadable line into one error event and stops", async () => {
    const good = encodeDiscoverEvent(discoverFixtureEvents()[0]);
    const events = await collect(
      readDiscoverStream(streamOf(good, "this is not json\n", encodeDiscoverEvent(FIXTURE_FILMS[0]))),
    );
    expect(events).toEqual([
      discoverFixtureEvents()[0],
      { type: "error", message: UNREADABLE_STREAM_MESSAGE },
    ]);
  });

  it("reports a stream that ends without done", async () => {
    const good = encodeDiscoverEvent(discoverFixtureEvents()[0]);
    const events = await collect(readDiscoverStream(streamOf(good)));
    expect(events.at(-1)?.type).toBe("error");
  });
});
