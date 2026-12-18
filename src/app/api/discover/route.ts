// POST /api/discover: a streamed discovery turn (NDJSON DiscoverEvents, PLAN D4).
import { discoverRoute } from "@/features/discovery-engine";

// A turn takes about 10 s; leave room for a slow model.
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  return discoverRoute(request);
}
