import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Page } from "@/components/shell";
import { requireSessionUser } from "@/features/auth/session";
import { DiscoveryScreen, DiscoverySkeleton } from "@/features/discovery-ui";
import { loadConversation } from "@/features/discovery-ui/queries";
import { createClient } from "@/lib/db/server";

export const metadata: Metadata = { title: "Discovery · TeleScope" };

// A stored discovery is the member's own data: it streams in behind Suspense.
export const instant = false;

export default function StoredDiscoveryPage({ params }: PageProps<"/discover/[id]">) {
  return (
    <Page>
      <Suspense fallback={<DiscoverySkeleton label="Loading the discovery" />}>
        <StoredDiscovery params={params} />
      </Suspense>
    </Page>
  );
}

async function StoredDiscovery({ params }: { params: PageProps<"/discover/[id]">["params"] }) {
  const { id } = await params;
  await requireSessionUser();
  const conversation = await loadConversation(await createClient(), id);
  // Unknown, malformed or another member's conversation (RLS hides it).
  if (!conversation) notFound();
  return (
    <DiscoveryScreen
      key={conversation.id}
      conversationId={conversation.id}
      initialTurns={conversation.turns}
      startedAt={conversation.createdAt}
    />
  );
}
