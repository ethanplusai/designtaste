import { fetchRepoStarCount } from "../apps/gallery/repo-stars.mjs";

function liveCache(res) {
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.setHeader(
    "CDN-Cache-Control",
    "public, s-maxage=60, stale-while-revalidate=300",
  );
  res.setHeader(
    "Vercel-CDN-Cache-Control",
    "public, s-maxage=60, stale-while-revalidate=300",
  );
}

export async function handleRepoStars(req, res, fetchImpl = fetch) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.setHeader("Cache-Control", "no-store");
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const url = new URL(req.url || "/api/stars", "https://designtaste.wtf");
  if (url.pathname !== "/api/stars" || url.search) {
    res.setHeader("Cache-Control", "no-store");
    res.status(404).json({ error: "Not found" });
    return;
  }
  const stars = await fetchRepoStarCount(fetchImpl);
  if (stars == null) {
    res.setHeader("Cache-Control", "no-store");
    res.status(502).json({ error: "Star count unavailable" });
    return;
  }
  liveCache(res);
  res.status(200).json({ stars });
}

export default function handler(req, res) {
  return handleRepoStars(req, res);
}
