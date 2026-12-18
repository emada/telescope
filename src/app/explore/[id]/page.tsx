import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Page } from "@/components/shell";
import { requireSessionUser } from "@/features/auth/session";
import {
  CollectionDetail,
  CollectionDetailSkeleton,
  getPublishedCollection,
} from "@/features/explore";
import { createClient } from "@/lib/db/server";

export const metadata: Metadata = { title: "Collection · TeleScope" };

export default function ExploreCollectionPage({ params }: PageProps<"/explore/[id]">) {
  return (
    <Page>
      <Suspense fallback={<CollectionDetailSkeleton />}>
        <PublishedCollection params={params} />
      </Suspense>
    </Page>
  );
}

async function PublishedCollection({ params }: { params: PageProps<"/explore/[id]">["params"] }) {
  const { id } = await params;
  const user = await requireSessionUser();
  const supabase = await createClient();
  const collection = await getPublishedCollection(supabase, id);
  if (!collection) notFound();
  return <CollectionDetail collection={collection} viewerId={user.id} />;
}
