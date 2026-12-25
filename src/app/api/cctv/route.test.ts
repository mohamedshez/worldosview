import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSourceCache } from '@/lib/sourceCache';

const cameraFetchers = vi.hoisted(() => ({
  utah: vi.fn(),
  oregon: vi.fn(),
}));

vi.mock('@/lib/sharedCache', () => ({
  sharedJson: (_key: string, _seconds: number, load: () => Promise<unknown>) => load,
}));
vi.mock('./utah', () => ({ fetchUtahCameras: cameraFetchers.utah }));
vi.mock('./oregon', () => ({ fetchOregonCameras: cameraFetchers.oregon }));

import { GET } from './route';

function camera(id: string, source: string) {
  return {
    id,
    lat: 40,
    lng: -111,
    name: id,
    city: 'Test City',
    country: 'US',
    feed_url: `https://example.com/${id}.jpg`,
    source,
  };
}

const utahCameras = [
  camera('utah-a-1', 'Utah A'),
  camera('utah-a-2', 'Utah A'),
  camera('utah-a-3', 'Utah A'),
  camera('utah-b-1', 'Utah B'),
];

const oregonCameras = [
  camera('oregon-a-1', 'Oregon A'),
  camera('oregon-a-2', 'Oregon A'),
  camera('oregon-b-1', 'Oregon B'),
  camera('oregon-b-2', 'Oregon B'),
];

beforeEach(() => {
  clearSourceCache();
  vi.clearAllMocks();
  cameraFetchers.utah.mockResolvedValue(utahCameras);
  cameraFetchers.oregon.mockResolvedValue(oregonCameras);
});

describe('GET /api/cctv response limit', () => {
  it.each(['', '0', '-1', '1.5', '7501', 'many'])(
    'rejects an invalid limit of %j before fetching upstreams',
    async invalidLimit => {
      const response = await GET(new Request(`http://localhost/api/cctv?region=utah&limit=${invalidLimit}`));
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body).toMatchObject({
        cameras: [],
        code: 'INVALID_LIMIT',
        limits: { default: 5000, max: 7500 },
      });
      expect(cameraFetchers.utah).not.toHaveBeenCalled();
    },
  );

  it('uses the safe default and reports complete response metadata', async () => {
    const response = await GET(new Request('http://localhost/api/cctv?region=utah'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      total: 4,
      returned: 4,
      available: 4,
      truncated: false,
      limit: 5000,
      sources: { 'Utah A': 3, 'Utah B': 1 },
      available_sources: { 'Utah A': 3, 'Utah B': 1 },
    });
  });

  it('accepts the documented hard maximum', async () => {
    const response = await GET(new Request('http://localhost/api/cctv?region=utah&limit=7500'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.limit).toBe(7500);
  });

  it('caps deterministically while alternating regions and sources', async () => {
    const response = await GET(new Request('http://localhost/api/cctv?region=utah,oregon&limit=6'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.cameras.map((item: { id: string }) => item.id)).toEqual([
      'utah-a-1',
      'oregon-a-1',
      'utah-b-1',
      'oregon-b-1',
      'utah-a-2',
      'oregon-a-2',
    ]);
    expect(body).toMatchObject({
      total: 6,
      returned: 6,
      available: 8,
      truncated: true,
      limit: 6,
      sources: { 'Utah A': 2, 'Utah B': 1, 'Oregon A': 2, 'Oregon B': 1 },
      available_sources: { 'Utah A': 3, 'Utah B': 1, 'Oregon A': 2, 'Oregon B': 2 },
    });
  });
});
