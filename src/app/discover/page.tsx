import type { Metadata } from "next";
import { Page } from "@/components/shell";
import { DiscoveryScreen } from "@/features/discovery-ui";

export const metadata: Metadata = { title: "Discover · TeleScope" };

// The screen is a client component that streams its own data after a request.
export const instant = false;

export default function DiscoverPage() {
  return (
    <Page>
      <DiscoveryScreen />
    </Page>
  );
}
