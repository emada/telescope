// The recommendation email: subject, HTML and plain text, with the link of D6
// (a film opens its recommend page, a collection opens it in Explore).
import { exploreHref, recommendHref, type RecommendKind } from "@/lib/contracts";

export const RECOMMEND_FROM = "TeleScope <onboarding@resend.dev>";

/** The path a recommendation email links to (D6). */
export function recommendationPath(kind: RecommendKind, id: string): string {
  return kind === "film" ? recommendHref("film", id) : exploreHref(id);
}

/** An absolute link on the site; the origin loses any trailing slash. */
export function recommendationLink(origin: string, kind: RecommendKind, id: string): string {
  return `${origin.replace(/\/+$/, "")}${recommendationPath(kind, id)}`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type RecommendationEmail = { subject: string; html: string; text: string };

export function buildRecommendationEmail(input: {
  kind: RecommendKind;
  /** The film's or collection's title. */
  title: string;
  /** e.g. "1985 · Agnès Varda · France" or "Curated by Margot · 5 films". */
  detail?: string;
  senderName: string;
  message?: string;
  link: string;
}): RecommendationEmail {
  const what = input.kind === "film" ? "a film" : "a collection";
  const subject = `${input.senderName} recommends “${input.title}” on TeleScope`;
  const signIn = "You'll be asked to sign in or create a TeleScope account first.";

  const text = [
    `${input.senderName} recommends ${what} on TeleScope: ${input.title}`,
    input.detail ?? "",
    input.message ? `\n“${input.message}”\n` : "",
    `Open it: ${input.link}`,
    signIn,
  ]
    .filter(Boolean)
    .join("\n");

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#f4f1ea;color:#222;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:15px;line-height:1.55">
<div style="max-width:560px;margin:0 auto">
<p style="margin:0 0 4px;color:#666;font-size:12px;letter-spacing:.12em;text-transform:uppercase">TeleScope</p>
<p style="margin:0 0 12px">${e(input.senderName)} recommends ${what}:</p>
<h1 style="margin:0 0 4px;font-family:Georgia,serif;font-weight:400;font-size:24px">${e(input.title)}</h1>
${input.detail ? `<p style="margin:0 0 12px;color:#666">${e(input.detail)}</p>` : ""}
${input.message ? `<blockquote style="margin:12px 0;padding-left:12px;border-left:3px solid #d8c9a3;color:#444;white-space:pre-line">${e(input.message)}</blockquote>` : ""}
<p style="margin:16px 0"><a href="${e(input.link)}" style="color:#7a4f00">Open it on TeleScope</a></p>
<p style="margin:0;color:#666;font-size:13px">${e(input.link)}</p>
<p style="margin:12px 0 0;color:#666;font-size:12px">${e(signIn)}</p>
</div></body></html>`;

  return { subject, html, text };
}
