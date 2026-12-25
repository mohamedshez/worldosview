import { describe, expect, it } from 'vitest';
import { cacheControl, cached } from './cacheHeaders';

describe('cacheHeaders', () => {
  it('lets the CDN answer from an old copy while it refreshes', () => {
    expect(cacheControl('feed')).toBe('public, s-maxage=60, stale-while-revalidate=3600');
    expect(cached('slow').headers['Cache-Control']).toBe('public, s-maxage=1800, stale-while-revalidate=86400');
  });

  it('drops an incomplete answer within half a minute', () => {
    expect(cacheControl('thin')).toBe('public, s-maxage=15, stale-while-revalidate=15');
  });
});
