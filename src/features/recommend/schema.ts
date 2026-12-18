// The recommend form (R11): validated before anything is sent.
import { z } from "zod";

export const MESSAGE_MAX = 500;

export const recommendSchema = z.object({
  email: z
    .string({ error: "Enter your friend's email address." })
    .trim()
    .min(1, { error: "Enter your friend's email address." })
    .max(254, { error: "Enter a valid email address, like name@example.com. Nothing was sent." })
    .pipe(z.email({ error: "Enter a valid email address, like name@example.com. Nothing was sent." })),
  message: z
    .string()
    .trim()
    .max(MESSAGE_MAX, { error: `Keep the message under ${MESSAGE_MAX} characters.` })
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export type RecommendInput = z.infer<typeof recommendSchema>;

export const recommendKindSchema = z.enum(["film", "collection"]);

export type RecommendFieldErrors = Partial<Record<"email" | "message", string>>;

export function recommendFieldErrors(error: z.ZodError): RecommendFieldErrors {
  const out: RecommendFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (key === "email" || key === "message") out[key] ??= issue.message;
  }
  return out;
}
