// Turning Claude's streamed text into checked picks (R3, R4, R5, PLAN D4).
//
// Claude writes one JSON object per line: {"id":"Q123","explanation":"..."}.
// `LineSplitter` cuts the text stream into complete lines; `parsePickLine`
// reads one line; `PickFilter` decides whether a pick may be shown: only a
// film of the shortlist, never a repeat within the turn, never a film already
// shown in the conversation, and at most MAX_FILMS_PER_TURN.
import { MAX_FILMS_PER_TURN } from "@/lib/contracts";

export type RawPick = { id: string; explanation: string };

/** Accumulates text chunks and hands back each complete line. */
export class LineSplitter {
  private buffer = "";

  /** Adds a chunk; returns the lines it completed (without newlines). */
  push(chunk: string): string[] {
    this.buffer += chunk;
    const lines: string[] = [];
    let newline = this.buffer.indexOf("\n");
    while (newline !== -1) {
      lines.push(this.buffer.slice(0, newline));
      this.buffer = this.buffer.slice(newline + 1);
      newline = this.buffer.indexOf("\n");
    }
    return lines;
  }

  /** The last line, when the text ends without a newline. */
  flush(): string[] {
    const rest = this.buffer;
    this.buffer = "";
    return rest.trim() ? [rest] : [];
  }
}

/**
 * Reads one line as a pick, or null when it is not one (prose, a code fence,
 * broken JSON, a missing id or explanation). Never throws.
 */
export function parsePickLine(line: string): RawPick | null {
  let text = line.trim();
  if (!text) return null;
  // Tolerate list markers and trailing commas around an object.
  text = text.replace(/^[-*]\s+/, "").replace(/,\s*$/, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  let value: unknown;
  try {
    value = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id.trim() : typeof record.id === "number" ? String(record.id) : "";
  const explanation = typeof record.explanation === "string" ? record.explanation.trim() : "";
  if (!id || !explanation) return null;
  return { id, explanation };
}

export type PickDecision =
  | { accepted: true; pick: RawPick; position: number }
  | { accepted: false; reason: "not-in-shortlist" | "repeat" | "already-shown" | "limit" };

/** Checks each pick against the shortlist and what the member has already seen. */
export class PickFilter {
  private readonly shortlist: ReadonlySet<string>;
  private readonly shown: ReadonlySet<string>;
  private readonly accepted = new Set<string>();
  private readonly limit: number;

  constructor(options: {
    shortlistIds: Iterable<string>;
    shownIds?: Iterable<string>;
    limit?: number;
  }) {
    this.shortlist = new Set(options.shortlistIds);
    this.shown = new Set(options.shownIds ?? []);
    this.limit = options.limit ?? MAX_FILMS_PER_TURN;
  }

  get count(): number {
    return this.accepted.size;
  }

  get full(): boolean {
    return this.accepted.size >= this.limit;
  }

  check(pick: RawPick): PickDecision {
    if (this.full) return { accepted: false, reason: "limit" };
    if (this.shown.has(pick.id)) return { accepted: false, reason: "already-shown" };
    if (!this.shortlist.has(pick.id)) return { accepted: false, reason: "not-in-shortlist" };
    if (this.accepted.has(pick.id)) return { accepted: false, reason: "repeat" };
    const position = this.accepted.size;
    this.accepted.add(pick.id);
    return { accepted: true, pick, position };
  }
}

/**
 * Splits a text stream into lines and yields only the accepted picks, as soon
 * as each line is complete. Stops reading once the filter is full.
 */
export async function* acceptedPicks(
  text: AsyncIterable<string>,
  filter: PickFilter,
  onDiscard?: (line: string, reason: string) => void,
): AsyncGenerator<{ pick: RawPick; position: number }> {
  const splitter = new LineSplitter();
  const handle = function* (lines: string[]) {
    for (const line of lines) {
      const pick = parsePickLine(line);
      if (!pick) continue;
      const decision = filter.check(pick);
      if (decision.accepted) yield { pick: decision.pick, position: decision.position };
      else onDiscard?.(line, decision.reason);
    }
  };
  for await (const chunk of text) {
    yield* handle(splitter.push(chunk));
    if (filter.full) return;
  }
  yield* handle(splitter.flush());
}
