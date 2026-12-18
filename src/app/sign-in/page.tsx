import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell, FormSkeleton } from "@/features/auth/auth-shell";
import { firstParam, safeNext } from "@/features/auth/safe-next";
import { SignInForm } from "@/features/auth/sign-in-form";

export const metadata: Metadata = { title: "Sign in · TeleScope" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthShell title="Sign in" lead="TeleScope is for members only.">
      <Suspense fallback={<FormSkeleton />}>
        <SignInFormWithNext searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function SignInFormWithNext({
  searchParams,
}: {
  searchParams: PageProps<"/sign-in">["searchParams"];
}) {
  const next = safeNext(firstParam((await searchParams).next));
  return <SignInForm next={next} />;
}
