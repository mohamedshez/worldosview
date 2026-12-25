import { NextResponse } from 'next/server';
import { LATE, withinBudget } from '@/lib/budget';
import { cached } from '@/lib/cacheHeaders';
import { sharedJson } from '@/lib/sharedCache';

export const maxDuration = 60;

/** The counts are decoration: a slow feed may not hold the page's header up. */
const COUNT_BUDGET_MS = 700;

/**
 * OSIRIS — Global Stats API
 * Lightweight aggregation endpoint.
 * Fetches metrics from all local APIs and returns ONLY the counts.
 * 
 * ARCHITECTURE NOTE (10k+ Concurrent Users):
 * This endpoint ensures the Next.js server serves ~100 bytes instead of 10MB+ 
 * of raw GeoJSON mapping data when 10,000 users boot the dashboard simultaneously.
 * The underlying API routes utilize their own 45-60s TTL caching, meaning the 
 * heavy external APIs (adsb.lol, USGS) are only hit once per minute, while this 
 * lightweight stats route safely serves 10k concurrent users instantly.
 */

export async function GET(req: Request) {
  try {
    const origin = new URL(req.url).origin;

    // A feed that is slow or failing counts as 0 and must not take the other
    // counts down with it. That includes a timeout part-way through the body.
    // The last good count is shared, and is refreshed behind the response.
    let complete = true;
    const count = async (path: string, lists: string[], seconds = 60): Promise<number> => {
      try {
        const load = sharedJson(`stats-count-${path}-v1`, seconds, async () => {
          const res = await fetch(`${origin}/api/${path}`, {
            signal: AbortSignal.timeout(8000),
            cache: 'no-store',
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          return lists.reduce((total, list) => total + (data[list]?.length || 0), 0);
        });
        const value = await withinBudget(load(), COUNT_BUDGET_MS);
        if (value === LATE) throw new Error(`over ${COUNT_BUDGET_MS}ms`);
        return value;
      } catch (e) {
        complete = false;
        console.warn(`[OSIRIS] stats: ${path} did not answer:`, e instanceof Error ? e.message : e);
        return 0;
      }
    };

    // All in parallel.
    const [flights, sats, cctv, weather, nuclear, incidents] = await Promise.all([
      count('flights', ['commercial_flights', 'private_flights', 'private_jets', 'military_flights']),
      count('satellites', ['satellites']),
      count('cctv', ['cameras']),
      count('weather', ['events'], 300),
      count('infrastructure', ['infrastructure'], 86400),
      count('gdelt', ['events'], 300),
    ]);

    return NextResponse.json({
      stats: {
        flights,
        sats,
        cctv,
        weather,
        nuclear,
        incidents
      },
      timestamp: new Date().toISOString()
    }, cached(complete ? 'feed' : 'thin'));

  } catch (error) {
    console.error('Stats aggregation failed:', error);
    return NextResponse.json({ error: 'Failed to compute stats' }, { status: 500 });
  }
}
