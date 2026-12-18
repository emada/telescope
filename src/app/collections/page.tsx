// The member's own collections, private and published (R7, R9).
import type { Metadata } from "next";
import { Suspense } from "react";
import { Page, PageHeader } from "@/components/shell";
import { OwnCollectionsScreen } from "@/features/collections/screens";
import { CollectionsSkeleton } from "@/features/collections/skeleton";

export const metadata: Metadata = { title: "Your collections · TeleScope" };

export default function CollectionsPage() {
  return (
    <Page>
      <PageHeader eyebrow="Collections" title="Your collections" lead="Private until you publish them to Explore." />
      <Suspense fallback={<CollectionsSkeleton />}>
        <OwnCollectionsScreen />
      </Suspense>
    </Page>
  );
}
