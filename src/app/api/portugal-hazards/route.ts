import { NextResponse } from 'next/server';
import { cached } from '@/lib/cacheHeaders';
import { portugalHazards } from '@/lib/floodZones';

/**
 * OSIRIS — Hazard ratings for the districts and islands of Portugal.
 * ThinkHazard! sends no CORS headers and changes rarely, so the ratings are
 * stored here. Rebuild them with src/lib/data/fetch-portugal-hazards.mjs.
 */
export function GET() {
  return NextResponse.json({
    areas: portugalHazards,
    total: portugalHazards.length,
    source: 'ThinkHazard!, GFDRR / World Bank',
    license: 'CC BY',
  }, cached('slow'));
}
