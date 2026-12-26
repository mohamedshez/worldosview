import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The site's Content-Security-Policy blocks onclick="…" and the like, so a button that uses one does nothing. */
const INLINE_HANDLER = /<[a-z][^>]*?\son[a-z]+\s*=\s*["']/;

const files = ['src', 'public'].flatMap(root =>
  readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter(name => /\.(tsx?|html|js)$/.test(name) && !/\.test\.|^vendor/.test(name))
    .map(name => join(root, name)));

describe('inline event handlers', () => {
  it('are recognised', () => {
    expect('<button type="button" onclick="go()">').toMatch(INLINE_HANDLER);
    expect('<button onClick={go}>').not.toMatch(INLINE_HANDLER);
  });

  it('are not used anywhere in the site', () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files.filter(file => INLINE_HANDLER.test(readFileSync(file, 'utf8')))).toEqual([]);
  });
});
