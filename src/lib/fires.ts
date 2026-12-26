import { LATE, withinBudget } from '@/lib/budget';
import { sharedJson } from '@/lib/sharedCache';

// Suomi NPP is left out: its file has been coming back with a header and no fires.
const FIRMS_SOURCES = [
  { url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_24h.csv', source: 'NASA-FIRMS (NOAA-20)' },
  { url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-21-viirs-c2/csv/J2_VIIRS_C2_Global_24h.csv', source: 'NASA-FIRMS (NOAA-21)' },
  { url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv', source: 'NASA-FIRMS (MODIS)' },
];

interface Fire {
  lat: number;
  lng: number;
  brightness: number;
  confidence: string;
  date: string;
  time: string;
  frp: number;
  type: 'fire' | 'volcano';
  title?: string;
}

interface EonetEvent {
  title: string;
  geometry?: { coordinates?: [number, number]; date?: string }[];
}

interface Incidents {
  fires: Fire[];
  source: string;
  /** A source was slow or failed, so its fires or volcanoes are missing. */
  partial: boolean;
  /** The missing part is still loading and will be ready soon. */
  late: boolean;
}

// The FIRMS file covers every hotspot on Earth for a day and takes seconds to
// download, so the sampled result is shared rather than rebuilt per request.
// The two sources are kept apart, so neither has to wait for the other.

/** NASA FIRMS global 24h CSV, no API key needed. Each later satellite is a fallback. */
const loadFirms = sharedJson<{ fires: Fire[]; source: string }>('fires-firms-v2', 10 * 60, async () => {
  for (const { url, source } of FIRMS_SOURCES) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(12000),
        cache: 'no-store',
        headers: { 'User-Agent': 'OSIRIS-Intelligence-Platform/3.5' },
      });
      if (!res.ok) continue;
      const text = await res.text();
      const fires = text.includes('latitude') ? parseCSV(text) : [];
      if (fires.length > 0) return { fires, source };
    } catch { continue; }
  }
  throw new Error('NASA FIRMS did not answer');
});

/** Active volcanoes from NASA EONET. */
const loadVolcanoes = sharedJson<Fire[]>('fires-volcanoes-v1', 10 * 60, async () => {
  const res = await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&category=volcanoes&limit=50', {
    signal: AbortSignal.timeout(5000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`NASA EONET HTTP ${res.status}`);
  const data = await res.json() as { events?: EonetEvent[] };
  const volcanoes = (data.events || []).flatMap((e): Fire[] => {
    const geo = e.geometry?.at(-1);
    if (!geo?.coordinates) return [];
    return [{
      lat: geo.coordinates[1],
      lng: geo.coordinates[0],
      brightness: 500,
      confidence: 'high',
      date: geo.date?.split('T')[0] || '',
      time: '',
      frp: 100,
      title: `[VOLCANO] ${e.title}`,
      type: 'volcano',
    }];
  });
  if (volcanoes.length === 0) throw new Error('NASA EONET came back empty');
  return volcanoes;
});

/** Fires and volcanoes, with whatever is not ready within `budgetMs` left out. */
export async function loadIncidents(budgetMs: number): Promise<Incidents> {
  let partial = false;
  let late = false;
  const inTime = async <T>(work: Promise<T>): Promise<T | null> => {
    try {
      const value = await withinBudget(work, budgetMs);
      if (value !== LATE) return value;
      late = true;
    } catch (e) {
      console.warn('[OSIRIS] fires: source failed:', e instanceof Error ? e.message : e);
    }
    partial = true;
    return null;
  };

  const [firms, volcanoes] = await Promise.all([inTime(loadFirms()), inTime(loadVolcanoes())]);
  return {
    fires: [...(firms?.fires ?? []), ...(volcanoes ?? [])],
    source: firms?.source ?? (volcanoes ? 'NASA-EONET' : 'Unknown'),
    partial,
    late,
  };
}

function parseCSV(csv: string): Fire[] {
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

  const fires: Fire[] = [];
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

