"use client";

// The film's picture: its Commons image when it has one and it loads,
// otherwise the designed title card. A broken image falls back to the card.
import { useEffect, useRef, useState } from "react";
import type { FilmCardData } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { commonsThumbUrl } from "./format";
import { TitleCard, type TitleCardSize } from "./title-card";

export function filmImageAlt(film: Pick<FilmCardData, "title" | "year">): string {
  return `${film.title}${film.year ? ` (${film.year})` : ""}, image from Wikimedia Commons`;
}

export function FilmPoster({
  film,
  size = "card",
  width = 480,
  className,
}: {
  film: FilmCardData;
  size?: TitleCardSize;
  /** The width to request from Commons, in px. */
  width?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // An image that failed before hydration never fires onError on the client.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) setFailed(true);
  }, []);

  const showImage = film.image !== null && !failed;

  return (
    <div
      data-slot="film-poster"
      className={cn(
        "relative aspect-[2/3] w-full overflow-hidden rounded-md bg-[#1c1c25] shadow-[0_8px_24px_rgba(0,0,0,.35)]",
        className,
      )}
    >
      {showImage ? (
        <>
          {/* Commons images: next/image would need remotePatterns in next.config.ts. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={commonsThumbUrl(film.image!.url, width)}
            alt={filmImageAlt(film)}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="size-full object-cover"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent"
          />
        </>
      ) : (
        <TitleCard film={film} size={size} />
      )}
    </div>
  );
}
