// A compact row of small pictures (mini title card or Commons image), e.g.
// the strip on a collection card in Explore. A fixed grid of `max` columns:
// it never scrolls sideways, and a "+N" tile stands for the rest.
import type { FilmCardData } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { FilmPoster } from "./film-poster";

export function FilmStrip({
  films,
  max = 5,
  label = "Films",
  className,
}: {
  films: readonly FilmCardData[];
  /** Columns, and the most pictures shown (default 5). */
  max?: number;
  /** Accessible name of the list. */
  label?: string;
  className?: string;
}) {
  if (films.length === 0) return null;
  const columns = Math.max(1, max);
  const overflow = films.length > columns ? films.length - (columns - 1) : 0;
  const shown = overflow ? films.slice(0, columns - 1) : films;

  return (
    <ul
      aria-label={label}
      data-slot="film-strip"
      className={cn("grid min-w-0 gap-1.5", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {shown.map((film) => (
        <li key={film.id} className="min-w-0" title={film.year ? `${film.title} (${film.year})` : film.title}>
          <FilmPoster film={film} size="mini" width={200} />
        </li>
      ))}
      {overflow ? (
        <li className="min-w-0">
          <div className="flex aspect-[2/3] w-full items-center justify-center rounded-md border border-[#2a2a36] bg-[#1c1c25] text-sm text-[#9b99ad]">
            <span aria-hidden>+{overflow}</span>
            <span className="sr-only">and {overflow} more films</span>
          </div>
        </li>
      ) : null}
    </ul>
  );
}
