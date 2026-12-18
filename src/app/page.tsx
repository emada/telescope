import { redirect } from "next/navigation";
import { discoverHref } from "@/lib/contracts";

// `/` only redirects, so there is no UI whose instant navigation to validate.
export const instant = false;

// The home of a member is the discovery screen.
export default function Home() {
  redirect(discoverHref());
}
