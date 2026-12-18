// Recommend, live (R11, D2): what can be recommended is read through RLS
// (a film, a published collection, never a private one), and one real email
// goes to RECOMMEND_TEST_TO when it is set (Resend's free plan only delivers
// to the account owner's address).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanupTestUsers, createTestUser, type TestUser } from "@/lib/testing";
import { buildRecommendationEmail, recommendationLink } from "./email";
import { sendEmail } from "./mailer";
import { loadDisplayName, loadRecommendSubject } from "./subject";

let owner: TestUser;
let friend: TestUser;
let publicId: string;
let privateId: string;

async function collection(title: string, isPublic: boolean): Promise<string> {
  const { data, error } = await owner.client.from("collections").insert({ title }).select("id").single();
  if (error) throw error;
  const { error: filmError } = await owner.client
    .from("collection_films")
    .insert({ collection_id: data.id, film_id: "Q2298257", note: "A note", position: 0 });
  if (filmError) throw filmError;
  if (isPublic) {
    const { error: e } = await owner.client.from("collections").update({ is_public: true }).eq("id", data.id);
    if (e) throw e;
  }
  return data.id;
}

beforeAll(async () => {
  owner = await createTestUser({ displayName: "Recommend Owner", emailPrefix: "recommend" });
  friend = await createTestUser({ displayName: "Recommend Friend", emailPrefix: "recommend" });
  publicId = await collection(`Recommendable ${Date.now()}`, true);
  privateId = await collection(`Secret ${Date.now()}`, false);
});

afterAll(cleanupTestUsers);

describe("recommend subjects (live)", () => {
  it("loads a catalogue film with its details", async () => {
    const subject = await loadRecommendSubject(friend.client, "film", "Q2298257");
    expect(subject?.kind).toBe("film");
    expect(subject?.title).toBeTruthy();
    expect(subject?.detail).toMatch(/\d{4}/);
    expect(await loadRecommendSubject(friend.client, "film", "Q0")).toBeNull();
    expect(await loadRecommendSubject(friend.client, "film", "not-a-film")).toBeNull();
  });

  it("loads another member's published collection, never a private one", async () => {
    const subject = await loadRecommendSubject(friend.client, "collection", publicId);
    expect(subject?.kind).toBe("collection");
    expect(subject?.detail).toBe("Curated by Recommend Owner · 1 film");
    expect(await loadRecommendSubject(friend.client, "collection", privateId)).toBeNull();
    expect(await loadRecommendSubject(owner.client, "collection", privateId)).toBeNull();
  });

  it("reads the sender's display name", async () => {
    expect(await loadDisplayName(friend.client, friend.id)).toBe("Recommend Friend");
  });
});

const to = process.env.RECOMMEND_TEST_TO?.trim();

describe.skipIf(!to)("one real send (RECOMMEND_TEST_TO is set)", () => {
  it("Resend accepts the recommendation email with the collection link", async () => {
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
    const link = recommendationLink(origin, "collection", publicId);
    const email = buildRecommendationEmail({
      kind: "collection",
      title: "TeleScope integration test",
      detail: "Curated by Recommend Owner · 1 film",
      senderName: "TeleScope test",
      message: "Sent by the w1-explore-recommend integration test.",
      link,
    });
    expect(email.html).toContain(link);
    const result = await sendEmail(to!, email);
    expect(result).toMatchObject({ ok: true });
  });
});
