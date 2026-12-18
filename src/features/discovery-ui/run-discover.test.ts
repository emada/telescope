import { describe, expect, it, vi } from "vitest";
import {
  DISCOVER_API_PATH,
  FIXTURE_FILMS,
  discoverFixtureResponse,
  type DiscoverEvent,
} from "@/lib/contracts";
import { NETWORK_ERROR_MESSAGE, SIGNED_OUT_MESSAGE, runDiscoverTurn } from "./run-discover";

async function collect(fetchImpl: (input: string, init: RequestInit) => Promise<Response>) {
  const events: DiscoverEvent[] = [];
  await runDiscoverTurn({ message: "Quiet films", conversationId: undefined }, (e) => events.push(e), {
    fetch: fetchImpl,
  });
  return events;
}

describe("runDiscoverTurn", () => {
  it("posts the request and passes every event on in arrival order", async () => {
    const fetchImpl = vi.fn(async () => discoverFixtureResponse({ delayMs: 2 }));
    const events = await collect(fetchImpl);
    expect(fetchImpl).toHaveBeenCalledWith(
      DISCOVER_API_PATH,
      expect.objectContaining({ method: "POST", body: JSON.stringify({ message: "Quiet films" }) }),
    );
    expect(events.map((e) => e.type)).toEqual(["conversation", "film", "film", "film", "film", "done"]);
    expect(events.filter((e) => e.type === "film").map((e) => e.film.id)).toEqual(
      FIXTURE_FILMS.map((f) => f.film.id),
    );
  });

  it("ends with the stream's error event after the films that arrived", async () => {
    const events = await collect(async () =>
      discoverFixtureResponse({ errorMessage: "Claude is busy", failAfterFilms: 2 }),
    );
    expect(events.map((e) => e.type)).toEqual(["conversation", "film", "film", "error"]);
    expect(events.at(-1)).toEqual({ type: "error", message: "Claude is busy" });
  });

  it("turns a refused request or a network failure into one error event", async () => {
    expect(await collect(async () => new Response("", { status: 401 }))).toEqual([
      { type: "error", message: SIGNED_OUT_MESSAGE },
    ]);
    expect(
      await collect(async () => Response.json({ error: "Describe what you would like to watch." }, { status: 400 })),
    ).toEqual([{ type: "error", message: "Describe what you would like to watch." }]);
    expect(
      await collect(async () => {
        throw new TypeError("Failed to fetch");
      }),
    ).toEqual([{ type: "error", message: NETWORK_ERROR_MESSAGE }]);
  });
});
