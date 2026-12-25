import { NextResponse } from 'next/server';
import { LATE, withinBudget } from '@/lib/budget';
import { cached } from '@/lib/cacheHeaders';
import { httpJson } from '@/lib/httpJson';
import { sharedJson } from '@/lib/sharedCache';

export const maxDuration = 20;

/**
 * OSIRIS — Region Dossier API
 * Country intelligence for any coordinate (right-click on map).
 *
 * Only the reverse geocode depends on the exact place. The article and the
 * country facts are the same for everybody asking about that country, so they
 * are shared, and a slow provider is left out of the answer rather than waited
 * for: `partial` tells the client to ask again, and the result is then ready.
 */

const DAY_S = 24 * 60 * 60;

/** Time the whole answer may take, once the place itself is known. */
const TOTAL_BUDGET_MS = 850;
const MIN_FACTS_BUDGET_MS = 250;

interface NominatimReverse {
  display_name?: string;
  address?: Record<string, string | undefined>;
}

type Binding = Record<string, { value: string } | undefined>;

const wikiSummary = (title: string) => sharedJson(`dossier-wiki-v1-${title}`, DAY_S, async () => {
  const wiki = await httpJson<{ title?: string; extract?: string; thumbnail?: { source?: string } }>(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    { timeoutMs: 5000 },
  );
  return {
    title: wiki.title,
    // Cut at a full word, so the summary never stops mid-word.
    extract: wiki.extract?.replace(/^([\s\S]{0,499})\s[\s\S]*$/, (all, start) => (all.length > 500 ? `${start}…` : all)),
    thumbnail: wiki.thumbnail?.source,
  };
})();

const countryFacts = (country: string) => sharedJson(`dossier-country-v1-${country}`, DAY_S, async () => {
  const safe = country.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const sparql = `
    SELECT ?leaderLabel ?population ?area ?capitalLabel ?regionLabel ?flagUrl (GROUP_CONCAT(DISTINCT ?langLabel; separator=", ") AS ?languages) (GROUP_CONCAT(DISTINCT ?currLabel; separator=", ") AS ?currencies)
    WHERE {
      ?country wdt:P31/wdt:P279* wd:Q6256;
               rdfs:label "${safe}"@en.
      OPTIONAL { ?country wdt:P6 ?leader. }
      OPTIONAL { ?country wdt:P1082 ?population. }
      OPTIONAL { ?country wdt:P2046 ?area. }
      OPTIONAL { ?country wdt:P36 ?capital. }
      OPTIONAL { ?country wdt:P30 ?region. }
      OPTIONAL { ?country wdt:P37 ?lang. }
      OPTIONAL { ?country wdt:P38 ?curr. }
      OPTIONAL { ?country wdt:P41 ?flagUrl. }
      SERVICE wikibase:label {
        bd:serviceParam wikibase:language "en".
        ?leader rdfs:label ?leaderLabel.
        ?capital rdfs:label ?capitalLabel.
        ?region rdfs:label ?regionLabel.
        ?lang rdfs:label ?langLabel.
        ?curr rdfs:label ?currLabel.
      }
    }
    GROUP BY ?leaderLabel ?population ?area ?capitalLabel ?regionLabel ?flagUrl
    LIMIT 1`;
  const wd = await httpJson<{ results?: { bindings?: Binding[] } }>(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
    { timeoutMs: 10_000 },
  );
  return wd.results?.bindings?.[0] ?? null;
})();

export async function GET(request: Request) {
  const started = Date.now();
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get('lat') || NaN);
  const lng = Number(searchParams.get('lng') || NaN);
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) {
    return NextResponse.json({ error: 'lat and lng must be valid coordinates' }, { status: 400 });
  }

  try {
    // The answer is only as precise as a state or province, so no more than
    // about a kilometre of precision leaves this server.
    const geo = await httpJson<NominatimReverse>(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat.toFixed(2)}&lon=${lng.toFixed(2)}&format=json&zoom=5&addressdetails=1&accept-language=en`,
      { timeoutMs: 3000 },
    );
    const addr = geo.address || {};
    const countryName = addr.country || '';
    // Open sea has no address. That is an answer, not a failure.
    const location = geo.address ? {
      city: addr.city || addr.town || addr.village || '',
      state: addr.state || addr.region || '',
      country: countryName,
      country_code: addr.country_code?.toUpperCase() || '',
      display_name: geo.display_name,
    } : {};

    let partial = false;
    let late = false;
    const budget = Math.max(MIN_FACTS_BUDGET_MS, TOTAL_BUDGET_MS - (Date.now() - started));
    const inTime = async <T>(name: string, work: Promise<T>): Promise<T | null> => {
      try {
        const value = await withinBudget(work, budget);
        if (value !== LATE) return value;
        late = true;
      } catch (e) {
        console.warn(`[OSIRIS] dossier: ${name} failed:`, e instanceof Error ? e.message : e);
      }
      partial = true;
      return null;
    };

    const article = (geo.address && (addr.city || addr.town || addr.village)) || countryName;
    const [wikipedia, facts] = await Promise.all([
      article ? inTime('Wikipedia', wikiSummary(article)) : null,
      countryName ? inTime('Wikidata', countryFacts(countryName)) : null,
    ]);

    return NextResponse.json({
      coordinates: { lat, lng },
      location,
      country: facts && {
        name: countryName,
        official_name: countryName,
        capital: facts.capitalLabel?.value,
        population: facts.population?.value ? parseInt(facts.population.value, 10) : undefined,
        area: facts.area?.value ? parseFloat(facts.area.value) : undefined,
        region: facts.regionLabel?.value,
        subregion: facts.regionLabel?.value,
        languages: facts.languages?.value ? facts.languages.value.split(', ') : [],
        currencies: facts.currencies?.value ? facts.currencies.value.split(', ') : [],
        flag_url: facts.flagUrl?.value,
        timezones: [],
      },
      head_of_state: facts?.leaderLabel ? {
        name: facts.leaderLabel.value,
        position: 'Head of government', // Wikidata P6
      } : null,
      wikipedia,
      partial,
      timestamp: new Date().toISOString(),
    }, late ? { headers: { 'Cache-Control': 'no-store' } } : cached(partial ? 'thin' : 'slow'));
  } catch (error) {
    console.error('Region dossier error:', error);
    return NextResponse.json({ error: 'Failed to fetch region data' }, { status: 502 });
  }
}
