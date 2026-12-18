// Form schemas for sign-up and sign-in (R1).
import { z } from "zod";

export const PASSWORD_MIN = 8;
export const DISPLAY_NAME_MAX = 80; // matches profiles.display_name's check

const email = z
  .string({ error: "Enter your email address." })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address." }));

export const signUpSchema = z.object({
  displayName: z
    .string({ error: "Enter a display name." })
    .trim()
    .min(1, { error: "Enter a display name." })
    .max(DISPLAY_NAME_MAX, {
      error: `Use at most ${DISPLAY_NAME_MAX} characters.`,
    }),
  email,
  password: z
    .string({ error: "Enter a password." })
    .min(PASSWORD_MIN, {
      error: `Use at least ${PASSWORD_MIN} characters.`,
    })
    .max(72, { error: "Use at most 72 characters." }),
});

export const signInSchema = z.object({
  email,
  password: z.string({ error: "Enter your password." }).min(1, {
    error: "Enter your password.",
  }),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

export type FieldErrors = Partial<Record<"displayName" | "email" | "password", string>>;

/** The first message per field, for showing under each input. */
export function firstFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (key === "displayName" || key === "email" || key === "password") {
      out[key] ??= issue.message;
    }
  }
  return out;
}
