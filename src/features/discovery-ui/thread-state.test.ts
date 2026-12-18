import { describe, expect, it } from "vitest";
import { FIXTURE_CONVERSATION_ID, FIXTURE_FILMS, discoverFixtureEvents } from "@/lib/contracts";
import { initialThreadState, isBusy, shownFilmIds, threadReducer, type ThreadState } from "./thread-state";

const run = (state: ThreadState, key: string, events = discoverFixtureEvents()) =>
  events.reduce((s, event) => threadReducer(s, { type: "event", key, event }), state);

describe("threadReducer", () => {
  it("adds films to the turn in arrival order and ends on done", () => {
    let state = threadReducer(initialThreadState(), { type: "start", key: "a", request: "Quiet films" });
    expect(state.turns[0].status).toBe("loading");
    expect(isBusy(state)).toBe(true);

    const [conversation, first, second] = discoverFixtureEvents();
    state = run(state, "a", [conversation, first]);
    expect(state.conversationId).toBe(FIXTURE_CONVERSATION_ID);
    expect(state.turns[0].status).toBe("streaming");
    expect(state.turns[0].picks.map((p) => p.film.title)).toEqual(["Vagabond"]);

    state = run(state, "a", [second]);
    expect(state.turns[0].picks.map((p) => p.film.title)).toEqual(["Vagabond", "The Woman in the Dunes"]);

    state = run(state, "a", discoverFixtureEvents().slice(3));
    expect(state.turns[0].status).toBe("done");
    expect(isBusy(state)).toBe(false);
    expect(shownFilmIds(state)).toEqual(FIXTURE_FILMS.map((f) => f.film.id));
  });

  it("keeps the films that arrived before an error and shows its message", () => {
    let state = threadReducer(initialThreadState(), { type: "start", key: "a", request: "x" });
    const [conversation, first] = discoverFixtureEvents();
    state = run(state, "a", [conversation, first, { type: "error", message: "Claude is busy" }]);
    expect(state.turns[0]).toMatchObject({ status: "error", error: "Claude is busy" });
    expect(state.turns[0].picks).toHaveLength(1);
    // Nothing more lands on a finished turn.
    state = run(state, "a", [FIXTURE_FILMS[2], { type: "done" }]);
    expect(state.turns[0].status).toBe("error");
    expect(state.turns[0].picks).toHaveLength(1);
  });

  it("ignores a repeated film, and discards a failed turn for a retry", () => {
    let state = threadReducer(initialThreadState("c"), { type: "start", key: "a", request: "x" });
    state = run(state, "a", [FIXTURE_FILMS[0], FIXTURE_FILMS[0]]);
    expect(state.turns[0].picks).toHaveLength(1);
    state = threadReducer(state, { type: "fail", key: "a", message: "offline" });
    state = threadReducer(state, { type: "discard", key: "a" });
    expect(state.turns).toEqual([]);
    expect(state.conversationId).toBe("c");
    expect(threadReducer(state, { type: "reset" })).toEqual(initialThreadState());
  });
});
