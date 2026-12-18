// Reads stored discoveries for the signed-in member (R6). Takes the Supabase
// client as a parameter: pages pass the request's client, integration tests a
// test member's. Row Level Security keeps every read to the owner's rows.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { toFilmCardData, type FilmCardData } from "@/lib/contracts";
import type { Database, FilmImage } from "@/lib/db/types";
import type { ThreadPick, ThreadTurn } from "./thread-state";

type Client = SupabaseClient<Database>;

const CONVERSATION_SELECT =
  "id, title, created_at, updated_at, messages(id, role, content, created_at), picks(id, message_id, film_id, explanation, position, created_at, films(id, title, year, directors, countries, image))" as const;

type FilmRow = {
  id: string;
  title: string;
  year: number | null;
  directors: string[];
  countries: string[];
  image: unknown;
};
type MessageRow = { id: string; role: string; content: string; created_at: string };
type PickRow = {
  id: string;
  message_id: string | null;
  film_id: string;
  explanation: string;
  position: number;
  created_at: string;
  films: FilmRow | null;
};
type ConversationRow = {
  id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
  messages: MessageRow[] | null;
  picks: PickRow[] | null;
};

export type StoredConversation = {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
  turns: ThreadTurn[];
};

export type DiscoverySummary = {
  id: string;
  /** The first request (or the stored title). */
  title: string;
  createdAt: string;
  updatedAt: string;
  requestCount: number;
  /** The latest request when there is more than one. */
  latestRequest: string | null;
  filmCount: number;
  /** The first films picked, for the strip. */
  films: FilmCardData[];
};

const byTime = <T extends { created_at: string }>(a: T, b: T) => a.created_at.localeCompare(b.created_at);

function asFilmImage(value: unknown): FilmImage | null {
  if (!value || typeof value !== "object") return null;
  const { file, url, page } = value as Record<string, unknown>;
  return typeof file === "string" && typeof url === "string" && typeof page === "string"
    ? { file, url, page }
    : null;
}

function filmCard(row: FilmRow): FilmCardData {
  return toFilmCardData({
    id: row.id,
    title: row.title,
    year: row.year,
    directors: row.directors ?? [],
    countries: row.countries ?? [],
    image: asFilmImage(row.image),
  });
}

/**
 * Groups a conversation's rows into turns: one per user message, with the
 * picks that answered it in arrival order. A pick without its message goes to
 * the latest request made before it.
 */
export function buildTurns(messages: readonly MessageRow[], picks: readonly PickRow[]): ThreadTurn[] {
  const requests = messages.filter((m) => m.role === "user").sort(byTime);
  if (requests.length === 0) return [];
  const turns: ThreadTurn[] = requests.map((m) => ({
    key: m.id,
    request: m.content,
    picks: [],
    status: "done",
  }));
  const index = new Map(requests.map((m, i) => [m.id, i]));
  const sorted = [...picks].sort((a, b) => byTime(a, b) || a.position - b.position);

  for (const pick of sorted) {
    if (!pick.films) continue;
    let at = pick.message_id ? index.get(pick.message_id) : undefined;
    if (at === undefined) {
      at = 0;
      requests.forEach((m, i) => {
        if (m.created_at <= pick.created_at) at = i;
      });
    }
    const turn = turns[at];
    if (turn.picks.some((p) => p.film.id === pick.film_id)) continue;
    const entry: ThreadPick = { film: filmCard(pick.films), explanation: pick.explanation, position: pick.position };
    turn.picks.push(entry);
  }
  return turns;
}

const uuid = z.uuid();

/** One of the member's conversations with its turns, or null when it is not theirs or does not exist. */
export async function loadConversation(client: Client, id: string): Promise<StoredConversation | null> {
  if (!uuid.safeParse(id).success) return null;
  const { data, error } = await client
    .from("conversations")
    .select(CONVERSATION_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`loadConversation: ${error.message}`);
  if (!data) return null;
  const row = data as unknown as ConversationRow;
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    turns: buildTurns(row.messages ?? [], row.picks ?? []),
  };
}

/** The member's conversations, most recently active first. */
export async function listDiscoveries(client: Client, userId: string): Promise<DiscoverySummary[]> {
  const { data, error } = await client
    .from("conversations")
    .select(CONVERSATION_SELECT)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`listDiscoveries: ${error.message}`);

  return (data as unknown as ConversationRow[]).map((row) => {
    const turns = buildTurns(row.messages ?? [], row.picks ?? []);
    const films = turns.flatMap((turn) => turn.picks.map((pick) => pick.film));
    const first = turns[0]?.request ?? "";
    return {
      id: row.id,
      title: row.title?.trim() || first || "Untitled discovery",
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      requestCount: turns.length,
      latestRequest: turns.length > 1 ? turns[turns.length - 1].request : null,
      filmCount: films.length,
      films: films.slice(0, 5),
    };
  });
}
