// The navigation of a signed-in member: a sticky top bar (wordmark, links,
// sign out) and, below 768 px, a bottom tab bar that takes over the links.
import Link from "next/link";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { discoverHref } from "@/lib/contracts";
import { HiddenOnAuthPages, NavLinks } from "./nav-links";

export function Wordmark() {
  return (
    <Link
      href={discoverHref()}
      className="flex items-center gap-2 rounded-md font-serif text-[21px] whitespace-nowrap text-[#ecebf2] no-underline outline-none focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60"
    >
      <i aria-hidden className="size-2.5 rounded-full bg-[#e9b44c] shadow-[0_0_14px_#e9b44c]" />
      TeleScope
    </Link>
  );
}

export function AppNav() {
  return (
    <HiddenOnAuthPages>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-[#ecebf2] px-3 py-2 text-sm text-[#0a0a0e] focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <header
        data-slot="top-nav"
        className="sticky top-0 z-20 border-b border-[#2a2a36] bg-[rgba(10,10,14,.86)] backdrop-blur-[10px]"
      >
        <div className="mx-auto flex h-[52px] w-full max-w-[1120px] items-center gap-3 px-4 md:h-[60px] md:gap-6 md:px-6">
          <Wordmark />
          <nav aria-label="Main" className="hidden flex-1 md:block">
            <ul className="flex gap-1">
              <NavLinks variant="top" />
            </ul>
          </nav>
          {/* SignOutButton renders its own <form>; this wrapper places it at the right. */}
          <div className="ml-auto md:ml-0">
            <SignOutButton className="h-auto px-2 text-sm font-normal text-[#9b99ad] underline underline-offset-4 hover:bg-transparent hover:text-[#ecebf2]">
              Sign out
            </SignOutButton>
          </div>
        </div>
      </header>

      <nav
        aria-label="Main"
        data-slot="bottom-nav"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-[#2a2a36] bg-[rgba(14,14,19,.96)] px-1 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] md:hidden"
      >
        <ul className="grid grid-cols-4">
          <NavLinks variant="bottom" />
        </ul>
      </nav>
    </HiddenOnAuthPages>
  );
}
