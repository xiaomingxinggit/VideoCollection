import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { BrowserSettings } from '../server/collector/settings.mjs';

async function directory(t) {
  const dir = await mkdtemp(join(tmpdir(), 'video-settings-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('manual pairing needs no saved secret and only accepts Chrome profile names', async t => {
  const settings = new BrowserSettings(await directory(t));
  assert.deepEqual(await settings.view(), { profile: 'Default', hasToken: false });
  assert.deepEqual(await settings.patch({ profile: 'Profile 2' }), { profile: 'Profile 2', hasToken: false });
  for (const invalid of [null, [], {}, { profile: '../x' }, { profile: 'Profile 1?x' }, { profile: 'Profile 0' },
    { token: '' }, { token: true }, { clearToken: false }, { token: 'a'.repeat(40), clearToken: true },
    { profile: 'Default', url: 'https://example.org' }]) {
    await assert.rejects(settings.patch(invalid));
  }
  assert.deepEqual(await settings.read(), { profile: 'Profile 2', token: '' });
});

test('a failed encryption leaves the previous profile intact and hides underlying errors', async t => {
  const settings = new BrowserSettings(await directory(t), async () => { throw new Error('sensitive'); });
  await assert.rejects(settings.patch({ profile: 'Profile 2', token: 'a'.repeat(40) }),
    error => /加密/.test(error.message) && !error.message.includes('sensitive'));
  assert.deepEqual(await settings.view(), { profile: 'Default', hasToken: false });
});

test('Windows pairing persists only DPAPI ciphertext and supports replacing and removing the secret',
  { skip: process.platform !== 'win32' }, async t => {
    const dir = await directory(t);
    const settings = new BrowserSettings(dir);
    const first = 'test_'.repeat(8);
    const view = await settings.patch({ token: ' PLAYWRIGHT_MCP_EXTENSION_TOKEN=' + first + '\n' });
    assert.deepEqual(view, { profile: 'Default', hasToken: true });
    await settings.patch({ profile: 'Profile 8' });
    const restarted = new BrowserSettings(dir);
    assert.deepEqual(await restarted.read(), { profile: 'Profile 8', token: first });
    for (const file of await readdir(dir)) {
      const contents = await readFile(join(dir, file), 'utf8');
      assert.ok(!contents.includes(first) && !contents.includes(Buffer.from(first).toString('base64')));
    }
    const broken = new BrowserSettings(dir, async () => { throw new Error('sensitive'); });
    await assert.rejects(broken.read(), error => /解密/.test(error.message) && !error.message.includes('sensitive'));
    await settings.patch({ token: 'b'.repeat(40) });
    assert.equal((await restarted.read()).token, 'b'.repeat(40));
    await settings.patch({ clearToken: true });
    assert.deepEqual(await restarted.read(), { profile: 'Profile 8', token: '' });
  });
