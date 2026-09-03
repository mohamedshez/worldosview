import { NextResponse } from 'next/server';
import { orbitPath, orbitalPeriodMinutes, splitAtAntimeridian } from '@/lib/orbit';
import { getClientIp, isRateLimited } from '@/lib/ssrf-guard';

export const dynamic = 'force-dynamic';

/**
 * WorldOSView — one satellite's orbit track.
 *
 * Returns a full revolution for the requested NORAD id, centred on the epoch
 * used for the map marker so the track passes through the satellite.
 *
 * Served on demand rather than bundled into /api/satellites: that response is
 * already several megabytes for ~19,000 satellites, and an operator looks at
 * one orbit at a time.
 *
 * Route functions are separate deployments on Vercel, so this endpoint cannot
 * read a catalogue written by /api/satellites. Resolve only the requested TLE
 * here and let Next's fetch cache provide the cross-instance cache; the small
 * in-memory map below avoids duplicate work on a warm function instance.
 */

interface Tle { name: string; line1: string; line2: string }

interface TleCacheEntry {
  expiresAt: number;
  tle: Tle | null;
}

const CELESTRAK_LOOKUP = 'https://celestrak.org/NORAD/elements/gp.php';
const TLE_REVALIDATE_SECONDS = 60 * 60;
const TLE_CACHE_TTL_MS = TLE_REVALIDATE_SECONDS * 1000;
const TLE_MISS_TTL_MS = 60_000;
const MAX_TLE_CACHE_ENTRIES = 256;
const tleCache = new Map<string, TleCacheEntry>();
const inFlight = new Map<string, Promise<Tle | null>>();

/** NORAD id lives in columns 3-7 of line 1. */
function noradOf(line1: string): string {
  return line1.substring(2, 7).trim();
}

/** Parse the one two- or three-line record returned by a CATNR lookup. */
function parseTle(text: string, noradId: string): Tle | null {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);

  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].startsWith('1 ') || !lines[i + 1]?.startsWith('2 ')) continue;

    const line1 = lines[i];
    const line2 = lines[i + 1];
    if (String(Number(noradOf(line1))) !== noradId) continue;

    const rawName = i > 0 && !lines[i - 1].startsWith('2 ') ? lines[i - 1] : '';
    return {
      name: rawName.replace(/^0\s+/, '').trim() || `SAT-${noradId}`,
      line1,
      line2,
    };
  }

  return null;
}

function rememberTle(noradId: string, tle: Tle | null): void {
  // A numeric id is user input. Bound the warm cache so a scan over ids cannot
  // grow one function instance indefinitely.
  if (!tleCache.has(noradId) && tleCache.size >= MAX_TLE_CACHE_ENTRIES) {
    const oldest = tleCache.keys().next().value;
    if (oldest !== undefined) tleCache.delete(oldest);
  }
  tleCache.set(noradId, {
    tle,
    expiresAt: Date.now() + (tle ? TLE_CACHE_TTL_MS : TLE_MISS_TTL_MS),
  });
}

async function fetchTle(noradId: string): Promise<Tle | null> {
  const cached = tleCache.get(noradId);
  if (cached && cached.expiresAt > Date.now()) return cached.tle;

  const pending = inFlight.get(noradId);
  if (pending) return pending;

  const request = (async () => {
    try {
      const url = `${CELESTRAK_LOOKUP}?CATNR=${encodeURIComponent(noradId)}&FORMAT=tle`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'WorldOSView/0.2 (satellite-orbit)' },
        signal: AbortSignal.timeout(15_000),
        next: { revalidate: TLE_REVALIDATE_SECONDS },
      });
      if (!response.ok) {
        rememberTle(noradId, null);
        return null;
      }

      const tle = parseTle(await response.text(), noradId);
      rememberTle(noradId, tle);
      return tle;
    } catch {
      // A missing upstream TLE means no orbit, not a broken map: the caller
      // continues to show the satellite marker without its track.
      rememberTle(noradId, null);
      return null;
    }
  })();

  inFlight.set(noradId, request);
  try {
    return await request;
  } finally {
    // Delete only our own request in case this code is later extended with a
    // forced refresh that replaces an in-flight lookup.
    if (inFlight.get(noradId) === request) inFlight.delete(noradId);
  }
}

/**
 * The moment the track is drawn around.
 *
 * It defaults to now, but now is usually the wrong answer. The marker on the
 * map was propagated when /api/satellites was fetched, and that happens once,
 * when the layer is switched on — it is never re-polled. Twenty minutes later
 * the marker is where the satellite was twenty minutes ago, and a track
 * propagated from now starts nine thousand kilometres away from it. The maths
 * was right in both places and the two answers still did not meet.
 *
 * So the caller passes the epoch its marker came from. Anything absurd is
 * ignored rather than trusted: a far-future `t` would propagate a TLE well
 * outside the window it is accurate in, and quietly draw a wrong orbit.
 */
function anchorTime(raw: string | null): Date {
  const ms = Number(raw);
  if (!Number.isFinite(ms) || ms <= 0) return new Date();
  const drift = Math.abs(ms - Date.now());
  return drift > 7 * 24 * 3600_000 ? new Date() : new Date(ms);
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const id = params.get('id')?.trim();
  if (!id || !/^\d{1,6}$/.test(id)) {
    return NextResponse.json({ error: 'numeric NORAD id required' }, { status: 400 });
  }

  if (isRateLimited(getClientIp(req), 30, 60_000)) {
    return NextResponse.json(
      { error: 'Rate limit exceeded', detail: 'Maximum 30 orbit lookups per minute.' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const tle = await fetchTle(String(Number(id)));
  if (!tle) {
    return NextResponse.json({ error: 'not in catalogue', noradId: id }, { status: 404 });
  }

  const periodMinutes = orbitalPeriodMinutes(tle.line2);
  const anchor = anchorTime(params.get('t'));
  // Half a revolution either side, so the satellite sits in the middle of its
  // own track rather than at one end of it. Starting the path at the satellite
  // showed where it was going and nothing of where it came from, and left any
  // residual timing error hanging the marker off the end of the line.
  const from = periodMinutes
    ? new Date(anchor.getTime() - (periodMinutes * 60_000) / 2)
    : anchor;
  const path = orbitPath(tle.line1, tle.line2, 180, from);
  if (path.length < 2) {
    return NextResponse.json({ error: 'could not propagate', noradId: id }, { status: 422 });
  }

  return NextResponse.json({
    noradId: id,
    name: tle.name,
    periodMinutes,
    /** Epoch the track is centred on, so a caller can tell it was honoured. */
    anchoredAt: anchor.toISOString(),
    // Split at the antimeridian so each run draws as one continuous line
    // instead of one segment sweeping back across the whole world.
    segments: splitAtAntimeridian(path).map(run =>
      run.map(p => [
        Math.round(p.lng * 10000) / 10000,
        Math.round(p.lat * 10000) / 10000,
        Math.round(p.altKm),
      ]),
    ),
  }, {
    // An orbit is stable for far longer than a position: the shape only
    // changes when a fresh TLE lands.
    headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' },
  });
}
