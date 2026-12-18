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

// The <Page> sits inside the boundary so that notFound() renders the app's
// not-found page on its own, not inside this page's <main>.
export default function ExploreCollectionPage({ params }: PageProps<"/explore/[id]">) {
  return (
    <Suspense
      fallback={
        <Page>
          <CollectionDetailSkeleton />
        </Page>
      }
    >
      <PublishedCollection params={params} />
    </Suspense>
  );
}

async function PublishedCollection({ params }: { params: PageProps<"/explore/[id]">["params"] }) {
  const { id } = await params;
  const user = await requireSessionUser();
  const supabase = await createClient();
  const collection = await getPublishedCollection(supabase, id);
  if (!collection) notFound();
  return (
    <Page>
      <CollectionDetail collection={collection} viewerId={user.id} />
    </Page>
  );
}
