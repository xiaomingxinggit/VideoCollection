import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer, normalizePath, resolveConfig } from 'vite';

test('Vite blocks local collection data and HAR files on both URL paths and preserves its default exclusions', async (t) => {
  // Vite resolves /@fs/ against the current drive on Windows, which can differ from TEMP.
  const root = await mkdtemp(join(process.cwd(), '.video-vite-'));
  const protectedFiles = [
    '.sync-data/settings/playwright.json', '.sync-data/job-compass.json', '.sync-data/archive.json',
    '.sync-data/archive.tmp', 'capture.har', 'nested/capture.HAR',
  ];
  let vite;
  t.after(async () => {
    await vite?.close();
    await rm(root, { recursive: true, force: true });
  });
  for (const file of protectedFiles) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), '{"fixture":"private-test-data"}');
  }
  await writeFile(join(root, 'visible.txt'), 'ordinary asset');
  const defaults = await resolveConfig({ root, configFile: false }, 'serve');
  vite = await createServer({
    root, configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    logLevel: 'silent', server: { watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true },
  });
  for (const pattern of defaults.server.fs.deny) assert.ok(vite.config.server.fs.deny.includes(pattern), pattern);
  vite.httpServer.listen(0, '127.0.0.1');
  await once(vite.httpServer, 'listening');
  const base = 'http://127.0.0.1:' + vite.httpServer.address().port;
  for (const prefix of ['/', '/@fs/' + normalizePath(root) + '/']) {
    assert.equal(await (await fetch(base + prefix + 'visible.txt')).text(), 'ordinary asset');
    for (const file of protectedFiles) {
      const response = await fetch(base + prefix + file);
      assert.equal(response.status, 403, prefix + file);
      assert.doesNotMatch(await response.text(), /private-test-data/);
    }
  }
});
