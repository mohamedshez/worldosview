
import { NextResponse } from 'next/server';
import { cached } from '@/lib/cacheHeaders';
import { sharedJson } from '@/lib/sharedCache';

export const dynamic = 'force-dynamic';

/**
 * OSIRIS — Active Fire & Wildfire Tracking
 * Multi-source: NASA FIRMS Open Data (primary for global fires), NASA EONET (volcanoes)
 */

const FIRMS_SOURCES = [
  { url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv', source: 'NASA-FIRMS (VIIRS)' },
  { url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv', source: 'NASA-FIRMS (MODIS)' },
];

interface Incidents { fires: any[]; source: string }

/** NASA FIRMS global 24h CSV, no API key needed. The second satellite is the fallback. */
async function fetchFirms(): Promise<Incidents> {
  for (const { url, source } of FIRMS_SOURCES) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(12000),
        headers: { 'User-Agent': 'OSIRIS-Intelligence-Platform/3.5' },
      });
      if (!res.ok) continue;
      const text = await res.text();
      const fires = text.includes('latitude') ? parseCSV(text) : [];
      if (fires.length > 0) return { fires, source };
    } catch { continue; }
  }
  return { fires: [], source: '' };
}

/** Active volcanoes from NASA EONET. */
async function fetchVolcanoes(): Promise<any[]> {
  try {
    const res = await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&category=volcanoes&limit=50', {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.events || []).map((e: any) => {
      const geo = e.geometry?.[e.geometry.length - 1];
      if (!geo?.coordinates) return null;
      return {
        lat: geo.coordinates[1],
        lng: geo.coordinates[0],
        brightness: 500,
        confidence: 'high',
        date: geo.date?.split('T')[0] || '',
        time: '',
        frp: 100,
        title: `[VOLCANO] ${e.title}`,
        type: 'volcano',
      };
    }).filter(Boolean);
  } catch (e) {
    console.warn('[OSIRIS] Suppressed EONET error:', e instanceof Error ? e.message : e);
    return [];
  }
}

/** Whatever the last incomplete attempt did collect. */
let partial: Incidents = { fires: [], source: '' };

// The FIRMS file covers every hotspot on Earth for a day and takes seconds to
// download, so the sampled result is shared rather than rebuilt per request.
const loadIncidents = sharedJson<Incidents>('fires-v1', 10 * 60, async () => {
  const [firms, volcanoes] = await Promise.all([fetchFirms(), fetchVolcanoes()]);
  const result = {
    fires: [...firms.fires, ...volcanoes],
    source: firms.source || (volcanoes.length ? 'NASA-EONET' : 'Unknown'),
  };
  if (firms.fires.length === 0 || volcanoes.length === 0) {
    partial = result;
    throw new Error('a fire source did not answer');
  }
  return result;
});

export async function GET() {
  let complete = true;
  const { fires, source } = await loadIncidents().catch(() => {
    complete = false;
    return partial;
  });

  return NextResponse.json({
    fires,
    total: fires.length,
    source,
    timestamp: new Date().toISOString(),
  }, complete
    ? { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=86400' } }
    : cached('thin'));
}

function parseCSV(csv: string): any[] {
  const lines = csv.trim().split('\n');
  if (lines.length < 2) return [];

  const header = lines[0].split(',');
  const latIdx = header.indexOf('latitude');
  const lngIdx = header.indexOf('longitude');
  const brightIdx = header.indexOf('bright_ti4') !== -1 ? header.indexOf('bright_ti4') : header.indexOf('brightness');
  const confIdx = header.indexOf('confidence');
  const dateIdx = header.indexOf('acq_date');
  const timeIdx = header.indexOf('acq_time');
  const frpIdx = header.indexOf('frp');

  const fires: any[] = [];
  // Sample the data if there are too many rows to avoid browser lag. Limit to ~2000 points globally.
  const maxPoints = 2000;
  const step = lines.length > maxPoints ? Math.ceil(lines.length / maxPoints) : 1;

  for (let i = 1; i < lines.length; i += step) {
    const cols = lines[i].split(',');
    const lat = parseFloat(cols[latIdx]);
    const lng = parseFloat(cols[lngIdx]);
    if (isNaN(lat) || isNaN(lng)) continue;

    fires.push({
      lat: Math.round(lat * 1000) / 1000,
      lng: Math.round(lng * 1000) / 1000,
      brightness: parseFloat(cols[brightIdx]) || 0,
      confidence: cols[confIdx] || 'unknown',
      date: cols[dateIdx] || '',
      time: cols[timeIdx] || '',
      frp: parseFloat(cols[frpIdx]) || 0,
      type: 'fire'
    });
  }

  return fires;
}

