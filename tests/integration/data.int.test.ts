// w0-data acceptance, live against the hosted Supabase project and Voyage:
// the catalogue is loaded and embedded, match_films answers the demo request,
// Explore is seeded, and RLS keeps anonymous visitors and other members out.
import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import seed from "../../data/seed/collections.json";
import { createAdminClient } from "@/lib/db/admin";
import type { Database } from "@/lib/db/database.types";
import { embedText, toPgVector } from "@/lib/embeddings";

const DEMO_REQUEST =
  "Films about people who abandon conventional lives to pursue something meaningful. Philosophical rather than motivational, preferably lesser-known films.";

type Client = SupabaseClient<Database>;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const admin = createAdminClient();
const anon: Client = createClient<Database>(url, anonKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const createdUserIds: string[] = [];

async function signedInMember(displayName: string): Promise<{ id: string; client: Client }> {
  const email = `w0-data-${crypto.randomUUID()}@example.com`;
  const password = crypto.randomBytes(18).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (error) throw error;
  createdUserIds.push(data.user.id);
  const client = createClient<Database>(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}

let alice: { id: string; client: Client };
let bob: { id: string; client: Client };
let demoEmbedding: string;

beforeAll(async () => {
  [alice, bob] = await Promise.all([
    signedInMember("W0 Test Alice"),
    signedInMember("W0 Test Bob"),
  ]);
  demoEmbedding = toPgVector(await embedText(DEMO_REQUEST));
});

afterAll(async () => {
  // Profiles, collections, conversations and their rows cascade from the user.
  for (const id of createdUserIds) await admin.auth.admin.deleteUser(id);
});

describe("catalogue", () => {
  it("holds 100 films, every one with a 1024-dimension embedding", async () => {
    const { count: total } = await admin.from("films").select("id", { count: "exact", head: true });
    const { count: embedded } = await admin
      .from("films")
      .select("id", { count: "exact", head: true })
      .not("embedding", "is", null);
    expect(total).toBe(100);
    expect(embedded).toBe(100);

    const { data } = await admin.from("films").select("embedding").limit(1).single();
    expect(JSON.parse(data!.embedding as string)).toHaveLength(1024);
  });

  it("gives each new member a profile with their display name", async () => {
    const { data } = await alice.client.from("profiles").select("display_name").eq("id", alice.id).single();
    expect(data?.display_name).toBe("W0 Test Alice");
  });
});

describe("match_films", () => {
  it("returns a ranked shortlist of catalogue films for the demo request", async () => {
    const { data, error } = await alice.client.rpc("match_films", {
      query_embedding: demoEmbedding,
      match_count: 16,
    });
    expect(error).toBeNull();
    expect(data).toHaveLength(16);
    const sims = data!.map((r) => r.similarity);
    expect([...sims].sort((a, b) => b - a)).toEqual(sims);
    for (const film of data!) {
      expect(film.id).toMatch(/^Q\d+$/);
      expect(film.title.length).toBeGreaterThan(0);
      expect(film.text_content.length).toBeGreaterThan(0);
    }
  });

  it("leaves out films already shown", async () => {
    const { data: first } = await alice.client.rpc("match_films", {
      query_embedding: demoEmbedding,
      match_count: 5,
    });
    const shown = first!.map((f) => f.id);
    const { data: next, error } = await alice.client.rpc("match_films", {
      query_embedding: demoEmbedding,
      match_count: 16,
      exclude_ids: shown,
    });
    expect(error).toBeNull();
    expect(next).toHaveLength(16);
    expect(next!.some((f) => shown.includes(f.id))).toBe(false);
  });
});

describe("seeded collections (Explore)", () => {
  it("shows 3 published collections from 2 curators, with their films and notes", async () => {
    const titles = seed.collections.map((c) => c.title);
    const { data, error } = await alice.client
      .from("collections")
      .select("id, title, is_public, published_at, user_id, profiles(display_name), collection_films(film_id, note, position)")
      .eq("is_public", true)
      .in("title", titles)
      .order("published_at", { ascending: false });
    expect(error).toBeNull();
    expect(data).toHaveLength(3);
    expect(new Set(data!.map((c) => c.user_id)).size).toBe(2);
    expect(new Set(data!.map((c) => c.profiles?.display_name))).toEqual(
      new Set(seed.curators.map((c) => c.display_name)),
    );
    for (const collection of data!) {
      expect(collection.published_at).not.toBeNull();
      expect(collection.collection_films.length).toBeGreaterThanOrEqual(3);
      for (const film of collection.collection_films) expect(film.note.length).toBeGreaterThan(0);
    }
  });
});

describe("row level security", () => {
  it("lets an anonymous client read nothing", async () => {
    for (const table of ["films", "profiles", "collections", "collection_films", "conversations", "messages", "picks"] as const) {
      const { data } = await anon.from(table).select("*").limit(5);
      expect(data ?? [], table).toHaveLength(0);
    }
    const { data } = await anon.rpc("match_films", { query_embedding: demoEmbedding, match_count: 5 });
    expect(data ?? []).toHaveLength(0);
  });

  it("does not let a member change the catalogue or another member's collection", async () => {
    const { error: insertError } = await alice.client.from("films").insert({ id: "Q0", title: "Fake" });
    expect(insertError).not.toBeNull();

    const { data: seeded } = await admin
      .from("collections")
      .select("id, title")
      .eq("title", seed.collections[0].title)
      .single();
    await alice.client.from("collections").update({ title: "Hijacked" }).eq("id", seeded!.id);
    await alice.client.from("collection_films").delete().eq("collection_id", seeded!.id);
    await alice.client.from("collections").delete().eq("id", seeded!.id);

    const { data: after } = await admin
      .from("collections")
      .select("title, collection_films(film_id)")
      .eq("id", seeded!.id)
      .single();
    expect(after?.title).toBe(seeded!.title);
    expect(after?.collection_films.length).toBe(seed.collections[0].films.length);
  });

  it("keeps a private collection visible to its owner only, and published_at follows publishing", async () => {
    const { data: created, error } = await alice.client
      .from("collections")
      .insert({ title: "Alice's private list" })
      .select("id, user_id, is_public, published_at")
      .single();
    expect(error).toBeNull();
    expect(created).toMatchObject({ user_id: alice.id, is_public: false, published_at: null });
    const { error: filmError } = await alice.client
      .from("collection_films")
      .insert({ collection_id: created!.id, film_id: "Q2298257", note: "Mine" });
    expect(filmError).toBeNull();

    const hidden = await bob.client.from("collections").select("id").eq("id", created!.id);
    expect(hidden.data).toHaveLength(0);
    const hiddenFilms = await bob.client.from("collection_films").select("film_id").eq("collection_id", created!.id);
    expect(hiddenFilms.data).toHaveLength(0);
    const { error: bobInsert } = await bob.client
      .from("collection_films")
      .insert({ collection_id: created!.id, film_id: "Q381528", note: "Not mine" });
    expect(bobInsert).not.toBeNull();

    await alice.client.from("collections").update({ is_public: true }).eq("id", created!.id);
    const { data: explore } = await bob.client
      .from("collections")
      .select("id, published_at")
      .eq("is_public", true)
      .order("published_at", { ascending: false })
      .limit(1);
    expect(explore?.[0]?.id).toBe(created!.id);
    expect(explore?.[0]?.published_at).not.toBeNull();

    await alice.client.from("collections").update({ is_public: false }).eq("id", created!.id);
    const gone = await bob.client.from("collections").select("id").eq("id", created!.id);
    expect(gone.data).toHaveLength(0);
    const { data: own } = await alice.client.from("collections").select("published_at").eq("id", created!.id).single();
    expect(own?.published_at).toBeNull();
  });

  it("keeps conversations, messages and picks to their owner", async () => {
    const { data: convo, error } = await alice.client
      .from("conversations")
      .insert({ title: "Test discovery" })
      .select("id, user_id")
      .single();
    expect(error).toBeNull();
    expect(convo!.user_id).toBe(alice.id);
    const { data: message } = await alice.client
      .from("messages")
      .insert({ conversation_id: convo!.id, role: "user", content: DEMO_REQUEST })
      .select("id")
      .single();
    const { error: pickError } = await alice.client.from("picks").insert({
      conversation_id: convo!.id,
      message_id: message!.id,
      film_id: "Q2298257",
      explanation: "Fits the request.",
      position: 0,
    });
    expect(pickError).toBeNull();

    const bobConvos = await bob.client.from("conversations").select("id").eq("id", convo!.id);
    expect(bobConvos.data).toHaveLength(0);
    const bobMessages = await bob.client.from("messages").select("id").eq("conversation_id", convo!.id);
    expect(bobMessages.data).toHaveLength(0);
    const bobPicks = await bob.client.from("picks").select("id").eq("conversation_id", convo!.id);
    expect(bobPicks.data).toHaveLength(0);
    // The owner still sees their own rows.
    const ownPicks = await alice.client.from("picks").select("id").eq("conversation_id", convo!.id);
    expect(ownPicks.data).toHaveLength(1);
    const { error: bobMessage } = await bob.client
      .from("messages")
      .insert({ conversation_id: convo!.id, role: "user", content: "intrusion" });
    expect(bobMessage).not.toBeNull();
  });
});
