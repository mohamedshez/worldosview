import { NextResponse } from 'next/server';
import { LATE, withinBudget } from '@/lib/budget';
import { cached } from '@/lib/cacheHeaders';
import { sharedJson } from '@/lib/sharedCache';

const KEV_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * The CISA catalogue is a 2.7 MB file, over the data cache's entry limit, so
 * only the entries this route can show are kept.
 */
const loadKev = sharedJson('cisa-kev-recent-v1', 3600, async () => {
  const res = await fetch('https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json', {
    signal: AbortSignal.timeout(6000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`CISA KEV HTTP ${res.status}`);
  const all: Record<string, string>[] = (await res.json()).vulnerabilities || [];
  if (all.length === 0) throw new Error('CISA KEV came back empty');
  return {
    total: all.length,
    vulnerabilities: all
      .filter(v => Date.now() - new Date(v.dateAdded).getTime() <= KEV_WINDOW_MS)
      .map(v => ({
        id: v.cveID,
        name: v.vulnerabilityName,
        vendor: v.vendorProject,
        product: v.product,
        severity: 'CRITICAL',
        date: v.dateAdded,
        due: v.dueDate,
        source: 'CISA KEV',
      })),
  };
});

/**
 * Only a status word. A failure is an answer here, so it is kept like a success
 * instead of making every visitor wait for the same timeout.
 */
const shadowserverStatus = sharedJson('shadowserver-status-v1', 1800, async () => {
  try {
    const res = await fetch('https://dashboard.shadowserver.org/statistics/combined/map/', {
      signal: AbortSignal.timeout(4000),
      cache: 'no-store',
      headers: { 'Accept': 'application/json' },
    });
    await res.body?.cancel();
    return res.ok ? 'active' : 'unavailable';
  } catch {
    return 'unavailable';
  }
});

const SOURCE_BUDGET_MS = 800;

// Cyber threat intelligence from public feeds
// Inspired by WorldMonitor's infrastructure tracking

export async function GET() {
  try {
    const results: any = { threats: [], stats: {}, timestamp: new Date().toISOString() };

    // Both sources are independent, so they load side by side.
    const loadCisa = async () => {
    // 1. CISA Known Exploited Vulnerabilities (authoritative US govt source)
    try {
      const kev = await withinBudget(loadKev(), SOURCE_BUDGET_MS);
      if (kev === LATE) return;
      const { vulnerabilities, total } = kev;
      const recent = vulnerabilities
        .filter(v => Date.now() - new Date(v.date).getTime() <= KEV_WINDOW_MS)
        .slice(0, 10);
      results.threats.push(...recent);
      results.stats.cisa_total = total;
    } catch (e) { console.warn('[OSIRIS] Suppressed error:', e instanceof Error ? e.message : e); }
    };

    const loadShadowserver = async () => {
    // 2. Shadowserver honeypot stats (global attack surface)
      const status = await withinBudget(shadowserverStatus(), SOURCE_BUDGET_MS);
      if (status !== LATE) results.stats.shadowserver = status;
    };

    await Promise.all([loadCisa(), loadShadowserver()]);

    // 3. Aggregate stats
    results.stats.active_cves = results.threats.length;
    results.stats.threat_level = results.threats.length >= 8 ? 'CRITICAL' : results.threats.length >= 4 ? 'HIGH' : 'ELEVATED';

    return NextResponse.json(results, cached(results.stats.cisa_total ? 'slow' : 'thin'));
  } catch {
    return NextResponse.json({ threats: [], stats: {}, error: 'Failed' }, { status: 500 });
  }
}
