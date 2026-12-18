// The state of one discovery thread on screen: its turns (a request and the
// films that answered it) and the conversation id once the server gives one.
// Pure, so the arrival order and failure handling are tested without a DOM.
import type { DiscoverEvent, FilmCardData } from "@/lib/contracts";

export type ThreadPick = {
  film: FilmCardData;
  explanation: string;
  position: number;
};

export type TurnStatus = "loading" | "streaming" | "done" | "error";

export type ThreadTurn = {
  /** Stable key on screen. */
  key: string;
  request: string;
  picks: ThreadPick[];
  status: TurnStatus;
  /** Set when status is "error". */
  error?: string;
};

export type ThreadState = {
  conversationId: string | null;
  turns: ThreadTurn[];
};

export type ThreadAction =
  | { type: "start"; key: string; request: string }
  | { type: "event"; key: string; event: DiscoverEvent }
  | { type: "fail"; key: string; message: string }
  /** Drops a failed turn so it can be sent again. */
  | { type: "discard"; key: string }
  /** A new, empty discovery. */
  | { type: "reset" };

export function initialThreadState(
  conversationId: string | null = null,
  turns: ThreadTurn[] = [],
): ThreadState {
  return { conversationId, turns };
}

/** True while a turn is still waiting for films or its end. */
export function isBusy(state: ThreadState): boolean {
  return state.turns.some((turn) => turn.status === "loading" || turn.status === "streaming");
}

/** Every film id shown so far in the thread, in order, without repeats. */
export function shownFilmIds(state: ThreadState): string[] {
  return [...new Set(state.turns.flatMap((turn) => turn.picks.map((pick) => pick.film.id)))];
}

function updateTurn(state: ThreadState, key: string, update: (turn: ThreadTurn) => ThreadTurn): ThreadState {
  let changed = false;
  const turns = state.turns.map((turn) => {
    if (turn.key !== key) return turn;
    changed = true;
    return update(turn);
  });
  return changed ? { ...state, turns } : state;
}

const finished = (turn: ThreadTurn) => turn.status === "done" || turn.status === "error";

export function threadReducer(state: ThreadState, action: ThreadAction): ThreadState {
  switch (action.type) {
    case "start":
      return {
        ...state,
        turns: [...state.turns, { key: action.key, request: action.request, picks: [], status: "loading" }],
      };

    case "fail":
      return updateTurn(state, action.key, (turn) =>
        finished(turn) ? turn : { ...turn, status: "error", error: action.message },
      );

    case "reset":
      return initialThreadState();

    case "discard":
      return { ...state, turns: state.turns.filter((turn) => turn.key !== action.key) };

    case "event": {
      const { event } = action;
      switch (event.type) {
        case "conversation":
          return state.conversationId === event.conversationId
            ? state
            : { ...state, conversationId: event.conversationId };
        case "film":
          return updateTurn(state, action.key, (turn) => {
            if (finished(turn)) return turn;
            // The engine never repeats a film; the screen guards against it anyway.
            if (turn.picks.some((pick) => pick.film.id === event.film.id)) return turn;
            return {
              ...turn,
              status: "streaming",
              picks: [...turn.picks, { film: event.film, explanation: event.explanation, position: event.position }],
            };
          });
        case "done":
          return updateTurn(state, action.key, (turn) => (finished(turn) ? turn : { ...turn, status: "done" }));
        case "error":
          return updateTurn(state, action.key, (turn) =>
            finished(turn) ? turn : { ...turn, status: "error", error: event.message },
          );
      }
    }
  }
}
