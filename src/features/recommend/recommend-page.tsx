// The shared body of /recommend/film/<id> and /recommend/collection/<id>.
// The <Page> sits inside the boundary so notFound() renders the app's
// not-found page on its own.
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Page } from "@/components/shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSessionUser } from "@/features/auth/session";
import type { RecommendKind } from "@/lib/contracts";
import { createClient } from "@/lib/db/server";
import { RecommendView } from "./recommend-view";
import { loadRecommendSubject } from "./subject";

export function RecommendPage({ kind, params }: { kind: RecommendKind; params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<RecommendSkeleton />}>
      <RecommendSubjectPage kind={kind} params={params} />
    </Suspense>
  );
}

async function RecommendSubjectPage({ kind, params }: { kind: RecommendKind; params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireSessionUser();
  const supabase = await createClient();
  const subject = await loadRecommendSubject(supabase, kind, safeDecode(id));
  if (!subject) notFound();
  return (
    <Page>
      <RecommendView subject={subject} />
    </Page>
  );
}

function RecommendSkeleton() {
  return (
    <Page>
      <div aria-busy="true" aria-label="Loading" className="mx-auto grid w-full max-w-[900px] grid-cols-1 gap-6 md:grid-cols-[200px_minmax(0,1fr)] md:gap-8">
        <Skeleton className="aspect-[2/3] w-[140px] bg-[#1c1c25] md:w-full" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-3 w-1/3 bg-[#1c1c25]" />
          <Skeleton className="h-10 w-2/3 bg-[#1c1c25]" />
          <Skeleton className="h-64 w-full rounded-[10px] bg-[#14141b]" />
        </div>
      </div>
    </Page>
  );
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
