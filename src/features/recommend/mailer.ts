// Sends one email through Resend. Resolves { ok } or a reason; never throws,
// so the caller can always show a clear error instead of a crash (R11).
import { Resend } from "resend";
import { RECOMMEND_FROM, type RecommendationEmail } from "./email";

export type SendResult = { ok: true; id: string | null } | { ok: false; reason: string };

export async function sendEmail(to: string, email: RecommendationEmail): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, reason: "RESEND_API_KEY is not set" };
  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: RECOMMEND_FROM,
      to: [to],
      subject: email.subject,
      html: email.html,
      text: email.text,
    });
    if (error) return { ok: false, reason: error.message || error.name || "send refused" };
    return { ok: true, id: data?.id ?? null };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "send failed" };
  }
}
