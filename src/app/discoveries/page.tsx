import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Page, PageHeader } from "@/components/shell";
import { requireSessionUser } from "@/features/auth/session";
import { DiscoveriesList, DiscoverySkeleton } from "@/features/discovery-ui";
import { listDiscoveries } from "@/features/discovery-ui/queries";
import { discoverHref } from "@/lib/contracts";
import { createClient } from "@/lib/db/server";

export const metadata: Metadata = { title: "Discoveries · TeleScope" };

// The list is the member's own data: it streams in behind Suspense.
export const instant = false;

export default function DiscoveriesPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Discoveries"
        title="Your conversations"
        lead="Every discovery is saved. Reopen one to see its films or carry on."
        actions={
          <Link
            href={discoverHref()}
            className="inline-flex h-10 items-center rounded-lg bg-[#e9b44c] px-4 font-medium text-[#1a1306] no-underline outline-none hover:bg-[#f0c266] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60"
          >
            New discovery
          </Link>
        }
      />
      <Suspense fallback={<DiscoverySkeleton label="Loading your discoveries" />}>
        <Discoveries />
      </Suspense>
    </Page>
  );
}

async function Discoveries() {
  const user = await requireSessionUser();
  const discoveries = await listDiscoveries(await createClient(), user.id);
  return <DiscoveriesList discoveries={discoveries} />;
}
