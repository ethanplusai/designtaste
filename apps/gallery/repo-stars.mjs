export const REPO_STARS_ENDPOINT = "https://api.github.com/repos/ethanplusai/designtaste";

export async function fetchRepoStarCount(fetchImpl = fetch) {
  try {
    const res = await fetchImpl(REPO_STARS_ENDPOINT, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "designtaste-gallery",
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const count = data?.stargazers_count;
    return Number.isInteger(count) && count >= 0 ? count : null;
  } catch {
    return null;
  }
}
