import type { Metadata } from "next";
import { RecommendPage } from "@/features/recommend/recommend-page";

export const metadata: Metadata = { title: "Recommend a collection · TeleScope" };

export default function RecommendCollectionPage({ params }: PageProps<"/recommend/collection/[id]">) {
  return <RecommendPage kind="collection" params={params} />;
}
