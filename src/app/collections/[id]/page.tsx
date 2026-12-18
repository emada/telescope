// The owner's editor for one collection; anyone else gets "not found" (R7, R8, R9).
import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/shell";
import { CollectionEditorScreen } from "@/features/collections/screens";
import { CollectionsSkeleton } from "@/features/collections/skeleton";

export const metadata: Metadata = { title: "Collection · TeleScope" };

export default function CollectionPage({ params, searchParams }: PageProps<"/collections/[id]">) {
  return (
    <Page>
      <Suspense fallback={<CollectionsSkeleton variant="editor" />}>
        <CollectionEditorScreen params={params} searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}
