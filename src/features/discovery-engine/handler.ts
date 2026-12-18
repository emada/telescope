// POST /api/discover (PLAN D4): validates the request, checks the member, and
// answers with newline-delimited DiscoverEvents as the turn runs.
import {
  DISCOVER_CONTENT_TYPE,
  DiscoverRequestSchema,
  encodeDiscoverEvent,
  type DiscoverEvent,
} from "@/lib/contracts";
import { DISCOVERY_FAILED, startDiscoveryTurn, type DiscoveryDeps } from "./engine";

export type HandlerContext = {
  /** The signed-in member's id, or null. */
  getUserId: () => Promise<string | null>;
  /** The engine's dependencies, acting as the signed-in member. */
  createDeps: () => Promise<DiscoveryDeps>;
};

function jsonError(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}

/** Encodes events as an NDJSON byte stream; stops the turn if the client goes away. */
export function eventsToStream(events: AsyncGenerator<DiscoverEvent>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await events.next();
        if (done) controller.close();
        else controller.enqueue(encoder.encode(encodeDiscoverEvent(value)));
      } catch {
        controller.enqueue(encoder.encode(encodeDiscoverEvent({ type: "error", message: DISCOVERY_FAILED })));
        controller.close();
      }
    },
    async cancel() {
      await events.return(undefined);
    },
  });
}

export async function handleDiscoverRequest(request: Request, context: HandlerContext): Promise<Response> {
  const userId = await context.getUserId();
  if (!userId) return jsonError(401, "Sign in required");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "The request must be JSON.");
  }
  const parsed = DiscoverRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  }

  let start;
  try {
    start = await startDiscoveryTurn(await context.createDeps(), parsed.data);
  } catch (error) {
    console.error("discover: could not start", error instanceof Error ? error.message : error);
    return jsonError(500, DISCOVERY_FAILED);
  }
  if (!start.ok) return jsonError(start.status, start.message);

  return new Response(eventsToStream(start.events), {
    headers: {
      "Content-Type": DISCOVER_CONTENT_TYPE,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
