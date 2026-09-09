import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = resolve(projectRoot, 'node_modules', 'maplibre-gl', 'dist');
const targetRoot = resolve(projectRoot, 'public', 'vendor', 'maplibre');
const workerFiles = ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs'];

await mkdir(targetRoot, { recursive: true });
await Promise.all(
  workerFiles.map((file) => copyFile(resolve(sourceRoot, file), resolve(targetRoot, file))),
);

console.log(`Synced MapLibre worker files to ${targetRoot}`);
