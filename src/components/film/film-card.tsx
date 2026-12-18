// A film as the app shows it everywhere: picture (Commons image or designed
// title card), title, year, director(s), country, and optional slots for the
// AI explanation or curator note, a selection control and actions.
import { useId, type ReactNode } from "react";
import type { FilmCardData } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { FilmPoster } from "./film-poster";
import { joinNames } from "./format";

type HeadingLevel = 2 | 3 | 4;

export type FilmCardProps = {
  film: FilmCardData;
  /** Why the film fits (discovery) or the curator's note (collections). */
  explanation?: ReactNode;
  /** A label shown above the explanation, e.g. "Why it fits" or "Curator's note". */
  explanationLabel?: string;
  /** A selection control (e.g. a labelled Checkbox), shown first among the actions. */
  selection?: ReactNode;
  /** Buttons or links, shown under the text. */
  actions?: ReactNode;
  /** "row": picture beside the text (lists); "stacked": picture above (grids). */
  layout?: "row" | "stacked";
  headingLevel?: HeadingLevel;
  /** Highlight the card, e.g. when it is selected. */
  selected?: boolean;
  className?: string;
};

export function FilmCard({
  film,
  explanation,
  explanationLabel,
  selection,
  actions,
  layout = "row",
  headingLevel = 3,
  selected = false,
  className,
}: FilmCardProps) {
  const headingId = useId();
  const Heading = `h${headingLevel}` as const;
  const directors = joinNames(film.directors);
  const countries =
    film.countries.length > 2
      ? `${film.countries.slice(0, 2).join(", ")} +${film.countries.length - 2}`
      : film.countries.join(", ");
  const meta = [film.year ? String(film.year) : "", directors, countries].filter(Boolean).join(" · ");
  const row = layout === "row";
  // In a row at phone widths the text and actions span the whole card under the picture and title.
  const span = row ? "col-span-2 md:col-span-1 md:col-start-2" : undefined;

  return (
    <article
      aria-labelledby={headingId}
      data-slot="film-card"
      data-film-id={film.id}
      data-selected={selected || undefined}
      className={cn(
        "relative min-w-0 rounded-[10px] border border-[#2a2a36] bg-[#14141b] transition-colors",
        "data-selected:border-[#6b5320] data-selected:bg-[linear-gradient(0deg,rgba(233,180,76,.05),rgba(233,180,76,.05)),#14141b]",
        row
          ? "grid grid-cols-[92px_minmax(0,1fr)] content-start gap-x-3.5 gap-y-2 p-3.5 md:grid-cols-[132px_minmax(0,1fr)] md:grid-rows-[auto_auto_1fr] md:gap-x-5 md:p-5"
          : "flex flex-col gap-3 p-4",
        className,
      )}
    >
      <div className={row ? "md:row-span-3" : undefined}>
        <FilmPoster film={film} width={row ? 280 : 480} />
      </div>

      <div className="min-w-0">
        <Heading
          id={headingId}
          className="font-serif text-[19px] leading-tight font-normal text-balance break-words hyphens-auto text-[#ecebf2]"
        >
          {film.title}
        </Heading>
        {meta ? (
          <p className="mt-2 text-[13px] tracking-[0.02em] text-[#9b99ad]">
            <span className="sr-only">
              {[film.year, directors && `directed by ${directors}`, countries].filter(Boolean).join(", ")}
            </span>
            <span aria-hidden>{meta}</span>
          </p>
        ) : null}
      </div>

      {explanation ? (
        <div className={cn("min-w-0 text-[15px] leading-relaxed text-[#d8d6e2]", span)}>
          {explanationLabel ? (
            <p className="mb-1 text-xs font-semibold tracking-[0.1em] text-[#e9b44c] uppercase">
              {explanationLabel}
            </p>
          ) : null}
          <div className="break-words">{explanation}</div>
        </div>
      ) : null}

      {selection || actions ? (
        <div className={cn("flex flex-wrap items-center gap-4 self-end pt-2", span)}>
          {selection}
          {actions}
        </div>
      ) : null}
    </article>
  );
}
