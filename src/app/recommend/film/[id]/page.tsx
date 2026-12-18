import type { Metadata } from "next";
import { RecommendPage } from "@/features/recommend/recommend-page";

export const metadata: Metadata = { title: "Recommend a film · TeleScope" };

export default function RecommendFilmPage({ params }: PageProps<"/recommend/film/[id]">) {
  return <RecommendPage kind="film" params={params} />;
}
