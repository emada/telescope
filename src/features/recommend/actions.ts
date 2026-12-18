"use server";
// Recommend a film or a public collection by email (R11, D6, A1).
// Order matters: validate the form, check the subject is visible to the
// member, then send. Nothing is sent when the address is invalid.
import { headers } from "next/headers";
import { getSessionUser } from "@/features/auth/session";
import { createClient } from "@/lib/db/server";
import { buildRecommendationEmail, recommendationLink } from "./email";
import { sendEmail } from "./mailer";
import { recommendFieldErrors, recommendKindSchema, recommendSchema, type RecommendFieldErrors } from "./validation";
import { loadDisplayName, loadRecommendSubject } from "./subject";

export type RecommendState = {
  status: "idle" | "invalid" | "error" | "sent";
  error?: string;
  fieldErrors?: RecommendFieldErrors;
  /** Values to put back in the form after a failure. */
  values?: { email: string; message: string };
  /** After a send: who it went to and the link in the email. */
  sentTo?: string;
  link?: string;
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** The site's origin for links in emails: NEXT_PUBLIC_SITE_URL, else this request's host. */
async function siteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function sendRecommendation(
  _previous: RecommendState,
  formData: FormData,
): Promise<RecommendState> {
  const values = { email: text(formData, "email"), message: text(formData, "message") };

  const parsed = recommendSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "invalid", fieldErrors: recommendFieldErrors(parsed.error), values };
  }

  const user = await getSessionUser();
  if (!user) {
    return { status: "error", error: "Your session has ended. Sign in again, then send it.", values };
  }

  const kind = recommendKindSchema.safeParse(text(formData, "kind"));
  const id = text(formData, "id").trim();
  if (!kind.success || !id) {
    return { status: "error", error: "There is nothing to recommend here.", values };
  }

  const supabase = await createClient();
  let subject;
  try {
    subject = await loadRecommendSubject(supabase, kind.data, id);
  } catch {
    return { status: "error", error: "Not sent. TeleScope could not load it. Try again in a moment.", values };
  }
  if (!subject) {
    return {
      status: "error",
      error:
        kind.data === "collection"
          ? "Not sent. This collection isn't published, so it can't be recommended."
          : "Not sent. This film isn't in the catalogue.",
      values,
    };
  }

  const senderName =
    (await loadDisplayName(supabase, user.id).catch(() => null)) ?? user.email?.split("@")[0] ?? "A TeleScope member";
  const link = recommendationLink(await siteOrigin(), subject.kind, subject.id);
  const email = buildRecommendationEmail({
    kind: subject.kind,
    title: subject.title,
    detail: subject.detail,
    senderName,
    message: parsed.data.message,
    link,
  });

  const result = await sendEmail(parsed.data.email, email);
  if (!result.ok) {
    console.error(`recommend: send failed (${result.reason})`);
    return {
      status: "error",
      error:
        "Not sent. The email service refused the message, so nothing was delivered. Check the address or try again in a moment.",
      values,
    };
  }

  return { status: "sent", sentTo: parsed.data.email, link };
}
