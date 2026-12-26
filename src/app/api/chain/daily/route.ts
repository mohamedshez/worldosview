import { NextResponse } from 'next/server';
import { cached } from '@/lib/cacheHeaders';
import { isRateLimited, getClientIp } from '@/lib/ssrf-guard';
import { buildDailyBrief } from '@/lib/chainFeeds';

/**
 * WorldOSView — Daily chain-threat brief.
 *
 * Aggregates on-chain exploits (DefiLlama), crypto/blockchain CVEs (NVD)
 * and the current OFAC-designated wallet snapshot into one digest. The `days`
 * window applies to exploits and CVEs; OFAC's legacy export has no per-wallet
 * designation dates.
 * Sections degrade independently and report why via `degraded`.
 */

export const maxDuration = 60;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const days = Math.min(120, Math.max(1, Math.round(Number(searchParams.get('days'))) || 30));

  if (isRateLimited(getClientIp(req), 30, 60_000)) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  try {
    const brief = await buildDailyBrief(days);
    // The upstreams move daily at most; an incomplete brief is retried soon.
    if (brief.partial) return NextResponse.json(brief, { headers: { 'Cache-Control': 'no-store' } });
    return NextResponse.json(brief, cached(brief.degraded.length ? 'thin' : 'slow'));
  } catch (e) {
    console.error('[OSIRIS] daily brief failed:', e);
    return NextResponse.json({ error: 'Failed to build daily brief' }, { status: 502 });
  }
}
