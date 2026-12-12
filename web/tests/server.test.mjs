import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import fs, { mkdir, mkdtemp, readFile, readdir, rm, rmdir, unlink, writeFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { openArchive, createSyncServer } from '../server/sync-server.mjs';

function rawRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const outgoing = request(url, options, (response) => {
      response.resume();
      response.on('end', () => resolve(response.statusCode));
    });
    outgoing.on('error', reject);
    outgoing.end();
  });
}

function payload() {
  const common = {
    schemaVersion: 1, complete: true, shop: { key: 'v1:shop', name: '测试店铺' },
    startDate: '2026-11-01', endDate: '2026-11-30', collectedAt: '2026-12-02T06:30:00Z', scanned: 1,
  };
  return { schemaVersion: 1, snapshots: [
    { ...common, source: 'qianchuan', scope: 'v1:account', rows: [{
      promotionType: '推商品', materialId: '123', title: '测试视频 ww', spendYuan: 1500.25, impressions: 25000,
    }] },
    { ...common, source: 'compass', scope: 'v1:compass', rows: [{ title: '测试视频 ww', watchCount: 35000 }] },
  ] };
}

async function fixture(t, collectorOptions = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'video-sync-test-'));
  let server, archive;
  const close = async () => {
    if (!server?.listening) return;
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  };
  const start = async () => {
    archive = await openArchive(dataDir);
    server = await createSyncServer({ dataDir, archive, collectorOptions });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const { token } = await (await fetch(`${base}/api/sync/connection`)).json();
    return { base, token };
  };
  let connection = await start();
  t.after(async () => { await close(); await rm(dataDir, { recursive: true, force: true }); });
  return {
    dataDir,
    get base() { return connection.base; },
    get server() { return server; },
    async restart() { await close(); connection = await start(); },
    save: (value = payload()) => archive.save(value),
    async command(action, body = {}, headers = {}) {
      return fetch(connection.base + '/api/collection/' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Video-Collection-Token': connection.token, ...headers },
        body: JSON.stringify(body),
      });
    },
    async list() { return (await fetch(`${connection.base}/api/sync/files`)).json(); },
    async clear(headers = {}) {
      return fetch(`${connection.base}/api/sync/files`, {
        method: 'DELETE', headers: { 'X-Video-Collection-Token': connection.token, ...headers },
      });
    },
  };
}

test('sync persists canonical data and downloads each Qianchuan bucket with Douyin last', async (t) => {
  const app = await fixture(t);
  const body = payload();
  body.cookies = 'not-persisted';
  const [qianchuan, compass] = body.snapshots;
  qianchuan.signedUrl = 'not-persisted';
  qianchuan.shop.token = 'not-persisted';
  const [mainRow] = qianchuan.rows;
  const lowImpressions = {
    promotionType: '推直播间', materialId: '234', title: '测试低展现 ww',
    spendYuan: 1280.15, impressions: 15000, bucket: 'lowImpressions',
  };
  const lowSpend = {
    promotionType: '推商品', materialId: '345', title: '测试低消耗 ww',
    spendYuan: 800.25, impressions: 21000, bucket: 'lowSpend',
  };
  qianchuan.rows.push(lowImpressions, lowSpend);
  qianchuan.scanned = qianchuan.rows.length;
  qianchuan.rows[0] = { ...mainRow, credentials: 'not-persisted' };
  compass.rows[0].bucket = 'lowSpend';
  const { file } = await app.save(body);
  assert.equal(file.source, undefined);
  assert.equal(file.shopName, '测试店铺');
  assert.equal(file.rowCount, 4);
  assert.equal(file.startDate, '2026-11-01');
  assert.match(file.name, /^测试店铺-抖店\+千川-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.xlsx$/);
  const stored = await readFile(join(app.dataDir, `${file.id}.json`), 'utf8');
  assert.doesNotMatch(stored, /not-persisted|cookies|signedUrl|credentials|token/);
  const detail = await (await fetch(`${app.base}/api/sync/files/${file.id}`)).json();
  assert.deepEqual(detail.snapshots[0].rows, [mainRow, lowImpressions, lowSpend]);
  assert.deepEqual(detail.snapshots[1].rows, [{ title: '测试视频 ww', watchCount: 35000 }]);
  const download = await fetch(`${app.base}/api/sync/files/${file.id}/download`);
  assert.equal(download.status, 200);
  const workbook = XLSX.read(await download.arrayBuffer());
  assert.deepEqual(workbook.SheetNames, ['千川素材', '千川低展现', '千川低消耗', '自营视频']);
  for (const [sheet, row] of [['千川素材', mainRow], ['千川低展现', lowImpressions], ['千川低消耗', lowSpend]]) {
    assert.deepEqual(XLSX.utils.sheet_to_json(workbook.Sheets[sheet], { header: 1 }), [
      ['推广类型', '素材 ID', '素材名称', '消耗（元）', '展现（次）'],
      [row.promotionType, row.materialId, row.title, row.spendYuan, row.impressions],
    ]);
  }
  assert.equal(workbook.Sheets['自营视频'].B2.v, 35000);
  const provenance = JSON.parse(workbook.Custprops.VideoCollectionSync);
  assert.equal(provenance.schemaVersion, 1);
  assert.deepEqual(provenance.file, file);
  assert.deepEqual(provenance.sources, detail.snapshots.map(({ source, scope, startDate, endDate, collectedAt }) => ({ source, scope, startDate, endDate, collectedAt })));
  await app.restart();
  assert.deepEqual((await app.list()).files, [file]);
  assert.deepEqual(await (await fetch(`${app.base}/api/sync/files/${file.id}`)).json(), detail);
});

test('each platform can sync its own shop, period and capture time and download its detail sheet after restart', async (t) => {
  const app = await fixture(t);
  const [qianchuan, compass] = payload().snapshots;
  compass.shop = { key: 'v1:othershop', name: '另一家店铺' };
  compass.startDate = '2026-10-01';
  compass.endDate = '2026-10-31';
  compass.collectedAt = '2026-11-04T06:30:00Z';
  const cases = [
    { snapshot: qianchuan, label: '千川', sheet: '千川素材', cell: 'D2', value: 1500.25 },
    { snapshot: compass, label: '抖店', sheet: '自营视频', cell: 'B2', value: 35000 },
  ];
  const files = [];
  for (const { snapshot, label } of cases) {
    const { file } = await app.save({ schemaVersion: 1, snapshots: [snapshot] });
    assert.equal(file.source, snapshot.source);
    assert.equal(file.shopName, snapshot.shop.name);
    assert.equal(file.startDate, snapshot.startDate);
    assert.equal(file.endDate, snapshot.endDate);
    assert.equal(file.rowCount, 1);
    assert.match(file.name, new RegExp(`^${snapshot.shop.name}-${label}-\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}-\\d{2}\\.xlsx$`));
    files.push(file);
  }
  assert.notEqual(files[0].id, files[1].id);

  await app.restart();
  assert.deepEqual(new Map((await app.list()).files.map((file) => [file.id, file])), new Map(files.map((file) => [file.id, file])));
  for (const [index, { snapshot, sheet, cell, value }] of cases.entries()) {
    const file = files[index];
    const detail = await (await fetch(`${app.base}/api/sync/files/${file.id}`)).json();
    assert.deepEqual(detail.file, file);
    assert.equal(detail.snapshots.length, 1);
    assert.equal(detail.snapshots[0].source, snapshot.source);
    const download = await fetch(`${app.base}/api/sync/files/${file.id}/download`);
    assert.equal(download.status, 200);
    const workbook = XLSX.read(await download.arrayBuffer());
    assert.deepEqual(workbook.SheetNames, snapshot.source === 'qianchuan' ? [sheet, '千川低展现', '千川低消耗'] : [sheet]);
    assert.equal(workbook.Sheets[sheet][cell].v, value);
    if (snapshot.source === 'qianchuan') {
      assert.equal(Object.hasOwn(detail.snapshots[0].rows[0], 'bucket'), false);
      assert.equal(workbook.Sheets['千川低展现']['!ref'], 'A1:E1');
      assert.equal(workbook.Sheets['千川低消耗']['!ref'], 'A1:E1');
    }
    assert.deepEqual(JSON.parse(workbook.Custprops.VideoCollectionSync).file, file);
  }
});

test('independent sync updates the same source, scope and period and keeps distinct identities separate', async (t) => {
  const app = await fixture(t);
  const [snapshot] = payload().snapshots;
  const body = { schemaVersion: 1, snapshots: [snapshot] };
  const initial = (await app.save(body)).file;
  assert.deepEqual((await app.save(body)).file, initial);

  const [replacement] = structuredClone(body.snapshots);
  replacement.collectedAt = '2026-12-02T07:00:00Z';
  replacement.rows[0].spendYuan = 2000;
  const updated = (await app.save({ schemaVersion: 1, snapshots: [replacement] })).file;
  assert.equal(updated.id, initial.id);
  assert.notEqual(updated.revision, initial.revision);
  await assert.rejects(app.save(body), { status: 409 });

  const newPeriod = { ...replacement, startDate: '2026-11-02' };
  const newScope = { ...replacement, scope: 'v1:otheraccount' };
  for (const other of [newPeriod, newScope]) {
    const { file } = await app.save({ schemaVersion: 1, snapshots: [other] });
    assert.notEqual(file.id, initial.id);
  }
  assert.equal((await app.list()).files.length, 3);
});

test('retries are idempotent, new captures replace the same pair, distinct accounts remain separate', async (t) => {
  const app = await fixture(t);
  const initial = (await app.save()).file;
  const repeated = (await app.save()).file;
  assert.deepEqual(repeated, initial);
  const updated = payload();
  updated.snapshots[0].rows[0].spendYuan = 2000;
  updated.snapshots.forEach((item) => { item.collectedAt = '2026-12-02T07:00:00Z'; });
  const fresh = (await app.save(updated)).file;
  assert.equal(fresh.id, initial.id);
  assert.notEqual(fresh.revision, initial.revision);
  assert.equal((await app.list()).files.length, 1);
  await assert.rejects(app.save(), { status: 409 });
  updated.snapshots[0].scope = 'v1:secondaccount';
  await app.save(updated);
  assert.equal((await app.list()).files.length, 2);
  assert.equal((await readdir(app.dataDir)).filter((name) => name.endsWith('.json')).length, 2);
});

test('invalid periods, mismatched shops, stale pairs and invalid metrics are rejected', async (t) => {
  const app = await fixture(t);
  const changes = [
    (body) => { body.snapshots[1].endDate = '2026-11-29'; },
    (body) => { body.snapshots[1].shop = { key: 'v1:other', name: '测试店铺' }; },
    (body) => { body.snapshots[1].collectedAt = '2026-11-29T00:00:00Z'; },
    (body) => { body.snapshots[0].rows[0].spendYuan = -1; },
    (body) => { body.snapshots[0].rows[0].bucket = 'unknown'; },
    (body) => { body.snapshots[0].rows[0].bucket = null; },
    (body) => { body.snapshots[1].rows[0].watchCount = 2.5; },
    (body) => { body.snapshots[0].startDate = '2026-02-30'; },
    (body) => { body.snapshots[0].complete = false; },
    (body) => { body.snapshots[0].scope = '../../outside'; },
    (body) => { body.snapshots[1] = structuredClone(body.snapshots[0]); },
  ];
  for (const change of changes) {
    const body = payload();
    change(body);
    await assert.rejects(app.save(body), { status: 400 });
  }
  assert.equal((await app.list()).files.length, 0);
});

test('independent sync rejects invalid sources and metrics', async (t) => {
  const app = await fixture(t);
  const [qianchuan, compass] = payload().snapshots;
  qianchuan.rows[0].spendYuan = -1;
  compass.rows[0].watchCount = 2.5;
  for (const snapshots of [[], [{ ...qianchuan, source: 'unsupported' }], [qianchuan], [compass]]) {
    await assert.rejects(app.save({ schemaVersion: 1, snapshots }), { status: 400 });
  }
  assert.equal((await app.list()).files.length, 0);
});

test('completed empty captures remain valid', async (t) => {
  const app = await fixture(t);
  const body = payload();
  body.snapshots.forEach((snapshot) => { snapshot.rows = []; snapshot.scanned = 0; });
  const { file } = await app.save(body);
  assert.equal(file.rowCount, 0);
  const download = await fetch(`${app.base}/api/sync/files/${file.id}/download`);
  const workbook = XLSX.read(await download.arrayBuffer());
  assert.equal(workbook.Sheets['千川素材']['!ref'], 'A1:E1');
  assert.equal(workbook.Sheets['千川低展现']['!ref'], 'A1:E1');
  assert.equal(workbook.Sheets['千川低消耗']['!ref'], 'A1:E1');
  assert.equal(workbook.Sheets['自营视频']['!ref'], 'A1:B1');
});

test('token, request origin and host checks guard local data and responses have no CORS grant', async (t) => {
  const app = await fixture(t);
  assert.equal((await app.command('start', {}, { 'X-Video-Collection-Token': '' })).status, 401);
  assert.equal((await app.command('start', {}, { Origin: 'https://untrusted.example' })).status, 403);
  assert.equal(await rawRequest(`${app.base}/api/sync/files`, { headers: { Host: 'attacker.example' } }), 403);
  const blocked = await fetch(`${app.base}/api/sync/connection`, { headers: { Origin: 'https://untrusted.example' } });
  assert.equal(blocked.status, 403);
  for (const origin of ['https://qianchuan.jinritemai.com', 'https://compass.jinritemai.com']) {
    for (const endpoint of ['sync/connection', 'collection', 'sync/files']) {
      assert.equal((await fetch(app.base + '/api/' + endpoint, { headers: { Origin: origin } })).status, 403);
    }
    assert.equal((await app.command('test', {}, { Origin: origin })).status, 403);
  }
  const local = await fetch(app.base + '/api/sync/connection');
  assert.equal(local.headers.get('access-control-allow-origin'), null);
  const { token } = await local.json();
  const oldPost = await fetch(app.base + '/api/sync/files', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Video-Collection-Token': token },
    body: JSON.stringify(payload()),
  });
  assert.equal(oldPost.status, 404);
  assert.equal(await rawRequest(app.base + '/api/collection/start', { method: 'POST', headers: {
    'Content-Type': 'application/json', 'Content-Length': '65536', 'X-Video-Collection-Token': token,
  } }), 413);
});

test('clearing removes only tracked records, persists after restart and allows syncing again', async (t) => {
  const app = await fixture(t);
  const files = [];
  for (const snapshot of payload().snapshots) {
    files.push((await app.save({ schemaVersion: 1, snapshots: [snapshot] })).file);
  }
  const unknownRecord = `${'f'.repeat(64)}.json`;
  await writeFile(join(app.dataDir, 'notes.json'), 'keep notes');
  await writeFile(join(app.dataDir, unknownRecord), 'untracked file');
  await mkdir(join(app.dataDir, 'other'));
  await writeFile(join(app.dataDir, 'other', 'keep.txt'), 'keep nested');

  const response = await app.clear();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { cleared: 2 });
  assert.deepEqual((await app.list()).files, []);
  for (const file of files) {
    assert.equal((await fetch(`${app.base}/api/sync/files/${file.id}`)).status, 404);
    assert.equal((await fetch(`${app.base}/api/sync/files/${file.id}/download`)).status, 404);
  }
  assert.deepEqual((await readdir(app.dataDir)).sort(), [unknownRecord, 'notes.json', 'other'].sort());
  assert.equal(await readFile(join(app.dataDir, unknownRecord), 'utf8'), 'untracked file');
  assert.equal(await readFile(join(app.dataDir, 'notes.json'), 'utf8'), 'keep notes');
  assert.equal(await readFile(join(app.dataDir, 'other', 'keep.txt'), 'utf8'), 'keep nested');
  assert.deepEqual(await (await app.clear()).json(), { cleared: 0 });

  await unlink(join(app.dataDir, unknownRecord));
  await app.restart();
  assert.deepEqual((await app.list()).files, []);
  await app.save();
  assert.equal((await app.list()).files.length, 1);
  assert.deepEqual(await (await app.clear()).json(), { cleared: 1 });
});

test('clearing requires the connection token and a local request origin', async (t) => {
  const app = await fixture(t);
  const { file } = await app.save();
  for (const token of ['', 'invalid', '0'.repeat(64)]) {
    assert.equal((await app.clear({ 'X-Video-Collection-Token': token })).status, 401);
  }
  for (const origin of ['https://untrusted.example', 'https://qianchuan.jinritemai.com', 'https://compass.jinritemai.com']) {
    assert.equal((await app.clear({ Origin: origin })).status, 403);
  }
  assert.equal(await rawRequest(`${app.base}/api/sync/files`, { method: 'DELETE', headers: { Host: 'attacker.example' } }), 403);
  assert.deepEqual((await app.list()).files, [file]);
  const response = await app.clear({ Origin: app.base });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(await response.json(), { cleared: 1 });
  assert.equal((await app.clear({ Origin: 'http://localhost:5173' })).status, 200);
});

test('failed deletion reports an error and keeps remaining records consistent for retry', async (t) => {
  const app = await fixture(t);
  const first = (await app.save()).file;
  const other = payload();
  other.snapshots[0].scope = 'v1:other';
  const second = (await app.save(other)).file;
  const target = join(app.dataDir, `${second.id}.json`);
  const original = await readFile(target);
  await unlink(target);
  await mkdir(target);
  await writeFile(join(target, 'keep.txt'), 'keep directory');

  const response = await app.clear();
  assert.equal(response.status, 500);
  assert.match((await response.json()).error, /处理失败/);
  assert.deepEqual((await app.list()).files, [second]);
  await assert.rejects(readFile(join(app.dataDir, `${first.id}.json`)), { code: 'ENOENT' });
  assert.equal(await readFile(join(target, 'keep.txt'), 'utf8'), 'keep directory');

  await unlink(join(target, 'keep.txt'));
  await rmdir(target);
  await writeFile(target, original);
  assert.deepEqual(await (await app.clear()).json(), { cleared: 1 });
  assert.deepEqual((await app.list()).files, []);
  await app.save();
});

test('clearing and syncing share the same write queue in both directions', async (t) => {
  const app = await fixture(t);
  const releases = [];
  t.after(() => {
    releases.forEach(release => release());
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  function delayOperation(name) {
    let started;
    let release;
    const reached = new Promise(resolve => { started = resolve; });
    const gate = new Promise(resolve => { release = resolve; });
    const original = fs[name];
    t.mock.method(fs, name, async (...args) => {
      started();
      await gate;
      return original(...args);
    });
    syncBuiltinESMExports();
    releases.push(release);
    return { reached, release };
  }

  const writing = delayOperation('writeFile');
  const post = app.save();
  await writing.reached;
  const deleteReceived = once(app.server, 'request');
  const clear = app.clear();
  await deleteReceived;
  writing.release();
  await post;
  assert.deepEqual(await (await clear).json(), { cleared: 1 });
  assert.deepEqual((await app.list()).files, []);

  await app.save();
  const deleting = delayOperation('unlink');
  const nextClear = app.clear();
  await deleting.reached;
  const nextPost = app.save();
  deleting.release();
  assert.deepEqual(await (await nextClear).json(), { cleared: 1 });
  await nextPost;
  assert.equal((await app.list()).files.length, 1);
  await app.restart();
  assert.equal((await app.list()).files.length, 1);
});

test('client starts collection through HTTP, retains completed Excel files and isolates connection settings', async t => {
  const release = Promise.withResolvers();
  const app = await fixture(t, {
    connect: async () => ({ page: {}, async close() {}, async enter() {} }),
    async collectTarget({ onIdentity, target, period }) {
      await onIdentity({ name: target, accountId: 'private-account', shopId: 'private-shop' });
      await release.promise;
      return { ...payload().snapshots[0], ...period };
    },
  });
  const state = async () => (await fetch(app.base + '/api/collection')).json();
  assert.equal((await state()).settings.profile, 'Default');
  assert.equal((await app.command('settings', { profile: '../other' })).status, 400);
  assert.equal((await app.command('settings', { profile: 'Profile 2' })).status, 200);
  assert.deepEqual((await state()).settings, { profile: 'Profile 2', hasToken: false });
  assert.equal((await app.command('test')).status, 200);
  const selection = (await state()).targets.qianchuan[0];
  const start = await app.command('start', {
    source: 'qianchuan', selection, period: { startDate: '2026-11-01', endDate: '2026-11-30' },
  });
  assert.equal(start.status, 200);
  assert.equal((await app.clear()).status, 409);
  release.resolve();
  for (let i = 0; i < 200 && (await state()).active; i++) await new Promise(resolve => setTimeout(resolve, 5));
  const job = (await state()).jobs.qianchuan;
  assert.equal(job.phase, 'complete');
  const [file] = (await app.list()).files;
  assert.equal(file.id, job.completed[0].fileId);
  assert.equal(file.accountName, selection);
  const zip = await fetch(app.base + '/api/collection/qianchuan/' + job.id + '/download');
  assert.equal(zip.status, 200);
  const { unzipSync } = await import('fflate');
  const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  assert.equal(Object.keys(entries).length, 1);
  const workbook = XLSX.read(Object.values(entries)[0]);
  assert.equal(JSON.parse(workbook.Custprops.VideoCollectionSync).file.id, file.id);
  await app.restart();
  assert.equal((await state()).jobs.qianchuan.phase, 'complete');
  assert.equal((await state()).settings.profile, 'Profile 2');
  assert.equal((await app.clear()).status, 200);
  assert.deepEqual((await state()).jobs, {});
  assert.equal((await state()).settings.profile, 'Profile 2');
});
