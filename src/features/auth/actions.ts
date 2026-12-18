"use server";
// Sign-up, sign-in and sign-out (R1, D3). Sign-up creates the account through
// the admin API with the email already confirmed, then signs in at once.
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/db/admin";
import { createClient } from "@/lib/db/server";
import { SIGN_IN_PATH } from "./paths";
import { safeNext } from "./safe-next";
import { firstFieldErrors, signInSchema, signUpSchema, type FieldErrors } from "./schemas";

export type AuthFormState = {
  /** A message for the whole form. */
  error?: string;
  fieldErrors?: FieldErrors;
  /** Values to put back in the form (never the password). */
  values?: { email?: string; displayName?: string };
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function signUp(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const values = {
    email: text(formData, "email"),
    displayName: text(formData, "displayName"),
  };
  const parsed = signUpSchema.safeParse({ ...values, password: text(formData, "password") });
  if (!parsed.success) {
    return { fieldErrors: firstFieldErrors(parsed.error), values };
  }
  const { email, password, displayName } = parsed.data;
  const next = safeNext(formData.get("next"));

  const admin = createAdminClient();
  const { error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (createError) {
    if (createError.code === "email_exists" || createError.code === "user_already_exists") {
      return {
        fieldErrors: { email: "An account with this email already exists. Sign in instead." },
        values,
      };
    }
    if (createError.code === "weak_password") {
      return { fieldErrors: { password: "Choose a stronger password." }, values };
    }
    if (createError.code === "email_address_invalid") {
      return { fieldErrors: { email: "Enter a valid email address." }, values };
    }
    return { error: "The account could not be created. Try again.", values };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    return {
      error: "Your account was created, but signing in failed. Sign in to continue.",
      values,
    };
  }

  redirect(next);
}

export async function signIn(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const values = { email: text(formData, "email") };
  const parsed = signInSchema.safeParse({ ...values, password: text(formData, "password") });
  if (!parsed.success) {
    return { fieldErrors: firstFieldErrors(parsed.error), values };
  }
  const next = safeNext(formData.get("next"));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "over_request_rate_limit") {
      return { error: "Too many attempts. Wait a minute and try again.", values };
    }
    return { error: "Wrong email or password.", values };
  }

  redirect(next);
}

export async function signOut(): Promise<never> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(SIGN_IN_PATH);
}
