// The app's main destinations, in nav order.
import { Compass, Copy, MessageSquare, ZoomIn, type LucideIcon } from "lucide-react";
import { collectionsHref, discoverHref, discoveriesHref, exploreHref } from "@/lib/contracts";

export type NavItem = { label: string; href: string; icon: LucideIcon };

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Discover", href: discoverHref(), icon: ZoomIn },
  { label: "Discoveries", href: discoveriesHref(), icon: MessageSquare },
  { label: "Collections", href: collectionsHref(), icon: Copy },
  { label: "Explore", href: exploreHref(), icon: Compass },
];

/** True when `pathname` is `href` or a page below it. */
export function isActivePath(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return path === href || path.startsWith(`${href}/`);
}
