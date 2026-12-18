import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell, FormSkeleton } from "@/features/auth/auth-shell";
import { firstParam, safeNext } from "@/features/auth/safe-next";
import { SignUpForm } from "@/features/auth/sign-up-form";

export const metadata: Metadata = { title: "Create an account · TeleScope" };

export default function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  return (
    <AuthShell title="Create an account" lead="Discover films, curate collections, share them.">
      <Suspense fallback={<FormSkeleton />}>
        <SignUpFormWithNext searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function SignUpFormWithNext({
  searchParams,
}: {
  searchParams: PageProps<"/sign-up">["searchParams"];
}) {
  const next = safeNext(firstParam((await searchParams).next));
  return <SignUpForm next={next} />;
}
