import { NextResponse } from 'next/server';
import { cached } from '@/lib/cacheHeaders';
import { loadIncidents } from '@/lib/fires';

export const dynamic = 'force-dynamic';

const SOURCE_BUDGET_MS = 800;

/**
 * OSIRIS — Active Fire & Wildfire Tracking
 * Multi-source: NASA FIRMS Open Data (primary for global fires), NASA EONET (volcanoes)
 *
 * A slow source is left out of the answer rather than waited for: `partial`
 * tells the client to ask again, and the result is then ready.
 */
export async function GET() {
  const { fires, source, partial, late } = await loadIncidents(SOURCE_BUDGET_MS);

  const headers = late ? { headers: { 'Cache-Control': 'no-store' } }
    : partial ? cached('thin')
    : { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=86400' } };

  return NextResponse.json({
    fires,
    total: fires.length,
    source,
    partial,
    timestamp: new Date().toISOString(),
  }, headers);
}
