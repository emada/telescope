// GET /sign-out shows a confirmation; the button posts the signOut action,
// which clears the session and goes to /sign-in. A plain link here is safe to
// prefetch because nothing happens until the form is submitted.
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/features/auth/auth-shell";
import { DEFAULT_NEXT } from "@/features/auth/paths";
import { SignOutButton } from "@/features/auth/sign-out-button";

export const metadata: Metadata = { title: "Sign out · TeleScope" };

export default function SignOutPage() {
  return (
    <AuthShell title="Sign out" lead="You can sign in again at any time.">
      <div className="flex flex-col gap-3">
        <SignOutButton variant="default" className="h-10 w-full">
          Sign out
        </SignOutButton>
        <Link
          href={DEFAULT_NEXT}
          className="text-center text-sm text-muted-foreground underline underline-offset-4"
        >
          Stay signed in
        </Link>
      </div>
    </AuthShell>
  );
}
