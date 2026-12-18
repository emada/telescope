import type { Metadata } from "next";
import { Suspense } from "react";
import { Page, PageHeader } from "@/components/shell";
import { requireSessionUser } from "@/features/auth/session";
import { ExploreList, ExploreListSkeleton, listPublishedCollections } from "@/features/explore";
import { createClient } from "@/lib/db/server";

export const metadata: Metadata = { title: "Explore · TeleScope" };

export default function ExplorePage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Explore"
        title="Collections from the community"
        lead="Curated by members, newest first."
      />
      <Suspense fallback={<ExploreListSkeleton />}>
        <PublishedCollections />
      </Suspense>
    </Page>
  );
}

async function PublishedCollections() {
  const user = await requireSessionUser();
  const supabase = await createClient();
  const collections = await listPublishedCollections(supabase);
  return <ExploreList collections={collections} viewerId={user.id} />;
}
