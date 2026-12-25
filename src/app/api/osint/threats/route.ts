import { NextResponse } from 'next/server';
import { cached } from '@/lib/cacheHeaders';
import { isRateLimited, getClientIp } from '@/lib/ssrf-guard';

const OTX = 'https://otx.alienvault.com/api/v1';

function warn(e: unknown) {
  console.warn('[OSIRIS] Suppressed error:', e instanceof Error ? e.message : e);
}

/** Recent public pulses. OTX may want a key for either feed; the first that answers wins. */
async function recentPulses() {
  for (const path of ['pulses/subscribed?limit=10&page=1', 'pulses/activity?limit=10']) {
    const res = await fetch(`${OTX}/${path}`, {
      signal: AbortSignal.timeout(4000),
      headers: { 'Accept': 'application/json' },
      next: { revalidate: 900 },
    });
    if (!res.ok) continue;
    const data = await res.json();
    return (data.results || []).slice(0, 10).map((p: any) => ({
      name: p.name,
      description: p.description?.slice(0, 200),
      created: p.created,
      modified: p.modified,
      tags: p.tags?.slice(0, 5),
      adversary: p.adversary,
      targeted_countries: p.targeted_countries,
      indicators_count: p.indicator_count,
    }));
  }
  return undefined;
}

/** The list has one address per line, so compare lines: 1.2.3.4 is not 1.2.3.45. */
async function isTorExit(ip: string) {
  const res = await fetch('https://check.torproject.org/torbulkexitlist', {
    signal: AbortSignal.timeout(4000),
    next: { revalidate: 1800 },
  });
  if (!res.ok) return undefined;
  return (await res.text()).split('\n').some(line => line.trim() === ip);
}

async function otxIndicator(query: string, isIP: boolean) {
  const type = isIP ? 'IPv4' : 'domain';
  const res = await fetch(`${OTX}/indicators/${type}/${encodeURIComponent(query)}/general`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return undefined;
  const data = await res.json();
  if (isIP) {
    return {
      reputation: data.reputation,
      pulse_count: data.pulse_info?.count || 0,
      country: data.country_name,
      asn: data.asn,
    };
  }
  return {
    pulse_count: data.pulse_info?.count || 0,
    whois: data.whois ? {
      registrar: data.whois.registrar,
      creation_date: data.whois.creation_date,
      expiration_date: data.whois.expiration_date,
    } : null,
  };
}

// Threat Intelligence — AlienVault OTX public pulse feed + Tor exit nodes
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('query'); // Optional: IP or domain to check
  
  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp, 20, 60_000)) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }
  
  try {
    const results: any = { timestamp: new Date().toISOString() };

    const isIP = !!query && /^(\d{1,3}\.){3}\d{1,3}$/.test(query);

    // Independent sources, so ask them together; each may fail on its own.
    const [pulses, tor, otx] = await Promise.all([
      recentPulses().catch(e => { warn(e); return undefined; }),
      isIP ? isTorExit(query).catch(() => null) : undefined,
      query ? otxIndicator(query, isIP).catch(e => { warn(e); return undefined; }) : undefined,
    ]);
    if (pulses) results.pulses = pulses;
    if (tor !== undefined) results.tor_exit_node = tor;
    if (otx) results.otx = otx;

    results.threat_level = (results.otx?.pulse_count || 0) > 5 ? 'HIGH' :
                           (results.otx?.pulse_count || 0) > 0 ? 'MEDIUM' : 'LOW';

    const incomplete = query && (!otx || (isIP && typeof tor !== 'boolean'));
    return NextResponse.json(results, cached(incomplete ? 'thin' : 'lookup'));
  } catch {
    return NextResponse.json({ error: 'Threat lookup failed' }, { status: 500 });
  }
}
