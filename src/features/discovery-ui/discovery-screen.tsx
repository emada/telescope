"use client";

// The discovery screen (R3, R5, R6, R7): a request box, then a thread where
// each request is followed by the films that answer it, arriving one by one
// as the stream delivers them. Films can be selected for a collection or
// recommended one by one.
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { FilmCard } from "@/components/film";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  DiscoverRequestSchema,
  addToCollectionHref,
  discoverHref,
  discoveriesHref,
  recommendHref,
  type DiscoverEvent,
} from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { runDiscoverTurn } from "./run-discover";
import {
  initialThreadState,
  isBusy,
  threadReducer,
  type ThreadTurn,
} from "./thread-state";

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

export type DiscoveryScreenProps = {
  /** The stored conversation being continued, or null for a new discovery. */
  conversationId?: string | null;
  /** The stored turns of that conversation. */
  initialTurns?: ThreadTurn[];
  /** When the conversation started (shown above its title). */
  startedAt?: string | null;
  /** Replaces fetch (tests). */
  fetchImpl?: Fetch;
};

const linkButton =
  "inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium no-underline outline-none focus-visible:ring-2 focus-visible:ring-[#e9b44c]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0e]";
const primary = "bg-[#e9b44c] text-[#1a1306] hover:bg-[#f0c266]";
const ghost = "border border-[#3a3a4a] text-[#ecebf2] hover:border-[#55556a]";

function validate(text: string): { ok: true; message: string } | { ok: false; error: string } {
  const parsed = DiscoverRequestSchema.shape.message.safeParse(text);
  return parsed.success
    ? { ok: true, message: parsed.data }
    : { ok: false, error: parsed.error.issues[0]?.message ?? "Describe what you would like to watch." };
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

let keySeq = 0;
const nextKey = () => `turn-${Date.now().toString(36)}-${(keySeq += 1)}`;

export function DiscoveryScreen({
  conversationId = null,
  initialTurns = [],
  startedAt = null,
  fetchImpl,
}: DiscoveryScreenProps) {
  const [state, dispatch] = useReducer(threadReducer, initialThreadState(conversationId, initialTurns));
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const controllers = useRef(new Set<AbortController>());
  const busy = isBusy(state);
  const fieldId = useId();
  const errorId = `${fieldId}-error`;

  useEffect(() => {
    const live = controllers.current;
    return () => {
      for (const controller of live) controller.abort();
      live.clear();
    };
  }, []);

  // Once the server names the conversation, the address follows it, so a
  // reload or a shared link reopens this discovery (the stream keeps running).
  useEffect(() => {
    if (!state.conversationId) return;
    const href = discoverHref(state.conversationId);
    if (window.location.pathname !== href) window.history.replaceState(window.history.state, "", href);
  }, [state.conversationId]);

  // "New discovery" links to /discover, which is this same page when the
  // discovery started here: start afresh once the address goes back to it.
  const pathname = usePathname();
  const onOwnPath = useRef(false);
  useEffect(() => {
    if (!pathname || !state.conversationId) return;
    if (pathname === discoverHref(state.conversationId)) {
      onOwnPath.current = true;
    } else if (pathname === discoverHref() && onOwnPath.current) {
      onOwnPath.current = false;
      for (const controller of controllers.current) controller.abort();
      controllers.current.clear();
      dispatch({ type: "reset" });
      setSelected([]);
      setDraft("");
      setFormError(null);
    }
  }, [pathname, state.conversationId]);

  const send = useCallback(
    (message: string, continueId: string | null) => {
      const key = nextKey();
      dispatch({ type: "start", key, request: message });
      const controller = new AbortController();
      controllers.current.add(controller);
      void runDiscoverTurn(
        continueId ? { message, conversationId: continueId } : { message },
        (event: DiscoverEvent) => {
          if (!controller.signal.aborted) dispatch({ type: "event", key, event });
        },
        { fetch: fetchImpl, signal: controller.signal },
      ).finally(() => controllers.current.delete(controller));
    },
    [fetchImpl],
  );

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const result = validate(draft);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setFormError(null);
    setDraft("");
    send(result.message, state.conversationId);
  };

  const retry = (turn: ThreadTurn) => {
    if (busy) return;
    dispatch({ type: "discard", key: turn.key });
    send(turn.request, state.conversationId);
  };

  const toggle = (filmId: string, on: boolean) =>
    setSelected((current) =>
      on ? (current.includes(filmId) ? current : [...current, filmId]) : current.filter((id) => id !== filmId),
    );

  const fieldProps = {
    id: fieldId,
    value: draft,
    onChange: (e: ChangeEvent<HTMLTextAreaElement>) => {
      setDraft(e.target.value);
      if (formError) setFormError(null);
    },
    onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        e.currentTarget.form?.requestSubmit();
      }
    },
    "aria-invalid": formError ? true : undefined,
    "aria-describedby": formError ? errorId : undefined,
  };

  const fieldError = formError ? (
    <p id={errorId} role="alert" className="px-2 text-sm text-[#ff7a7a]">
      {formError}
    </p>
  ) : null;

  // A new discovery: the request box alone.
  if (state.turns.length === 0) {
    return (
      <section className="mx-auto mt-2 flex w-full max-w-[760px] min-w-0 flex-col gap-8 md:mt-6">
        <div className="flex flex-col gap-3">
          <p className="text-xs tracking-[0.12em] text-[#9b99ad] uppercase">Discover</p>
          <h1 className="font-serif text-[clamp(26px,4vw,40px)] leading-[1.15] font-normal text-balance text-[#ecebf2]">
            Describe the film you can&apos;t quite name.
          </h1>
          <p className="max-w-2xl text-pretty text-[#9b99ad]">
            An atmosphere, a theme, a way of telling a story. TeleScope searches its catalogue of 100 films,
            favours hidden gems, and explains every pick.
          </p>
        </div>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3" aria-label="New discovery">
          <label htmlFor={fieldId} className="sr-only">
            Your request
          </label>
          <Textarea
            {...fieldProps}
            autoFocus
            rows={4}
            placeholder="e.g. Quiet films about strangers who change each other's lives, nothing too sentimental"
            className="min-h-[120px] rounded-xl border-[#3a3a4a] bg-[#14141b] p-4 text-base md:text-base"
          />
          {fieldError}
          <div className="flex justify-end">
            <Button type="submit" className={cn(linkButton, primary, "h-10 px-5")}>
              Discover
            </Button>
          </div>
        </form>
      </section>
    );
  }

  const firstRequest = state.turns[0].request;
  const filmCount = state.turns.reduce((sum, turn) => sum + turn.picks.length, 0);

  return (
    <section className="mx-auto flex w-full max-w-[820px] min-w-0 flex-col">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-xs tracking-[0.12em] text-[#9b99ad] uppercase">
            Discovery{startedAt ? ` · ${formatDate(startedAt)}` : ""}
          </p>
          <h1 className="font-serif text-[clamp(22px,3vw,30px)] leading-[1.2] font-normal [overflow-wrap:anywhere] text-[#ecebf2]">
            {truncate(firstRequest, 90)}
          </h1>
          <p className="text-[13px] text-[#6e6c80]">
            {state.conversationId ? (
              <>
                Saved automatically to{" "}
                <Link href={discoveriesHref()} className="text-[#9b99ad] underline underline-offset-2 hover:text-[#ecebf2]">
                  Discoveries
                </Link>
                .
              </>
            ) : (
              "Saved automatically as soon as TeleScope answers."
            )}
          </p>
        </div>
        <Link href={discoverHref()} className={cn(linkButton, ghost, "h-8 px-3")}>
          New discovery
        </Link>
      </header>

      {selected.length > 0 ? (
        <div
          role="region"
          aria-label="Selected films"
          className="sticky top-[60px] z-10 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#6b5320] bg-[#2a2312] py-2.5 pr-3 pl-4 md:top-[72px]"
        >
          <span>
            <strong>{selected.length}</strong> film{selected.length === 1 ? "" : "s"} selected
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" className="h-8 px-3" onClick={() => setSelected([])}>
              Clear
            </Button>
            {state.conversationId ? (
              <Link
                href={addToCollectionHref(selected, state.conversationId)}
                className={cn(linkButton, primary, "h-8 px-3")}
              >
                Add to collection
              </Link>
            ) : null}
          </span>
        </div>
      ) : null}

      <ol className="flex flex-col gap-8" aria-label="Requests and films">
        {state.turns.map((turn, index) => (
          <li key={turn.key} className="flex min-w-0 flex-col gap-4" data-slot="discover-turn" data-status={turn.status}>
            <div className="max-w-[min(640px,100%)] self-end rounded-[14px_14px_4px_14px] border border-[#3a3a4a] bg-[#1c1c25] px-4 py-3">
              <p className="mb-1 text-xs tracking-[0.1em] text-[#9b99ad] uppercase">
                {index === 0 ? "You asked" : "You refined"}
              </p>
              <p className="break-words whitespace-pre-wrap">{turn.request}</p>
            </div>

            <ul className="flex flex-col gap-4" aria-label={`Films for request ${index + 1}`}>
              {turn.picks.map((pick) => {
                const isSelected = selected.includes(pick.film.id);
                return (
                  <li key={pick.film.id} className="min-w-0 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
                    <FilmCard
                      film={pick.film}
                      explanation={pick.explanation}
                      explanationLabel="Why it fits"
                      selected={isSelected}
                      selection={
                        <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm text-[#d8d6e2]">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => toggle(pick.film.id, e.target.checked)}
                            className="size-4 accent-[#e9b44c]"
                            aria-label={`Select ${pick.film.title}`}
                          />
                          Select
                        </label>
                      }
                      actions={
                        <Link
                          href={recommendHref("film", pick.film.id)}
                          className={cn(linkButton, ghost, "h-8 px-3")}
                          aria-label={`Recommend ${pick.film.title}`}
                        >
                          Recommend
                        </Link>
                      }
                    />
                  </li>
                );
              })}
            </ul>

            <TurnFoot turn={turn} onRetry={() => retry(turn)} retryDisabled={busy} />
          </li>
        ))}
      </ol>

      <form
        onSubmit={onSubmit}
        noValidate
        aria-label="Refine or follow up"
        className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-10 mt-8 flex flex-col gap-1 rounded-[14px] border border-[#3a3a4a] bg-[rgba(20,20,27,.96)] p-3 shadow-[0_10px_30px_rgba(0,0,0,.5)] md:bottom-4"
      >
        <label htmlFor={fieldId} className="sr-only">
          Refine or follow up
        </label>
        <Textarea
          {...fieldProps}
          rows={2}
          placeholder="Refine: more of this, less of that…"
          className="min-h-[52px] border-0 bg-transparent px-2 py-1.5 text-base shadow-none focus-visible:ring-0 md:text-base dark:bg-transparent"
        />
        {fieldError}
        <div className="flex items-center justify-between gap-3 pt-1 pl-2">
          <p className="text-[13px] text-[#6e6c80]" aria-live="polite">
            {filmCount} film{filmCount === 1 ? "" : "s"} so far
          </p>
          <Button type="submit" disabled={busy} className={cn(linkButton, primary, "h-8 px-4")}>
            {busy ? "Wait…" : "Send"}
          </Button>
        </div>
      </form>
    </section>
  );
}

function TurnFoot({
  turn,
  onRetry,
  retryDisabled,
}: {
  turn: ThreadTurn;
  onRetry: () => void;
  retryDisabled: boolean;
}) {
  if (turn.status === "loading" || turn.status === "streaming") {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="flex items-center gap-2 text-[13px] text-[#9b99ad]">
          <span aria-hidden className="size-2 rounded-full bg-[#e9b44c] motion-safe:animate-pulse" />
          {turn.status === "loading"
            ? "Reading your request and searching 100 films…"
            : `${turn.picks.length} film${turn.picks.length === 1 ? "" : "s"} so far. Finding more…`}
        </p>
        <FilmSkeleton />
      </div>
    );
  }

  if (turn.status === "error") {
    return (
      <div role="alert" className="rounded-[10px] border border-[#5a2a2a] bg-[#241416] p-4 text-[#f3d6d6]">
        <p>
          <strong>The discovery stopped.</strong> {turn.error}
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-3 h-8 px-3"
          onClick={onRetry}
          disabled={retryDisabled}
        >
          Try again
        </Button>
      </div>
    );
  }

  return (
    <p role="status" className="text-[13px] text-[#9b99ad]">
      {turn.picks.length > 0
        ? `${turn.picks.length} film${turn.picks.length === 1 ? "" : "s"} from the catalogue`
        : "No catalogue film fits this request. Try describing it another way."}
    </p>
  );
}

function FilmSkeleton() {
  return (
    <div
      aria-hidden
      className="grid grid-cols-[92px_minmax(0,1fr)] gap-3.5 rounded-[10px] border border-[#2a2a36] bg-[#14141b] p-3.5 md:grid-cols-[132px_minmax(0,1fr)] md:gap-5 md:p-5"
    >
      <Skeleton className="aspect-[2/3] w-full bg-[#1c1c25]" />
      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-5 w-3/5 bg-[#1c1c25]" />
        <Skeleton className="h-3.5 w-2/5 bg-[#1c1c25]" />
        <Skeleton className="h-3.5 w-full bg-[#1c1c25]" />
        <Skeleton className="h-3.5 w-[85%] bg-[#1c1c25]" />
      </div>
    </div>
  );
}
