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

export interface ContributionSummary {
  // The most recent days, oldest first
  days: ContributionDay[];
  // Contributions since the start of this calendar year
  thisYear: number;
}

/** The last `days` days, and this year's total, or null if unavailable. */
export async function getContributionSummary(days: number): Promise<ContributionSummary | null> {
  const all = await getRecentContributions(400);
  if (!all) return null;
  const year = all[all.length - 1].date.slice(0, 4);
  return {
    days: all.slice(-days),
    thisYear: all.filter((d) => d.date.startsWith(year)).reduce((sum, d) => sum + d.count, 0),
  };
}
