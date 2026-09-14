import { build } from 'esbuild';
import { cp, mkdir, readdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
// dist's top-level files are the original, authored game. These three children
// are generated output only; never recursively copy them back into themselves.
for (const name of ['client', 'server', '.openai']) {
  const target = path.resolve(dist, name);
  if (path.dirname(target) !== dist) throw new Error('Invalid build target');
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
}
for (const entry of await readdir(dist, { withFileTypes: true })) {
  if (['client', 'server', '.openai'].includes(entry.name)) continue;
  await cp(path.join(dist, entry.name), path.join(dist, 'client', entry.name), { recursive: true });
}
await build({ entryPoints: [path.join(root, 'server/worker.js')], outfile: path.join(dist, 'server/index.js'), bundle: true, format: 'esm', platform: 'browser', target: 'es2022', sourcemap: false, minify: false });
const hosting = JSON.parse(await readFile(path.join(root, '.openai/hosting.json'), 'utf8'));
delete hosting.static;
hosting.d1 = 'DB';
hosting.r2 = 'BUCKET';
await writeFile(path.join(dist, '.openai/hosting.json'), JSON.stringify(hosting, null, 2) + '\n');
await cp(path.join(root, 'drizzle'), path.join(dist, '.openai/drizzle'), { recursive: true });
await writeFile(path.join(dist, 'server/wrangler.json'), JSON.stringify({
  name: 'everwild-voxel', main: 'index.js', compatibility_date: '2026-09-01',
  assets: { directory: '../client', binding: 'ASSETS', run_worker_first: ['/api/*'] },
}, null, 2));
console.log('Built Worker, public game assets, and database migrations.');
