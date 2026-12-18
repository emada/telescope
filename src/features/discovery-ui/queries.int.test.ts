// Live: a stored conversation is listed newest first and reopens with its
// requests, films and explanations (R6); another member cannot read it.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FIXTURE_FILMS } from "@/lib/contracts";
import { cleanupTestUsers, createTestUser, type TestUser } from "@/lib/testing";
import { listDiscoveries, loadConversation } from "./queries";

let alice: TestUser;
let bob: TestUser;

async function storeConversation(
  user: TestUser,
  turns: { request: string; picks: { filmId: string; explanation: string }[] }[],
): Promise<string> {
  const { data: conversation, error } = await user.client
    .from("conversations")
    .insert({ user_id: user.id })
    .select("id")
    .single();
  if (error || !conversation) throw new Error(`conversation: ${error?.message}`);

  for (const turn of turns) {
    const { data: message, error: messageError } = await user.client
      .from("messages")
      .insert({ conversation_id: conversation.id, role: "user", content: turn.request })
      .select("id")
      .single();
    if (messageError || !message) throw new Error(`message: ${messageError?.message}`);
    for (const [position, pick] of turn.picks.entries()) {
      const { error: pickError } = await user.client.from("picks").insert({
        conversation_id: conversation.id,
        message_id: message.id,
        film_id: pick.filmId,
        explanation: pick.explanation,
        position,
      });
      if (pickError) throw new Error(`pick: ${pickError.message}`);
    }
    // Distinct timestamps keep the order unambiguous.
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return conversation.id;
}

const [vagabond, dunes, oldJoy] = FIXTURE_FILMS;

beforeAll(async () => {
  alice = await createTestUser({ displayName: "Alice Discovery", emailPrefix: "disc-ui" });
  bob = await createTestUser({ displayName: "Bob Discovery", emailPrefix: "disc-ui" });
});

afterAll(cleanupTestUsers);

describe("stored discoveries", () => {
  let older: string;
  let newer: string;

  beforeAll(async () => {
    older = await storeConversation(alice, [
      { request: "Something about the sea", picks: [{ filmId: oldJoy.film.id, explanation: "Calm water." }] },
    ]);
    newer = await storeConversation(alice, [
      {
        request: "Films about leaving conventional lives",
        picks: [
          { filmId: vagabond.film.id, explanation: vagabond.explanation },
          { filmId: dunes.film.id, explanation: dunes.explanation },
        ],
      },
      {
        request: "More introspective, preferably European",
        picks: [{ filmId: oldJoy.film.id, explanation: "Quiet and inward." }],
      },
    ]);
  });

  it("lists the member's conversations newest first with counts and films", async () => {
    const list = await listDiscoveries(alice.client, alice.id);
    expect(list.map((d) => d.id)).toEqual([newer, older]);
    expect(list[0]).toMatchObject({
      title: "Films about leaving conventional lives",
      requestCount: 2,
      latestRequest: "More introspective, preferably European",
      filmCount: 3,
    });
    expect(list[0].films.map((f) => f.title)).toEqual([vagabond.film.title, dunes.film.title, oldJoy.film.title]);
  });

  it("reopens a conversation with its requests, films and explanations", async () => {
    const conversation = await loadConversation(alice.client, newer);
    expect(conversation?.turns.map((t) => t.request)).toEqual([
      "Films about leaving conventional lives",
      "More introspective, preferably European",
    ]);
    expect(conversation?.turns[0].picks.map((p) => [p.film.id, p.explanation])).toEqual([
      [vagabond.film.id, vagabond.explanation],
      [dunes.film.id, dunes.explanation],
    ]);
    const first = conversation?.turns[0].picks[0].film;
    expect(first).toMatchObject({ title: "Vagabond", year: 1985, directors: ["Agnès Varda"] });
    expect(conversation?.turns[1].picks.map((p) => p.film.title)).toEqual([oldJoy.film.title]);
  });

  it("hides one member's discoveries from another", async () => {
    expect(await loadConversation(bob.client, newer)).toBeNull();
    expect(await listDiscoveries(bob.client, bob.id)).toEqual([]);
    expect(await loadConversation(alice.client, "not-a-uuid")).toBeNull();
  });
});
