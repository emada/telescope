import { describe, expect, it } from "vitest";
import { acceptedPicks, LineSplitter, parsePickLine, PickFilter } from "./picks";

async function* chunks(...parts: string[]) {
  for (const part of parts) yield part;
}

async function collect<T>(items: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of items) out.push(item);
  return out;
}

describe("LineSplitter", () => {
  it("joins lines split across chunks and keeps the unfinished tail", () => {
    const splitter = new LineSplitter();
    expect(splitter.push('{"id":"Q1",')).toEqual([]);
    expect(splitter.push('"explanation":"a"}\n{"id"')).toEqual(['{"id":"Q1","explanation":"a"}']);
    expect(splitter.push(':"Q2"}')).toEqual([]);
    expect(splitter.flush()).toEqual(['{"id":"Q2"}']);
    expect(splitter.flush()).toEqual([]);
  });
});

describe("parsePickLine", () => {
  it("reads a pick line", () => {
    expect(parsePickLine('{"id":"Q200437","explanation":"A slow walk into the Zone."}')).toEqual({
      id: "Q200437",
      explanation: "A slow walk into the Zone.",
    });
  });

  it("tolerates list markers, trailing commas and surrounding whitespace", () => {
    expect(parsePickLine('  - {"id":"Q1","explanation":"Fits."},  ')).toEqual({ id: "Q1", explanation: "Fits." });
  });

  it("ignores prose, fences, broken JSON and incomplete picks", () => {
    for (const line of [
      "",
      "Here are my picks:",
      "```json",
      '{"id":"Q1","explanation":"cut off',
      '{"id":"Q1"}',
      '{"explanation":"no id"}',
      '{"id":"Q1","explanation":"   "}',
      '{"title":"Invented Film","explanation":"Made up."}',
      "[1,2]",
    ]) {
      expect(parsePickLine(line), line).toBeNull();
    }
  });
});

describe("PickFilter", () => {
  it("discards an unknown title, a repeat and an already-shown film (R4, R5)", () => {
    const filter = new PickFilter({ shortlistIds: ["Q1", "Q2", "Q3"], shownIds: ["Q9"] });
    expect(filter.check({ id: "Q404", explanation: "Invented." })).toEqual({
      accepted: false,
      reason: "not-in-shortlist",
    });
    expect(filter.check({ id: "Q9", explanation: "Seen." })).toEqual({ accepted: false, reason: "already-shown" });
    expect(filter.check({ id: "Q2", explanation: "Good." })).toMatchObject({ accepted: true, position: 0 });
    expect(filter.check({ id: "Q2", explanation: "Again." })).toEqual({ accepted: false, reason: "repeat" });
    expect(filter.check({ id: "Q1", explanation: "Good." })).toMatchObject({ accepted: true, position: 1 });
    expect(filter.count).toBe(2);
  });

  it("refuses a shown film even when it is in the shortlist", () => {
    const filter = new PickFilter({ shortlistIds: ["Q1"], shownIds: ["Q1"] });
    expect(filter.check({ id: "Q1", explanation: "x" })).toMatchObject({ accepted: false, reason: "already-shown" });
  });

  it("accepts at most 5 films", () => {
    const ids = ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"];
    const filter = new PickFilter({ shortlistIds: ids });
    const results = ids.map((id) => filter.check({ id, explanation: "x" }));
    expect(results.filter((r) => r.accepted)).toHaveLength(5);
    expect(results[5]).toEqual({ accepted: false, reason: "limit" });
    expect(filter.full).toBe(true);
  });
});

describe("acceptedPicks", () => {
  it("yields checked picks in order from a mocked AI stream with an invented film and a shown film", async () => {
    const text = chunks(
      '{"id":"Q1","explanation":"First fit."}\n{"id":"Q-invented","expl',
      'anation":"A film that does not exist."}\n',
      '{"id":"Q7","explanation":"Shown before."}\nsome prose\n',
      '{"id":"Q1","explanation":"Repeat."}\n{"id":"Q2","explanation":"Last, no newline."}',
    );
    const discarded: string[] = [];
    const picks = await collect(
      acceptedPicks(text, new PickFilter({ shortlistIds: ["Q1", "Q2", "Q7"], shownIds: ["Q7"] }), (_line, reason) =>
        discarded.push(reason),
      ),
    );
    expect(picks).toEqual([
      { pick: { id: "Q1", explanation: "First fit." }, position: 0 },
      { pick: { id: "Q2", explanation: "Last, no newline." }, position: 1 },
    ]);
    expect(discarded).toEqual(["not-in-shortlist", "already-shown", "repeat"]);
  });

  it("stops reading the stream once 5 films are accepted", async () => {
    let pulled = 0;
    async function* many() {
      for (let i = 1; i <= 8; i++) {
        pulled++;
        yield `{"id":"Q${i}","explanation":"Fit ${i}."}\n`;
      }
    }
    const ids = Array.from({ length: 8 }, (_, i) => `Q${i + 1}`);
    const picks = await collect(acceptedPicks(many(), new PickFilter({ shortlistIds: ids })));
    expect(picks.map((p) => p.pick.id)).toEqual(["Q1", "Q2", "Q3", "Q4", "Q5"]);
    expect(pulled).toBe(5);
  });
});
