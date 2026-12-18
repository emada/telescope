// The designed title card: the film's "poster" when it has no Commons image
// (78 of 100 films). Typographic, coloured by a palette derived from the id,
// with year, director(s) and country. The mini size (strips) shows the title only.
import type { CSSProperties } from "react";
import type { FilmCardData } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { joinNames } from "./format";
import { titleCardPalette } from "./palette";

export type TitleCardSize = "card" | "mini";

export function titleCardLabel(film: Pick<FilmCardData, "title" | "year">): string {
  return `Title card: ${film.title}${film.year ? `, ${film.year}` : ""}`;
}

function shortCountries(countries: readonly string[]): string {
  return countries.length > 2
    ? `${countries.slice(0, 2).join(", ")} +${countries.length - 2}`
    : countries.join(", ");
}

export function TitleCard({
  film,
  size = "card",
  className,
}: {
  film: FilmCardData;
  size?: TitleCardSize;
  className?: string;
}) {
  const palette = titleCardPalette(film.id);
  const mini = size === "mini";
  const directors = joinNames(film.directors, 2);
  const countries = shortCountries(film.countries);
  const framed = palette.layout === "framed";
  const style = {
    background: palette.background,
    color: palette.ink,
    borderColor: palette.line,
  } as CSSProperties;

  return (
    <div
      role="img"
      aria-label={titleCardLabel(film)}
      data-slot="title-card"
      data-hue={palette.hue}
      data-layout={palette.layout}
      style={style}
      className={cn(
        // cqi units below resolve against this container, so the type scales with the card.
        "@container relative size-full select-none overflow-hidden border",
        className,
      )}
    >
      <div
        aria-hidden
        style={framed ? { borderColor: palette.line } : undefined}
        className={cn(
          "absolute flex flex-col",
          framed
            ? "inset-[5cqi] items-center justify-center gap-[5cqi] border text-center"
            : "inset-0 p-[9cqi]",
          palette.layout === "split" && "justify-between",
          palette.layout === "low" && "justify-end gap-[4cqi]",
        )}
      >
        {!mini && film.year ? (
          <span
            className={cn(
              "text-[5.5cqi] tracking-[0.2em] uppercase opacity-65",
              palette.layout === "low" && "absolute top-[9cqi] left-[9cqi]",
              framed && "absolute top-[6cqi]",
            )}
          >
            {film.year}
          </span>
        ) : null}
        <span className="block min-w-0">
          <span
            className={cn(
              "block font-serif leading-[1.04] hyphens-auto",
              mini ? "line-clamp-5 text-[12.5cqi] break-words" : "text-[14cqi] [overflow-wrap:anywhere]",
            )}
          >
            {film.title}
          </span>
          {!mini && !framed ? <span className="my-[5cqi] block h-px bg-current opacity-35" /> : null}
          {!mini && (directors || countries) ? (
            <span
              className={cn(
                "block text-[6.2cqi] leading-[1.35] tracking-[0.06em] uppercase opacity-85",
                framed && "absolute inset-x-[6cqi] bottom-[7cqi]",
              )}
            >
              {directors ? <span className="block">{directors}</span> : null}
              {countries ? <span className="block">{countries}</span> : null}
            </span>
          ) : null}
        </span>
      </div>
    </div>
  );
}
