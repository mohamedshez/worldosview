import { NextResponse } from 'next/server';
import { cached } from '@/lib/cacheHeaders';

export const maxDuration = 60;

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
    let complete = true;
    const count = async (path: string, lists: string[], revalidate?: number): Promise<number> => {
      try {
        const res = await fetch(`${origin}/api/${path}`, {
          signal: AbortSignal.timeout(4000),
          ...(revalidate && { next: { revalidate } }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        return lists.reduce((total, list) => total + (data[list]?.length || 0), 0);
      } catch (e) {
        complete = false;
        console.warn(`[OSIRIS] stats: ${path} did not answer:`, e instanceof Error ? e.message : e);
        return 0;
      }
    };

    // All in parallel. The CDN keeps each of these; the first two are also too
    // large for the data cache, which takes entries up to 2 MB.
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
