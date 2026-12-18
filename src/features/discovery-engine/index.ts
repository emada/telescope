// The discovery engine behind POST /api/discover. Server only.
import { getSessionUser } from "@/features/auth/session";
import { createClient } from "@/lib/db/server";
import { embedText } from "@/lib/embeddings";
import { createClaudeStreamer } from "./claude";
import type { DiscoveryDeps } from "./engine";
import { handleDiscoverRequest } from "./handler";
import { createSupabaseDiscoveryStore } from "./store";

export { startDiscoveryTurn, CONVERSATION_NOT_FOUND, DISCOVERY_FAILED } from "./engine";
export type { DiscoveryDeps, TurnInput, TurnStart } from "./engine";
export { handleDiscoverRequest, eventsToStream } from "./handler";
export { createSupabaseDiscoveryStore, conversationTitle } from "./store";
export type { DiscoveryStore, StoredConversation } from "./store";
export { createClaudeStreamer, CLAUDE_MODEL } from "./claude";

/** The engine's real dependencies, acting as the signed-in member (RLS applies). */
export async function createMemberDiscoveryDeps(): Promise<DiscoveryDeps> {
  const client = await createClient();
  return {
    store: createSupabaseDiscoveryStore(client),
    embed: (text) => embedText(text, "query"),
    streamText: createClaudeStreamer(),
    log: (message, detail) => console.warn(message, detail ?? ""),
  };
}

/** POST /api/discover for the signed-in member. */
export function discoverRoute(request: Request): Promise<Response> {
  return handleDiscoverRequest(request, {
    getUserId: async () => (await getSessionUser())?.id ?? null,
    createDeps: createMemberDiscoveryDeps,
  });
}
