// The streamed contract of POST /api/discover (PLAN D4).
//
// Request: JSON `DiscoverRequest`. Response: `application/x-ndjson`, one
// `DiscoverEvent` per line, in this order:
//   conversation  once, first: the id of the (new or continued) conversation
//   film          0–5 times, as each pick is checked, `position` from 0
//   done          once, last, on success
//   error         instead of `done` when the turn fails (the stream then ends)
import { z } from "zod";
import { FilmCardDataSchema } from "./film";

export const DISCOVER_CONTENT_TYPE = "application/x-ndjson";

/** The most films one turn may send. */
export const MAX_FILMS_PER_TURN = 5;

export const DiscoverRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Describe what you would like to watch.")
    .max(2000, "Keep the request under 2000 characters."),
  /** Continue this conversation; omit to start a new one. */
  conversationId: z.uuid().optional(),
});
export type DiscoverRequest = z.infer<typeof DiscoverRequestSchema>;

export const ConversationEventSchema = z.object({
  type: z.literal("conversation"),
  conversationId: z.uuid(),
});

export const FilmEventSchema = z.object({
  type: z.literal("film"),
  film: FilmCardDataSchema,
  explanation: z.string().trim().min(1),
  /** Order within this turn, from 0. */
  position: z.number().int().min(0),
});

export const DoneEventSchema = z.object({ type: z.literal("done") });

export const ErrorEventSchema = z.object({
  type: z.literal("error"),
  message: z.string().min(1),
});

export const DiscoverEventSchema = z.discriminatedUnion("type", [
  ConversationEventSchema,
  FilmEventSchema,
  DoneEventSchema,
  ErrorEventSchema,
]);

export type DiscoverEvent = z.infer<typeof DiscoverEventSchema>;
export type ConversationEvent = z.infer<typeof ConversationEventSchema>;
export type FilmEvent = z.infer<typeof FilmEventSchema>;
export type DoneEvent = z.infer<typeof DoneEventSchema>;
export type DiscoverErrorEvent = z.infer<typeof ErrorEventSchema>;

export type ParsedLine =
  | { ok: true; event: DiscoverEvent }
  | { ok: false; error: string };

/** Parses one NDJSON line into a DiscoverEvent. Never throws. */
export function parseDiscoverLine(line: string): ParsedLine {
  const text = line.trim();
  if (!text) return { ok: false, error: "Empty line." };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, error: "Not JSON." };
  }
  const result = DiscoverEventSchema.safeParse(value);
  if (!result.success) {
    return { ok: false, error: `Not a discover event: ${result.error.issues[0]?.message ?? "invalid"}` };
  }
  return { ok: true, event: result.data };
}

/** One event as an NDJSON line (with its trailing newline). Validates first. */
export function encodeDiscoverEvent(event: DiscoverEvent): string {
  return `${JSON.stringify(DiscoverEventSchema.parse(event))}\n`;
}

/** The message shown when the stream itself is unreadable. */
export const UNREADABLE_STREAM_MESSAGE =
  "The discovery answer could not be read. Please try again.";

/**
 * Reads a Response body of NDJSON into events, in arrival order. An unreadable
 * line yields one `error` event and ends the reading; so does a stream that
 * stops without `done` or `error`.
 */
export async function* readDiscoverStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<DiscoverEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  const handle = (line: string): DiscoverEvent | null | "stop" => {
    if (!line.trim()) return null;
    const parsed = parseDiscoverLine(line);
    if (!parsed.ok) return "stop";
    return parsed.event;
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (value) buffer += decoder.decode(value, { stream: !done });
      if (done) buffer += decoder.decode();

      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        const event = handle(line);
        if (event === "stop") {
          yield { type: "error", message: UNREADABLE_STREAM_MESSAGE };
          return;
        }
        if (event) {
          yield event;
          if (event.type === "done" || event.type === "error") {
            finished = true;
            return;
          }
        }
        newline = buffer.indexOf("\n");
      }

      if (done) break;
    }

    // A last line without a trailing newline.
    const event = handle(buffer);
    if (event === "stop") {
      yield { type: "error", message: UNREADABLE_STREAM_MESSAGE };
      return;
    }
    if (event) {
      yield event;
      if (event.type === "done" || event.type === "error") finished = true;
    }
    if (!finished) {
      yield { type: "error", message: "The discovery stopped before it finished. Please try again." };
    }
  } finally {
    reader.releaseLock();
    if (!finished) await body.cancel().catch(() => undefined);
  }
}
