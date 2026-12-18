// Small presentational pieces shared by the collection screens.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const panelClass = "rounded-[10px] border border-[#2a2a36] bg-[#14141b] p-4 md:p-5";

export const primaryButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#e9b44c] px-4 font-medium text-[#1a1306] outline-none hover:bg-[#f0c266] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0e] disabled:opacity-60";

export const secondaryButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#3a3a4a] px-4 text-[#ecebf2] outline-none hover:border-[#55556a] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60 disabled:opacity-60";

export const ghostButtonClass =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-sm text-[#9b99ad] outline-none hover:bg-[#1c1c25] hover:text-[#ecebf2] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60 disabled:opacity-60";

export const dangerButtonClass =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#ff7a7a]/40 px-3 text-sm text-[#ff7a7a] outline-none hover:bg-[#ff7a7a]/10 focus-visible:ring-2 focus-visible:ring-[#ff7a7a]/50 disabled:opacity-60";

const controlClass =
  "w-full min-w-0 rounded-lg border border-[#3a3a4a] bg-[#0f0f15] px-3 py-2 text-base text-[#ecebf2] outline-none placeholder:text-[#6e6c80] focus-visible:border-[#e9b44c] focus-visible:ring-2 focus-visible:ring-[#e9b44c]/30 aria-invalid:border-[#ff7a7a] md:text-[15px]";

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-xs tracking-[0.12em] text-[#9b99ad] uppercase", className)}>{children}</p>;
}

export function StatusChip({ isPublic }: { isPublic: boolean }) {
  return isPublic ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#2f5c45] bg-[#12241b] px-2.5 py-0.5 text-xs text-[#7ad6a2]">
      <span aria-hidden className="size-1.5 rounded-full bg-[#7ad6a2]" />
      Published
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center rounded-full border border-[#3a3a4a] px-2.5 py-0.5 text-xs text-[#9b99ad]">
      Private
    </span>
  );
}

function FieldMessage({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={`${id}-error`} className="text-sm text-[#ff7a7a]">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={`${id}-hint`} className="text-xs text-[#9b99ad]">
        {hint}
      </p>
    );
  }
  return null;
}

function describedBy(id: string, error?: string, hint?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export function TextField({
  id,
  label,
  error,
  hint,
  className,
  ...input
}: { id: string; label: string; error?: string; hint?: string } & ComponentProps<"input">) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-[#ecebf2]">
        {label}
      </label>
      <input
        id={id}
        className={cn(controlClass, "h-10")}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...input}
      />
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}

export function TextAreaField({
  id,
  label,
  error,
  hint,
  className,
  ...textarea
}: { id: string; label: string; error?: string; hint?: string } & ComponentProps<"textarea">) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-[#ecebf2]">
        {label}
      </label>
      <textarea
        id={id}
        className={cn(controlClass, "min-h-20 resize-y leading-relaxed")}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...textarea}
      />
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}

export function FormAlert({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-[#ff7a7a]/40 bg-[#ff7a7a]/10 px-3 py-2 text-sm text-[#ff9d9d]">
      {message}
    </p>
  );
}

export function FormStatus({ message }: { message?: string }) {
  return (
    <p role="status" className={cn("text-sm text-[#7ad6a2]", !message && "sr-only")}>
      {message ?? ""}
    </p>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title?: string;
  children: ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[10px] border border-dashed border-[#3a3a4a] px-4 py-12 text-center text-[#9b99ad]">
      {title ? <h2 className="font-serif text-[22px] text-[#ecebf2]">{title}</h2> : null}
      <div className="max-w-md text-pretty">{children}</div>
      {action ? (
        <Link href={action.href} className={primaryButtonClass}>
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function filmCount(count: number): string {
  return `${count} film${count === 1 ? "" : "s"}`;
}
