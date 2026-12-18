// Sends one discovery request to POST /api/discover and hands each streamed
// event to `onEvent` in arrival order (PLAN D4). Every failure (network, a
// refused request, an unreadable stream) ends in exactly one `error` event,
// so the screen always leaves its loading state.
import {
  DISCOVER_API_PATH,
  readDiscoverStream,
  type DiscoverEvent,
  type DiscoverRequest,
} from "@/lib/contracts";

export const NETWORK_ERROR_MESSAGE =
  "TeleScope couldn't reach the discovery service. Check your connection and try again.";
export const SIGNED_OUT_MESSAGE = "Your session has ended. Sign in again to continue.";
export const REFUSED_MESSAGE = "TeleScope couldn't start this discovery. Please try again.";

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

async function refusalMessage(response: Response): Promise<string> {
  if (response.status === 401) return SIGNED_OUT_MESSAGE;
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object") {
      const { error, message } = body as { error?: unknown; message?: unknown };
      const text = typeof message === "string" ? message : typeof error === "string" ? error : null;
      if (text?.trim()) return text.trim();
    }
  } catch {
    // Not JSON: fall through to the generic message.
  }
  return REFUSED_MESSAGE;
}

/**
 * Runs one turn. Resolves when the stream has ended; the last event passed to
 * `onEvent` is always `done` or `error`.
 */
export async function runDiscoverTurn(
  request: DiscoverRequest,
  onEvent: (event: DiscoverEvent) => void,
  options: { fetch?: Fetch; signal?: AbortSignal } = {},
): Promise<void> {
  const doFetch: Fetch = options.fetch ?? ((input, init) => fetch(input, init));
  let response: Response;
  try {
    response = await doFetch(DISCOVER_API_PATH, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify(request),
      signal: options.signal,
    });
  } catch {
    if (options.signal?.aborted) return;
    onEvent({ type: "error", message: NETWORK_ERROR_MESSAGE });
    return;
  }

  if (!response.ok || !response.body) {
    onEvent({ type: "error", message: response.ok ? REFUSED_MESSAGE : await refusalMessage(response) });
    return;
  }

  try {
    for await (const event of readDiscoverStream(response.body)) {
      onEvent(event);
      if (event.type === "done" || event.type === "error") return;
    }
  } catch {
    if (options.signal?.aborted) return;
    onEvent({ type: "error", message: NETWORK_ERROR_MESSAGE });
  }
}
