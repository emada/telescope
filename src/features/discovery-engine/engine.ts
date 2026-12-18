// One discovery turn (R3, R4, R5, R6; PLAN D4):
//   1. find or create the conversation and store the request (so it is saved
//      even if the AI fails),
//   2. embed every request of the conversation and shortlist the 16 nearest
//      films not yet shown (match_films),
//   3. stream Claude's picks, check each completed line against the shortlist,
//      store it and send it as a `film` event.
import { toFilmCardData, type DiscoverEvent } from "@/lib/contracts";
import type { FilmMatch } from "@/lib/db/types";
import { acceptedPicks, PickFilter } from "./picks";
import { buildUserPrompt, conversationSearchText, SHORTLIST_SIZE, SYSTEM_PROMPT } from "./prompt";
import { conversationTitle, type DiscoveryStore } from "./store";
import type { TextStreamer } from "./claude";

export type DiscoveryDeps = {
  store: DiscoveryStore;
  embed: (text: string) => Promise<number[]>;
  streamText: TextStreamer;
  log?: (message: string, detail?: unknown) => void;
};

export type TurnInput = { message: string; conversationId?: string };

export type TurnStart =
  | { ok: true; conversationId: string; events: AsyncGenerator<DiscoverEvent> }
  | { ok: false; status: 404; message: string };

export const CONVERSATION_NOT_FOUND = "This discovery was not found.";
export const DISCOVERY_FAILED = "The discovery could not be completed. Please try again.";

/**
 * Prepares a turn: checks the conversation (404 when it is not the member's),
 * creates it when new, and stores the request. Errors here throw: nothing has
 * been sent yet, so the caller answers with a plain error.
 */
export async function startDiscoveryTurn(deps: DiscoveryDeps, input: TurnInput): Promise<TurnStart> {
  const { store } = deps;
  let conversationId: string;
  let requests: string[];
  let shown: { id: string; title: string }[];

  if (input.conversationId) {
    const stored = await store.loadConversation(input.conversationId);
    if (!stored) return { ok: false, status: 404, message: CONVERSATION_NOT_FOUND };
    conversationId = stored.id;
    requests = [...stored.requests, input.message];
    shown = stored.shown;
  } else {
    conversationId = await store.createConversation(conversationTitle(input.message));
    requests = [input.message];
    shown = [];
  }

  const messageId = await store.addUserMessage(conversationId, input.message);
  return {
    ok: true,
    conversationId,
    events: runTurn(deps, { conversationId, messageId, requests, shown }),
  };
}

async function* runTurn(
  deps: DiscoveryDeps,
  turn: { conversationId: string; messageId: string; requests: string[]; shown: { id: string; title: string }[] },
): AsyncGenerator<DiscoverEvent> {
  const { store, embed, streamText, log } = deps;
  yield { type: "conversation", conversationId: turn.conversationId };

  try {
    const shownIds = turn.shown.map((film) => film.id);
    const embedding = await embed(conversationSearchText(turn.requests));
    const shortlist = await store.matchFilms(embedding, SHORTLIST_SIZE, shownIds);
    const byId = new Map<string, FilmMatch>(shortlist.map((film) => [film.id, film]));

    if (shortlist.length > 0) {
      const filter = new PickFilter({ shortlistIds: byId.keys(), shownIds });
      const text = streamText({
        system: SYSTEM_PROMPT,
        user: buildUserPrompt({
          requests: turn.requests,
          candidates: shortlist,
          shownTitles: turn.shown.map((film) => film.title),
        }),
      });
      const onDiscard = (line: string, reason: string) =>
        log?.(`discovery: discarded a pick (${reason})`, line.slice(0, 200));

      for await (const { pick, position } of acceptedPicks(text, filter, onDiscard)) {
        const film = byId.get(pick.id)!;
        await store.addPick({
          conversationId: turn.conversationId,
          messageId: turn.messageId,
          filmId: film.id,
          explanation: pick.explanation,
          position,
        });
        yield { type: "film", film: toFilmCardData(film), explanation: pick.explanation, position };
      }
    }
    yield { type: "done" };
  } catch (error) {
    log?.("discovery: turn failed", error instanceof Error ? error.message : String(error));
    yield { type: "error", message: DISCOVERY_FAILED };
  }
}
