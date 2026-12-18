// The recommend action with Resend, Supabase and the session mocked (R11, D6):
// an invalid address is rejected before any send, a failed send is an error
// and not a success, and the email carries the right link.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.fn();
const resendKeys: string[] = [];
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
    constructor(key: string) {
      resendKeys.push(key);
    }
  },
}));

const getSessionUser = vi.fn();
vi.mock("@/features/auth/session", () => ({ getSessionUser }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "telescope.test", "x-forwarded-proto": "https" }),
}));

const loadRecommendSubject = vi.fn();
const loadDisplayName = vi.fn();
vi.mock("./subject", () => ({ loadRecommendSubject, loadDisplayName }));

const { sendRecommendation } = await import("./actions");
const { buildRecommendationEmail, escapeHtml, recommendationLink } = await import("./email");

const FILM = {
  kind: "film" as const,
  id: "Q2298257",
  title: "Vagabond",
  detail: "1985 · Agnès Varda · France",
  film: { id: "Q2298257", title: "Vagabond", year: 1985, directors: ["Agnès Varda"], countries: ["France"], image: null },
};
const COLLECTION_ID = "22222222-2222-4222-8222-222222222222";
const COLLECTION = { kind: "collection" as const, id: COLLECTION_ID, title: "Walking Away", detail: "Curated by Margot · 5 films", collection: {} };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
}

const idle = { status: "idle" as const };

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "re_test_key");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://telescope.example/");
  send.mockReset().mockResolvedValue({ data: { id: "email-1" }, error: null });
  resendKeys.length = 0;
  getSessionUser.mockReset().mockResolvedValue({ id: "user-1", email: "me@example.com" });
  loadRecommendSubject.mockReset().mockImplementation(async (_client, kind: string) => (kind === "film" ? FILM : COLLECTION));
  loadDisplayName.mockReset().mockResolvedValue("Ada");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("sendRecommendation", () => {
  it.each(["", "not-an-email", "a@b", "friend@example.com extra"])(
    "rejects the address %j before sending anything",
    async (email) => {
      const state = await sendRecommendation(idle, form({ kind: "film", id: FILM.id, email, message: "Watch it" }));
      expect(state.status).toBe("invalid");
      expect(state.fieldErrors?.email).toBeTruthy();
      expect(state.values).toEqual({ email, message: "Watch it" });
      expect(send).not.toHaveBeenCalled();
      expect(loadRecommendSubject).not.toHaveBeenCalled();
    },
  );

  it("rejects a message over 500 characters before sending", async () => {
    const state = await sendRecommendation(
      idle,
      form({ kind: "film", id: FILM.id, email: "friend@example.com", message: "x".repeat(501) }),
    );
    expect(state.status).toBe("invalid");
    expect(state.fieldErrors?.message).toMatch(/500/);
    expect(send).not.toHaveBeenCalled();
  });

  it("sends a film from onboarding@resend.dev with the message and the film's recommend link (D6)", async () => {
    const state = await sendRecommendation(
      idle,
      form({ kind: "film", id: FILM.id, email: "  Friend@Example.com ", message: "Mona <3 refuses everything" }),
    );
    expect(state).toEqual({
      status: "sent",
      sentTo: "Friend@Example.com",
      link: "https://telescope.example/recommend/film/Q2298257",
    });
    expect(resendKeys).toEqual(["re_test_key"]);
    expect(send).toHaveBeenCalledTimes(1);
    const payload = send.mock.calls[0][0];
    expect(payload.from).toBe("TeleScope <onboarding@resend.dev>");
    expect(payload.to).toEqual(["Friend@Example.com"]);
    expect(payload.subject).toBe("Ada recommends “Vagabond” on TeleScope");
    expect(payload.html).toContain('href="https://telescope.example/recommend/film/Q2298257"');
    expect(payload.html).toContain("Mona &lt;3 refuses everything");
    expect(payload.html).not.toContain("<3");
    expect(payload.text).toContain("https://telescope.example/recommend/film/Q2298257");
    expect(payload.text).toContain("Mona <3 refuses everything");
  });

  it("links a collection email to the collection in Explore", async () => {
    const state = await sendRecommendation(idle, form({ kind: "collection", id: COLLECTION_ID, email: "friend@example.com" }));
    expect(state.status).toBe("sent");
    const payload = send.mock.calls[0][0];
    expect(payload.html).toContain(`https://telescope.example/explore/${COLLECTION_ID}`);
    expect(payload.text).toContain(`https://telescope.example/explore/${COLLECTION_ID}`);
    expect(payload.text).not.toContain("“undefined”");
  });

  it("uses the request's own host when NEXT_PUBLIC_SITE_URL is not set", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    const state = await sendRecommendation(idle, form({ kind: "film", id: FILM.id, email: "friend@example.com" }));
    expect(state.link).toBe("https://telescope.test/recommend/film/Q2298257");
  });

  it("shows an error, not a success, when Resend refuses the message", async () => {
    send.mockResolvedValue({ data: null, error: { name: "validation_error", message: "You can only send testing emails to your own email address" } });
    const state = await sendRecommendation(
      idle,
      form({ kind: "film", id: FILM.id, email: "friend@example.com", message: "Hi" }),
    );
    expect(state.status).toBe("error");
    expect(state.error).toMatch(/^Not sent\./);
    expect(state.sentTo).toBeUndefined();
    expect(state.values).toEqual({ email: "friend@example.com", message: "Hi" });
  });

  it("shows an error when Resend throws (e.g. the network is down)", async () => {
    send.mockRejectedValue(new Error("fetch failed"));
    const state = await sendRecommendation(idle, form({ kind: "film", id: FILM.id, email: "friend@example.com" }));
    expect(state.status).toBe("error");
    expect(state.error).toMatch(/Not sent/);
  });

  it("shows an error when no Resend key is configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const state = await sendRecommendation(idle, form({ kind: "film", id: FILM.id, email: "friend@example.com" }));
    expect(state.status).toBe("error");
    expect(send).not.toHaveBeenCalled();
  });

  it("does not send a collection that is not published (or not visible)", async () => {
    loadRecommendSubject.mockResolvedValue(null);
    const state = await sendRecommendation(idle, form({ kind: "collection", id: COLLECTION_ID, email: "friend@example.com" }));
    expect(state.status).toBe("error");
    expect(state.error).toMatch(/isn't published/);
    expect(send).not.toHaveBeenCalled();
  });

  it("does not send without a signed-in member", async () => {
    getSessionUser.mockResolvedValue(null);
    const state = await sendRecommendation(idle, form({ kind: "film", id: FILM.id, email: "friend@example.com" }));
    expect(state.status).toBe("error");
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses an unknown kind", async () => {
    const state = await sendRecommendation(idle, form({ kind: "user", id: "x", email: "friend@example.com" }));
    expect(state.status).toBe("error");
    expect(send).not.toHaveBeenCalled();
  });
});

describe("email", () => {
  it("builds the D6 links", () => {
    expect(recommendationLink("https://t.example//", "film", "Q1")).toBe("https://t.example/recommend/film/Q1");
    expect(recommendationLink("https://t.example", "collection", "abc")).toBe("https://t.example/explore/abc");
  });

  it("escapes every interpolated value in the HTML", () => {
    const email = buildRecommendationEmail({
      kind: "collection",
      title: `<script>alert("x")</script>`,
      senderName: "Eve & Co",
      link: "https://t.example/explore/abc",
    });
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain(escapeHtml(`<script>alert("x")</script>`));
    expect(email.html).toContain("Eve &amp; Co");
    expect(email.text).not.toContain("“undefined”");
  });
});
