import { describe, expect, it } from "vitest";
import { buildTurns } from "./queries";

const film = (id: string, title: string) => ({
  id,
  title,
  year: 2000,
  directors: ["A Director"],
  countries: ["France"],
  image: null,
});

describe("buildTurns", () => {
  it("groups picks under the request they answer, in arrival order, skipping assistant messages", () => {
    const messages = [
      { id: "m2", role: "user", content: "More European", created_at: "2026-12-18T10:05:00Z" },
      { id: "a1", role: "assistant", content: "", created_at: "2026-12-18T10:01:00Z" },
      { id: "m1", role: "user", content: "Quiet films", created_at: "2026-12-18T10:00:00Z" },
    ];
    const picks = [
      { id: "p3", message_id: "m2", film_id: "f3", explanation: "Three", position: 0, created_at: "2026-12-18T10:05:10Z", films: film("f3", "Third") },
      { id: "p2", message_id: "m1", film_id: "f2", explanation: "Two", position: 1, created_at: "2026-12-18T10:00:10Z", films: film("f2", "Second") },
      { id: "p1", message_id: "m1", film_id: "f1", explanation: "One", position: 0, created_at: "2026-12-18T10:00:10Z", films: film("f1", "First") },
      // No message id: belongs to the latest request made before it.
      { id: "p4", message_id: null, film_id: "f4", explanation: "Four", position: 1, created_at: "2026-12-18T10:05:20Z", films: film("f4", "Fourth") },
    ];
    const turns = buildTurns(messages, picks);
    expect(turns.map((t) => t.request)).toEqual(["Quiet films", "More European"]);
    expect(turns[0].picks.map((p) => [p.film.title, p.explanation])).toEqual([
      ["First", "One"],
      ["Second", "Two"],
    ]);
    expect(turns[1].picks.map((p) => p.film.id)).toEqual(["f3", "f4"]);
    expect(turns.every((t) => t.status === "done")).toBe(true);
  });
});
