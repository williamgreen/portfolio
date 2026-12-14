export const GITHUB_USERNAME = "williamgreen";

export interface ContributionDay {
  date: string; // YYYY-MM-DD
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

// GitHub has no public API for the contribution calendar without a token, so
// this uses a small open-source service that reads the profile's public
// calendar and returns it as JSON (https://github.com/grubersjoe/github-contributions-api).
const CONTRIBUTIONS_URL = `https://github-contributions-api.jogruber.de/v4/${GITHUB_USERNAME}?y=last`;

/**
 * The most recent `days` days of contributions, oldest first, or null if the
 * data can't be fetched (the widget is then left out rather than shown empty).
 * Cached and refreshed at most once an hour.
 */
export async function getRecentContributions(days: number): Promise<ContributionDay[] | null> {
  try {
    const res = await fetch(CONTRIBUTIONS_URL, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data: { contributions?: ContributionDay[] } = await res.json();
    if (!Array.isArray(data.contributions) || data.contributions.length === 0) return null;
    return data.contributions.slice(-days);
  } catch {
    return null;
  }
}
