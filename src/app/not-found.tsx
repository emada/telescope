// Unknown pages, and anything a member may not see (another member's private
// collection, R8): lanes call notFound() and land here, inside the shell.
import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/shell";
import { discoverHref, exploreHref } from "@/lib/contracts";

export const metadata: Metadata = { title: "Not found · TeleScope" };

export default function NotFound() {
  return (
    <Page width="narrow">
      <section className="mx-auto my-10 flex max-w-[560px] flex-col items-center gap-4 text-center">
        <p className="text-xs tracking-[0.12em] text-[#9b99ad] uppercase">404</p>
        <h1 className="font-serif text-[clamp(26px,4vw,40px)] leading-[1.15] font-normal">Not found</h1>
        <p className="text-[#9b99ad]">This page doesn&apos;t exist, or it isn&apos;t shared with you.</p>
        <p className="flex flex-wrap justify-center gap-2 pt-2">
          <Link
            href={exploreHref()}
            className="inline-flex h-10 items-center rounded-lg bg-[#e9b44c] px-4 font-medium text-[#1a1306] outline-none hover:bg-[#f0c266] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0e]"
          >
            Explore collections
          </Link>
          <Link
            href={discoverHref()}
            className="inline-flex h-10 items-center rounded-lg border border-[#3a3a4a] px-4 text-[#ecebf2] outline-none hover:border-[#55556a] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60"
          >
            Discover
          </Link>
        </p>
      </section>
    </Page>
  );
}
