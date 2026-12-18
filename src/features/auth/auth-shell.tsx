// The dark frame around the sign-in, sign-up and sign-out pages.
// w0-shell styles the app shell; these pages stay outside it.
import type { ReactNode } from "react";

export function AuthShell({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <div className="dark flex min-h-dvh flex-1 flex-col bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-12">
        <p className="mb-10 text-sm font-semibold uppercase tracking-[0.3em] text-muted-foreground">
          TeleScope
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {lead ? <p className="mt-2 text-sm text-muted-foreground">{lead}</p> : null}
        <div className="mt-8">{children}</div>
      </main>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-5">
      <div className="h-14 rounded-lg bg-muted/40" />
      <div className="h-14 rounded-lg bg-muted/40" />
      <div className="h-10 rounded-lg bg-muted/40" />
    </div>
  );
}
