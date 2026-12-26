import { NextResponse } from 'next/server';
import { fetchGdeltEvents } from '@/lib/gdeltEvents';
import { sharedJson } from '@/lib/sharedCache';
import { LATE, withinBudget } from '@/lib/budget';

export const maxDuration = 60;

/**
 * OSIRIS — GDELT 2.0 Geocoded Events
 * Source: GDELT Project 15-minute Events export — free, no auth required.
 * https://www.gdeltproject.org/
 *
 * Distinct from /api/gdelt, which despite its name reads GDACS disaster alerts.
 * This route serves actual GDELT event records with ActionGeo coordinates.
 */

const MAX_LIMIT = 2000;

/** Older than this, a kept export is replaced before answering. */
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

function parseQuads(raw: string | null): number[] {
  if (!raw) return [];
  const quads = raw
    .split(',')
    .map(v => Number(v.trim()))
    .filter(v => Number.isInteger(v) && v >= 1 && v <= 4);
  return [...new Set(quads)].sort();
}

/** With nothing cached yet, answer after this long and let the client ask again. */
const BUDGET_MS = 800;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  const quads = parseQuads(searchParams.get('quad'));
  const minArticles = Math.max(1, Math.floor(Number(searchParams.get('min_articles')) || 1));
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(Number(searchParams.get('limit')) || 600)));

  try {
    const load = async () => ({ ...await fetchGdeltEvents({ quads, minArticles, limit }), loadedAt: Date.now() });
    const read = async () => {
      const kept = await sharedJson(`gdelt-events-v1-${quads.join('')}-${minArticles}-${limit}`, 300, load)();
      return Date.now() - kept.loadedAt > MAX_AGE_MS ? load().catch(() => kept) : kept;
    };
    const loaded = await withinBudget(read(), BUDGET_MS);
    if (loaded === LATE) {
      return NextResponse.json({ events: [], total: 0, partial: true }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const { events, window, scanned } = loaded;

    return NextResponse.json(
      {
        events,
        total: events.length,
        scanned,
        window,
        source: 'GDELT 2.0 Events',
        timestamp: new Date().toISOString(),
      },
      {
        // GDELT publishes a new export every 15 minutes, so anything under that
        // is wasted work. Serve stale while revalidating to absorb bursts.
        headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' },
      }
    );
  } catch (error) {
    console.error('[OSIRIS] GDELT events fetch failed:', error);
    return NextResponse.json(
      { events: [], total: 0, error: 'Failed to fetch GDELT events' },
      { status: 502 }
    );
  }
}
