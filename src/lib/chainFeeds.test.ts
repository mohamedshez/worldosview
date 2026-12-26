import { afterEach, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('@/lib/sanctions', () => ({ allEntries: async () => [] }));

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('answers within a second and says that a section is still loading', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  const { buildDailyBrief } = await import('./chainFeeds');
  const pending = buildDailyBrief(30);
  await vi.advanceTimersByTimeAsync(1000);
  const brief = await pending;
  expect(brief.partial).toBe(true);
  expect(brief.degraded.join()).toContain('still loading');
});
