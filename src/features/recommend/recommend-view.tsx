// The recommend page body: the film's card (or the collection's strip) beside
// the form, with the free-plan notice of SPEC A1.
import Link from "next/link";
import { FilmPoster, FilmStrip } from "@/components/film";
import { discoveriesHref, exploreHref } from "@/lib/contracts";
import { RecommendForm } from "./recommend-form";
import type { RecommendSubject } from "./subject";

export function RecommendView({ subject }: { subject: RecommendSubject }) {
  const isFilm = subject.kind === "film";
  const backHref = isFilm ? discoveriesHref() : exploreHref(subject.id);
  return (
    <section className="mx-auto grid w-full max-w-[900px] min-w-0 grid-cols-1 items-start gap-6 md:grid-cols-[200px_minmax(0,1fr)] md:gap-8">
      <div className="max-w-[140px] min-w-0 md:max-w-none">
        {subject.kind === "film" ? (
          <FilmPoster film={subject.film} width={400} />
        ) : (
          <FilmStrip
            films={subject.collection.films.map((entry) => entry.film)}
            max={3}
            label={`Films in ${subject.title}`}
            className="max-md:w-[260px] max-md:max-w-full"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-xs tracking-[0.12em] text-[#9b99ad] uppercase">
            {isFilm ? "Recommend a film" : "Recommend a collection"}
          </p>
          <h1 className="font-serif text-[clamp(26px,4vw,40px)] leading-[1.15] font-normal [overflow-wrap:anywhere] text-[#ecebf2]">
            {subject.title}
          </h1>
          {subject.detail ? <p className="text-[#9b99ad]">{subject.detail}</p> : null}
        </div>
        <p className="rounded-lg border border-[#3a3a4a] bg-[#1c1c25] px-3 py-2 text-sm text-[#d8d6e2]">
          <strong>Free email plan:</strong> for now TeleScope can only deliver to the address of the account
          that owns its email service. Sending to a friend&apos;s inbox needs a verified sending domain later.
        </p>
        <RecommendForm kind={subject.kind} id={subject.id} doneHref={backHref} />
        <Link href={backHref} className="self-start text-sm text-[#9b99ad] hover:text-[#ecebf2]">
          ← {isFilm ? "Discoveries" : "Back to the collection"}
        </Link>
      </div>
    </section>
  );
}
