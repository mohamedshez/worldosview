import { NextResponse } from 'next/server';
import { cached } from '@/lib/cacheHeaders';
import { loadEarthquakes } from '@/lib/earthquakes';

export const dynamic = 'force-dynamic';

const SOURCE_BUDGET_MS = 800;

/**
 * OSIRIS — Earthquake Data API
 * USGS (worldwide, last 24 hours, M2.5+) and IPMA (Portugal, last 7 days, M2.0+).
 * No API key required.
 *
 * A slow source is left out of the answer rather than waited for: `partial`
 * tells the client to ask again, and the result is then ready.
 */
export async function GET() {
  const { earthquakes, partial, late, failed } = await loadEarthquakes(SOURCE_BUDGET_MS);

  const headers = late ? { headers: { 'Cache-Control': 'no-store' } } : cached(partial ? 'thin' : 'feed');

  return NextResponse.json({
    earthquakes,
    total: earthquakes.length,
    partial,
    // The mobile app shows an error for any answer that has this field.
    ...(failed && { error: 'Earthquake sources unavailable' }),
    timestamp: new Date().toISOString(),
  }, headers);
}
