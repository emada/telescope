// Save films selected in a discovery to a new or existing collection (R7).
import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/shell";
import { AddToCollectionScreen } from "@/features/collections/screens";
import { CollectionsSkeleton } from "@/features/collections/skeleton";

export const metadata: Metadata = { title: "Add to collection · TeleScope" };

export default function AddToCollectionPage({ searchParams }: PageProps<"/collections/add">) {
  return (
    <Page>
      <Suspense fallback={<CollectionsSkeleton variant="editor" />}>
        <AddToCollectionScreen searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}
