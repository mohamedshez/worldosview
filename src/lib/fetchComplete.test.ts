import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchComplete } from './fetchComplete';

const answers = (...list: Response[]) => {
  const fetch = vi.fn(async () => list.shift()!);
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('fetchComplete', () => {
  it('asks again until the answer is complete', async () => {
    const fetch = answers(Response.json({ partial: true }), Response.json({ partial: false, n: 1 }));
    const seen: object[] = [];
    const done = fetchComplete('/x', d => seen.push(d));
    await vi.runAllTimersAsync();
    await done;
    expect(seen).toEqual([{ partial: true }, { partial: false, n: 1 }]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives up after three incomplete answers', async () => {
    const fetch = answers(...Array.from({ length: 5 }, () => Response.json({ pending: true })));
    const done = fetchComplete('/x', () => {});
    await vi.runAllTimersAsync();
    await done;
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('stops when the user has moved on', async () => {
    let current = true;
    const fetch = answers(Response.json({ partial: true }), Response.json({}));
    const done = fetchComplete('/x', () => { current = false; }, () => current);
    await vi.runAllTimersAsync();
    await done;
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('reports a failed first request', async () => {
    answers(new Response(null, { status: 502 }));
    await expect(fetchComplete('/x', () => {})).rejects.toThrow('HTTP 502');
  });
});
