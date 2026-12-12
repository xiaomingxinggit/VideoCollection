import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('serving the home page, archive list and collection status leaves browser and export engines unloaded', async t => {
  const loaded = new Set();
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (['playwright-core', 'xlsx', 'fflate'].includes(specifier)) loaded.add(specifier);
      return next(specifier, context);
    },
  });
  t.after(() => hooks.deregister());
  const { createSyncServer } = await import('../server/sync-server.mjs');
  const dataDir = await mkdtemp(join(tmpdir(), 'video-startup-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  await writeFile(join(dataDir, 'index.html'), '<main>Test</main>');
  const server = await createSyncServer({ dataDir, distDir: dataDir });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  for (const path of ['/', '/api/sync/files', '/api/collection']) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + path);
    assert.equal(response.status, 200);
    await response.text();
  }
  assert.deepEqual([...loaded], []);
});

test('home and status open before archive validation, but broken history blocks collection and clearing', async t => {
  const { createSyncServer } = await import('../server/sync-server.mjs');
  const dataDir = await mkdtemp(join(tmpdir(), 'video-history-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  await writeFile(join(dataDir, 'index.html'), '<main>Test</main>');
  const broken = join(dataDir, 'a'.repeat(64) + '.json');
  await writeFile(broken, '{');
  const server = await createSyncServer({ dataDir, distDir: dataDir, collectorOptions: {
    connect: async () => { throw new Error('A broken archive must not start Chrome'); },
  } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  assert.equal(await (await fetch(base)).text(), '<main>Test</main>');
  assert.equal((await fetch(base + '/api/collection')).status, 200);
  const { token } = await (await fetch(base + '/api/sync/connection')).json();
  const headers = { 'X-Video-Collection-Token': token, 'Content-Type': 'application/json' };
  const body = JSON.stringify({
    source: 'all', selection: 'all', period: { startDate: '2026-01-01', endDate: '2026-01-31' },
  });
  const files = base + '/api/sync/files';
  assert.equal((await fetch(files)).status, 500);
  assert.equal((await fetch(base + '/api/collection/start', { method: 'POST', headers, body })).status, 500);
  assert.equal((await fetch(files, { method: 'DELETE', headers })).status, 500);
  assert.equal(await readFile(broken, 'utf8'), '{');
  assert.deepEqual((await (await fetch(base + '/api/collection')).json()).jobs, {});
  await rm(broken);
  assert.deepEqual(await (await fetch(files)).json(), { files: [] });
});
