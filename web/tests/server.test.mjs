import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { createSyncServer } from '../server/sync-server.mjs';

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

async function fixture(t) {
  const dataDir = await mkdtemp(join(tmpdir(), 'video-sync-test-'));
  let server;
  const close = async () => {
    if (!server?.listening) return;
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  };
  const start = async () => {
    server = await createSyncServer({ dataDir });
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
    async restart() { await close(); connection = await start(); },
    async post(value = payload(), headers = {}) {
      return fetch(`${connection.base}/api/sync/files`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Video-Collection-Token': connection.token, ...headers },
        body: JSON.stringify(value),
      });
    },
    async list() { return (await fetch(`${connection.base}/api/sync/files`)).json(); },
  };
}

test('sync persists only canonical data and downloads the two original detail sheets', async (t) => {
  const app = await fixture(t);
  const body = payload();
  body.cookies = 'not-persisted';
  body.snapshots[0].signedUrl = 'not-persisted';
  body.snapshots[0].shop.token = 'not-persisted';
  body.snapshots[0].rows[0].credentials = 'not-persisted';
  const response = await app.post(body);
  assert.equal(response.status, 200);
  const { file } = await response.json();
  assert.equal(file.source, undefined);
  assert.equal(file.shopName, '测试店铺');
  assert.equal(file.rowCount, 2);
  assert.equal(file.startDate, '2026-11-01');
  assert.match(file.name, /^测试店铺-抖店\+千川-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.xlsx$/);
  const stored = await readFile(join(app.dataDir, `${file.id}.json`), 'utf8');
  assert.doesNotMatch(stored, /not-persisted|cookies|signedUrl|credentials|token/);
  const detail = await (await fetch(`${app.base}/api/sync/files/${file.id}`)).json();
  assert.equal(detail.snapshots[0].rows[0].spendYuan, 1500.25);
  const download = await fetch(`${app.base}/api/sync/files/${file.id}/download`);
  assert.equal(download.status, 200);
  const workbook = XLSX.read(await download.arrayBuffer());
  assert.deepEqual(workbook.SheetNames, ['千川素材', '自营视频']);
  assert.equal(workbook.Sheets['千川素材'].D2.v, 1500.25);
  assert.equal(workbook.Sheets['自营视频'].B2.v, 35000);
  const provenance = JSON.parse(workbook.Custprops.VideoCollectionSync);
  assert.equal(provenance.schemaVersion, 1);
  assert.deepEqual(provenance.file, file);
  assert.deepEqual(provenance.sources, detail.snapshots.map(({ source, scope, startDate, endDate, collectedAt }) => ({ source, scope, startDate, endDate, collectedAt })));
  await app.restart();
  assert.deepEqual((await app.list()).files, [file]);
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
    const response = await app.post({ schemaVersion: 1, snapshots: [snapshot] });
    assert.equal(response.status, 200);
    const { file } = await response.json();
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
    assert.deepEqual(workbook.SheetNames, [sheet]);
    assert.equal(workbook.Sheets[sheet][cell].v, value);
    assert.deepEqual(JSON.parse(workbook.Custprops.VideoCollectionSync).file, file);
  }
});

test('independent sync updates the same source, scope and period and keeps distinct identities separate', async (t) => {
  const app = await fixture(t);
  const [snapshot] = payload().snapshots;
  const body = { schemaVersion: 1, snapshots: [snapshot] };
  const initial = (await (await app.post(body)).json()).file;
  assert.deepEqual((await (await app.post(body)).json()).file, initial);

  const [replacement] = structuredClone(body.snapshots);
  replacement.collectedAt = '2026-12-02T07:00:00Z';
  replacement.rows[0].spendYuan = 2000;
  const updated = (await (await app.post({ schemaVersion: 1, snapshots: [replacement] })).json()).file;
  assert.equal(updated.id, initial.id);
  assert.notEqual(updated.revision, initial.revision);
  assert.equal((await app.post(body)).status, 409);

  const newPeriod = { ...replacement, startDate: '2026-11-02' };
  const newScope = { ...replacement, scope: 'v1:otheraccount' };
  for (const other of [newPeriod, newScope]) {
    const response = await app.post({ schemaVersion: 1, snapshots: [other] });
    assert.equal(response.status, 200);
    assert.notEqual((await response.json()).file.id, initial.id);
  }
  assert.equal((await app.list()).files.length, 3);
});

test('retries are idempotent, new captures replace the same pair, distinct accounts remain separate', async (t) => {
  const app = await fixture(t);
  const initial = (await (await app.post()).json()).file;
  const repeated = (await (await app.post()).json()).file;
  assert.deepEqual(repeated, initial);
  const updated = payload();
  updated.snapshots[0].rows[0].spendYuan = 2000;
  updated.snapshots.forEach((item) => { item.collectedAt = '2026-12-02T07:00:00Z'; });
  const fresh = (await (await app.post(updated)).json()).file;
  assert.equal(fresh.id, initial.id);
  assert.notEqual(fresh.revision, initial.revision);
  assert.equal((await app.list()).files.length, 1);
  assert.equal((await app.post()).status, 409);
  updated.snapshots[0].scope = 'v1:secondaccount';
  assert.equal((await app.post(updated)).status, 200);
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
    (body) => { body.snapshots[1].rows[0].watchCount = 2.5; },
    (body) => { body.snapshots[0].startDate = '2026-02-30'; },
    (body) => { body.snapshots[0].complete = false; },
    (body) => { body.snapshots[0].scope = '../../outside'; },
    (body) => { body.snapshots[1] = structuredClone(body.snapshots[0]); },
  ];
  for (const change of changes) {
    const body = payload();
    change(body);
    assert.equal((await app.post(body)).status, 400);
  }
  assert.equal((await app.list()).files.length, 0);
});

test('independent sync rejects invalid sources and metrics', async (t) => {
  const app = await fixture(t);
  const [qianchuan, compass] = payload().snapshots;
  qianchuan.rows[0].spendYuan = -1;
  compass.rows[0].watchCount = 2.5;
  for (const snapshots of [[], [{ ...qianchuan, source: 'unsupported' }], [qianchuan], [compass]]) {
    assert.equal((await app.post({ schemaVersion: 1, snapshots })).status, 400);
  }
  assert.equal((await app.list()).files.length, 0);
});

test('completed empty captures remain valid', async (t) => {
  const app = await fixture(t);
  const body = payload();
  body.snapshots.forEach((snapshot) => { snapshot.rows = []; snapshot.scanned = 0; });
  const response = await app.post(body);
  assert.equal(response.status, 200);
  const { file } = await response.json();
  assert.equal(file.rowCount, 0);
  const download = await fetch(`${app.base}/api/sync/files/${file.id}/download`);
  const workbook = XLSX.read(await download.arrayBuffer());
  assert.equal(workbook.Sheets['千川素材']['!ref'], 'A1:E1');
  assert.equal(workbook.Sheets['自营视频']['!ref'], 'A1:B1');
});

test('token, request origin and host checks guard local data and responses have no CORS grant', async (t) => {
  const app = await fixture(t);
  assert.equal((await app.post(payload(), { 'X-Video-Collection-Token': '' })).status, 401);
  assert.equal((await app.post(payload(), { Origin: 'https://untrusted.example' })).status, 403);
  assert.equal(await rawRequest(`${app.base}/api/sync/files`, { headers: { Host: 'attacker.example' } }), 403);
  const blocked = await fetch(`${app.base}/api/sync/connection`, { headers: { Origin: 'https://untrusted.example' } });
  assert.equal(blocked.status, 403);
  const allowed = await fetch(`${app.base}/api/sync/connection`, { headers: { Origin: 'https://qianchuan.jinritemai.com' } });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get('access-control-allow-origin'), null);
  assert.equal((await fetch(`${app.base}/api/sync/files`, { method: 'OPTIONS', headers: { Origin: 'https://qianchuan.jinritemai.com' } })).status, 404);
  const { token } = await allowed.json();
  assert.equal(await rawRequest(`${app.base}/api/sync/files`, { method: 'POST', headers: {
    'Content-Type': 'application/json', 'Content-Length': String(31 * 1024 * 1024), 'X-Video-Collection-Token': token,
  } }), 413);
});
