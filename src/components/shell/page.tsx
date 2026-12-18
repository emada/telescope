// The frame of a page inside the shell: one <main> (target of "Skip to
// content") with the app's width and padding, and a page header.
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Page({
  children,
  className,
  width = "wide",
}: {
  children: ReactNode;
  className?: string;
  /** "wide" for grids and lists, "narrow" for reading and forms. */
  width?: "wide" | "narrow";
}) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className={cn(
        "mx-auto flex w-full min-w-0 flex-1 flex-col px-4 pt-5 pb-16 outline-none md:px-6 md:pt-8 md:pb-24",
        width === "wide" ? "max-w-[1120px]" : "max-w-3xl",
        className,
      )}
    >
      {children}
    </main>
  );
}

export function PageHeader({
  title,
  eyebrow,
  lead,
  actions,
  className,
}: {
  title: ReactNode;
  /** A small line above the title, e.g. "Your collection · 3 films". */
  eyebrow?: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-8 flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="flex min-w-0 flex-col gap-2">
        {eyebrow ? <p className="text-xs tracking-[0.12em] text-[#9b99ad] uppercase">{eyebrow}</p> : null}
        <h1 className="font-serif text-[clamp(26px,4vw,40px)] leading-[1.15] font-normal [overflow-wrap:anywhere] text-[#ecebf2]">
          {title}
        </h1>
        {lead ? <div className="max-w-2xl text-pretty text-[#9b99ad]">{lead}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
