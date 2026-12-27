/**
 * Rebuilds src/lib/data/portugal-hazards.json from ThinkHazard! (GFDRR, World Bank).
 *
 *   node src/lib/data/fetch-portugal-hazards.mjs
 *
 * ThinkHazard! publishes a new edition every few years, so the ratings are kept
 * in the repo rather than fetched per visitor. The levels are CC BY. The area
 * borders are FAO GAUL and are not ours to pass on, so only a centre point is kept.
 */
import { writeFileSync } from 'node:fs';

const BASE = 'https://thinkhazard.org/en/report';
const REGIONS = [
  { code: 74578, region: 'Azores' },
  { code: 151, region: 'Madeira' },
  { code: 199, region: 'Mainland Portugal' },
];
const LEVELS = { HIG: 'high', MED: 'medium', LOW: 'low', VLO: 'very low' };
const SMALL_WORDS = new Set(['da', 'de', 'do', 'das', 'dos']);

async function json(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

/** "Ilha Do Faial (acores)" -> "Ilha do Faial" */
const tidyName = name => name
  .replace(/\s*\([^)]*\)\s*$/, '')
  .split(' ')
  .map((w, i) => (i > 0 && SMALL_WORDS.has(w.toLowerCase()) ? w.toLowerCase() : w))
  .join(' ');

/** Signed area and centroid of a ring in Web Mercator metres. */
function ringCentre(ring) {
  let area = 0, x = 0, y = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
    const cross = x1 * y2 - x2 * y1;
    area += cross; x += (x1 + x2) * cross; y += (y1 + y2) * cross;
  }
  return { size: Math.abs(area), x: x / (3 * area), y: y / (3 * area) };
}

/** Centre of the largest piece, as [lng, lat]. */
function centre(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const { x, y } = polygons.map(p => ringCentre(p[0])).sort((a, b) => b.size - a.size)[0];
  const R = 6378137;
  const deg = r => Math.round((r * 180 / Math.PI) * 1000) / 1000;
  return [deg(x / R), deg(2 * Math.atan(Math.exp(y / R)) - Math.PI / 2)];
}

const areas = [];
for (const { code, region } of REGIONS) {
  const { features } = await json(`${BASE}/${code}.geojson`);
  for (const f of features.filter(f => f.properties.code !== code)) {
    const report = await json(`${BASE}/${f.properties.code}.json`);
    const hazards = {};
    for (const { hazardtype, hazardlevel } of report) {
      const level = LEVELS[hazardlevel.mnemonic];
      if (level) hazards[hazardtype.hazardtype] = level;
      else if (hazardlevel.mnemonic !== 'no-data') throw new Error(`Unknown level ${hazardlevel.mnemonic}`);
    }
    const [lng, lat] = centre(f.geometry);
    areas.push({ id: f.properties.code, name: tidyName(f.properties.name), region, lat, lng, hazards, url: f.properties.url });
  }
}
if (areas.length < 25) throw new Error(`Only ${areas.length} areas came back`);
areas.sort((a, b) => a.id - b.id);
writeFileSync(new URL('./portugal-hazards.json', import.meta.url), `${JSON.stringify(areas, null, 2)}\n`);
console.log(`${areas.length} areas written`);
