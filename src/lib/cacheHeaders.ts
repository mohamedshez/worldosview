/**
 * Shared CDN caching rules for the API routes.
 *
 * `s-maxage` is how long the CDN serves a copy without asking the function.
 * `stale-while-revalidate` is how long after that it still answers at once from
 * the old copy while refreshing it in the background. The stale window is what
 * keeps a quiet site fast: without a long one, the first visitor after a lull
 * waits for every upstream provider.
 *
 * Never use this for a response that depends on who is asking.
 */
export type CacheProfile = 'live' | 'positions' | 'feed' | 'slow' | 'lookup' | 'thin';

const PROFILES: Record<CacheProfile, { fresh: number; stale: number }> = {
  /** Vessel positions, attack ticker: polled every few seconds. */
  live: { fresh: 5, stale: 30 },
  /** Aircraft: kept short because an old position is a wrong position. */
  positions: { fresh: 30, stale: 300 },
  /** News, weather, quakes, markets: minutes matter, a brief lag does not. */
  feed: { fresh: 60, stale: 3600 },
  /** Orbital elements, daily brief, country data: change over hours. */
  slow: { fresh: 1800, stale: 86400 },
  /** DNS, WHOIS, certificates and similar public registry answers. */
  lookup: { fresh: 300, stale: 3600 },
  /** An empty or partial answer: shield upstream, but recover quickly. */
  thin: { fresh: 15, stale: 15 },
};

export function cacheControl(profile: CacheProfile): string {
  const { fresh, stale } = PROFILES[profile];
  return `public, s-maxage=${fresh}, stale-while-revalidate=${stale}`;
}

export function cached(profile: CacheProfile): { headers: { 'Cache-Control': string } } {
  return { headers: { 'Cache-Control': cacheControl(profile) } };
}
