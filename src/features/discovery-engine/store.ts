// Saving discoveries (R6): conversations, the member's requests and the picks,
// written as they stream. Uses a client acting as the member, so RLS keeps
// every conversation to its owner.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, FilmImage, FilmMatch } from "@/lib/db/types";
import { toPgVector } from "@/lib/embeddings";

export type StoredConversation = {
  id: string;
  /** The member's requests, oldest first. */
  requests: string[];
  /** Films already shown in this conversation, in the order they were shown. */
  shown: { id: string; title: string }[];
};

export interface DiscoveryStore {
  /** Creates a conversation owned by the member; returns its id. */
  createConversation(title: string): Promise<string>;
  /** The member's conversation, or null when it does not exist or is not theirs. */
  loadConversation(id: string): Promise<StoredConversation | null>;
  /** Stores a request; returns the message id. */
  addUserMessage(conversationId: string, content: string): Promise<string>;
  /** Stores one checked pick. */
  addPick(pick: {
    conversationId: string;
    messageId: string;
    filmId: string;
    explanation: string;
    position: number;
  }): Promise<void>;
  /** The nearest films to an embedding, without the excluded ids. */
  matchFilms(embedding: number[], count: number, excludeIds: string[]): Promise<FilmMatch[]>;
}

/** A conversation title from its first request. */
export function conversationTitle(message: string): string {
  const text = message.replace(/\s+/g, " ").trim();
  if (text.length <= 80) return text;
  const cut = text.slice(0, 80);
  const space = cut.lastIndexOf(" ");
  return `${(space > 40 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export function createSupabaseDiscoveryStore(client: SupabaseClient<Database>): DiscoveryStore {
  return {
    async createConversation(title) {
      const { data, error } = await client
        .from("conversations")
        .insert({ title })
        .select("id")
        .single();
      if (error || !data) throw new Error(`Could not save the conversation: ${error?.message ?? "no row"}`);
      return data.id;
    },

    async loadConversation(id) {
      const { data: conversation, error } = await client
        .from("conversations")
        .select("id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(`Could not read the conversation: ${error.message}`);
      if (!conversation) return null;

      const [messages, picks] = await Promise.all([
        client
          .from("messages")
          .select("content, created_at")
          .eq("conversation_id", id)
          .eq("role", "user")
          .order("created_at", { ascending: true }),
        client
          .from("picks")
          .select("film_id, created_at, position, films(title)")
          .eq("conversation_id", id)
          .order("created_at", { ascending: true })
          .order("position", { ascending: true }),
      ]);
      if (messages.error) throw new Error(`Could not read the requests: ${messages.error.message}`);
      if (picks.error) throw new Error(`Could not read the picks: ${picks.error.message}`);

      const seen = new Set<string>();
      const shown: StoredConversation["shown"] = [];
      for (const row of picks.data ?? []) {
        if (seen.has(row.film_id)) continue;
        seen.add(row.film_id);
        const film = row.films as { title: string } | { title: string }[] | null;
        const title = Array.isArray(film) ? film[0]?.title : film?.title;
        shown.push({ id: row.film_id, title: title ?? row.film_id });
      }
      return { id, requests: (messages.data ?? []).map((m) => m.content), shown };
    },

    async addUserMessage(conversationId, content) {
      const { data, error } = await client
        .from("messages")
        .insert({ conversation_id: conversationId, role: "user", content })
        .select("id")
        .single();
      if (error || !data) throw new Error(`Could not save the request: ${error?.message ?? "no row"}`);
      return data.id;
    },

    async addPick({ conversationId, messageId, filmId, explanation, position }) {
      const { error } = await client.from("picks").insert({
        conversation_id: conversationId,
        message_id: messageId,
        film_id: filmId,
        explanation,
        position,
      });
      if (error) throw new Error(`Could not save a pick: ${error.message}`);
    },

    async matchFilms(embedding, count, excludeIds) {
      const { data, error } = await client.rpc("match_films", {
        query_embedding: toPgVector(embedding),
        match_count: count,
        exclude_ids: excludeIds,
      });
      if (error) throw new Error(`Film search failed: ${error.message}`);
      return (data ?? []).map((row) => ({ ...row, image: (row.image as FilmImage | null) ?? null }));
    },
  };
}
