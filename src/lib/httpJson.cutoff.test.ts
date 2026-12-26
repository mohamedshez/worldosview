import http from 'http';
import type { AddressInfo } from 'net';
import zlib from 'zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The helper is https-only; a plain local server stands in for the provider.
vi.mock('https', () => ({ default: { get: http.get } }));

import { httpText } from './httpJson';

let server: http.Server | undefined;
afterEach(() => { server?.closeAllConnections(); server?.close(); server = undefined; });

async function serve(handler: http.RequestListener): Promise<string> {
  server = http.createServer(handler);
  await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
}

const BODY = Array.from({ length: 5000 }, (_, i) => `row ${i} ${Math.sin(i)}`).join('\n');

describe('an answer that does not arrive whole', () => {
  it.each(['gzip', 'identity'])('fails when a %s body is cut off, instead of waiting forever', async encoding => {
    const bytes = encoding === 'gzip' ? zlib.gzipSync(BODY) : Buffer.from(BODY);
    const url = await serve((_req, res) => {
      res.writeHead(200, { 'Content-Encoding': encoding, 'Content-Length': bytes.length });
      res.write(bytes.subarray(0, bytes.length / 2), () => setTimeout(() => res.destroy(), 20));
    });
    await expect(httpText(url)).rejects.toThrow();
  }, 2000);

  it('gives up at the deadline on a body that only trickles in', async () => {
    const url = await serve((_req, res) => {
      res.writeHead(200);
      const drip = setInterval(() => res.write('x'), 20);
      res.on('close', () => clearInterval(drip));
    });
    await expect(httpText(url, { timeoutMs: 1000, deadlineMs: 150 })).rejects.toThrow('Upstream took too long');
  }, 2000);

  it('still reads a whole gzip body', async () => {
    const url = await serve((_req, res) => {
      res.writeHead(200, { 'Content-Encoding': 'gzip' });
      res.end(zlib.gzipSync(BODY));
    });
    expect(await httpText(url, { deadlineMs: 1500 })).toBe(BODY);
  });
});
