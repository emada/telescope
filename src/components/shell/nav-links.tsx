"use client";

// The nav links, marked with aria-current on the section being viewed.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isAuthPath } from "@/features/auth/paths";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActivePath } from "./nav-items";

export function NavLinks({ variant }: { variant: "top" | "bottom" }) {
  const pathname = usePathname();
  return (
    <>
      {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
        const active = isActivePath(pathname, href);
        return (
          <li key={href} className="min-w-0">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-lg text-[#9b99ad] no-underline outline-none focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60",
                variant === "top"
                  ? "inline-flex px-3 py-2 hover:text-[#ecebf2] aria-[current=page]:bg-[#1c1c25] aria-[current=page]:text-[#ecebf2]"
                  : "flex flex-col items-center gap-0.5 py-1.5 text-[11px] aria-[current=page]:text-[#e9b44c]",
              )}
            >
              {variant === "bottom" ? <Icon aria-hidden className="size-[22px]" strokeWidth={1.7} /> : null}
              <span className="max-w-full truncate">{label}</span>
            </Link>
          </li>
        );
      })}
    </>
  );
}

/** Renders nothing on the sign-in, sign-up and sign-out pages: they stay clean. */
export function HiddenOnAuthPages({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname && isAuthPath(pathname)) return null;
  return <>{children}</>;
}
