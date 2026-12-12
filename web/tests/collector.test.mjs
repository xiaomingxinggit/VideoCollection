import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { createCollector } from '../server/collector/tasks.mjs';
import { CollectorError } from '../server/collector/errors.mjs';

const period = { startDate: '2026-11-01', endDate: '2026-11-30' };
const start = { source: 'qianchuan', selection: 'all', period };
const current = { ...start, source: 'compass', selection: 'current' };
const identity = name => ({ name, shopId: 'private-shop', accountId: 'private-account-' + name });

async function fixture(t, options = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'vc-jobs-'));
  const files = [];
  let closed = 0;
  let recovered = 0;
  const params = {
    dataDir,
    settings: { view: async () => ({ profile: 'Default', hasToken: false }), read: async () => ({}) },
    connect: async () => ({
      page: { isClosed: () => false },
      async enter() {}, async recover() { recovered++; }, async close() { closed++; },
    }),
    collectTarget: async ({ target, onIdentity, period, source }) => {
      await onIdentity(identity(target || '当前店'));
      return { source, ...period, complete: true };
    },
    save: async ({ snapshots: [item] }) => {
      files.push(item);
      return { file: { id: String(files.length).padStart(64, '0'), revision: 'd'.repeat(64), rowCount: 10 } };
    },
    ...options,
  };
  let collector = await createCollector(params);
  t.after(async () => { await collector.close(); await rm(dataDir, { recursive: true, force: true }); });
  return {
    files, dataDir,
    get closed() { return closed; },
    get recovered() { return recovered; },
    command: (...args) => collector.command(...args),
    view: () => collector.view(),
    async restart() { await collector.close(); collector = await createCollector(params); },
    async settled(source = 'qianchuan') {
      for (let tick = 0; tick < 300; tick++) {
        const state = await collector.view();
        if (!state.active) return state.jobs[source];
        await delay(5);
      }
      assert.fail('task did not settle');
    },
  };
}

test('a single session archives four exact accounts independently and freezes dates', async t => {
  const app = await fixture(t);
  const input = structuredClone(start);
  await app.command('start', input);
  input.period.startDate = '2026-10-01';
  const job = await app.settled();
  assert.equal(job.phase, 'complete');
  assert.equal(app.closed, 1);
  assert.equal(app.files.length, 4);
  assert.equal(job.completed.length, 4);
  assert.match(job.completed[0].name, /-6$/);
  assert.ok(app.files.every(file => file.startDate === period.startDate));
  await app.restart();
  assert.deepEqual((await app.view()).jobs.qianchuan.completed, job.completed);
  assert.doesNotMatch(await readFile(join(app.dataDir, 'job-qianchuan.json'), 'utf8'), /private-/);
  await app.command('start', { ...current, selection: 'all' });
  assert.equal((await app.settled('compass')).completed.length, 3);
  await app.command('reset', { source: 'qianchuan', id: job.id });
  assert.equal((await app.view()).jobs.qianchuan, undefined);
  assert.equal((await app.view()).jobs.compass.phase, 'complete');
  assert.equal(app.files.length, 7);
});

test('pause fences late results, forbids a second operation and resumes the pending target after restart', async t => {
  const entered = Promise.withResolvers();
  const release = Promise.withResolvers();
  let attempt = 0;
  const app = await fixture(t, {
    async collectTarget({ target, source, period, onIdentity }) {
      await onIdentity(identity(target));
      if (++attempt === 2) { entered.resolve(); await release.promise; }
      return { source, ...period, complete: true };
    },
  });
  await app.command('start', start);
  await entered.promise;
  const { id } = (await app.view()).jobs.qianchuan;
  for (const [action, body] of [['test', {}], ['start', current], ['reset', { source: start.source, id }], ['settings', { profile: 'Default' }]]) {
    await assert.rejects(app.command(action, body), { status: 409 });
  }
  await assert.rejects(app.command('pause', { source: start.source, id: 'stale' }));
  await app.command('pause', { source: start.source, id });
  release.resolve();
  assert.equal((await app.settled()).phase, 'paused');
  assert.equal(app.files.length, 1);
  await app.restart();
  await app.command('resume', { source: start.source, id });
  assert.equal((await app.settled()).phase, 'complete');
  assert.equal(attempt, 5);
  assert.equal(app.files.length, 4);
});

test('rejects invalid selections, unsafe dates and unknown browser commands', async t => {
  const app = await fixture(t);
  for (const change of [{ selection: 'chikoku' }, { period: { ...period, startDate: '2026-02-31' } },
    { period: { ...period, startDate: '2026-12-01' } }, { source: '__proto__' }, { url: 'https://example.invalid' }]) {
    await assert.rejects(app.command('start', { ...start, ...change }), CollectorError);
  }
  await assert.rejects(app.command('goto', {}));
  assert.equal(app.files.length, 0);
});

test('detached operation can reconnect twice, refuses changed identity and hides arbitrary errors', async t => {
  let attempt = 0;
  const app = await fixture(t, {
    async collectTarget({ onIdentity, target, recovering }) {
      attempt++;
      await onIdentity({ ...identity(target), shopId: attempt === 3 ? 'other-shop' : 'private-shop' });
      if (attempt <= 2 || recovering) throw new Error('Detached while handling command: do-not-expose');
      throw new Error('private-do-not-expose');
    },
  });
  await app.command('start', start);
  const job = await app.settled();
  assert.equal(job.phase, 'paused');
  assert.equal(app.recovered, 2);
  assert.match(job.message, /身份|店铺/);
  assert.doesNotMatch(JSON.stringify(await app.view()), /private-|do-not-expose/);
  await app.command('resume', { source: start.source, id: job.id });
  assert.doesNotMatch((await app.settled()).message, /private-|do-not-expose/);
  assert.equal(app.files.length, 0);
});

test('connection failure stops at two recoveries, incorrect target cannot advance', async t => {
  let wrong = false;
  const app = await fixture(t, {
    async collectTarget({ onIdentity, target }) {
      await onIdentity(identity(wrong ? target + '-6' : target));
      throw new Error('Target page, context or browser has been closed');
    },
  });
  await app.command('start', start);
  const job = await app.settled();
  assert.equal(job.phase, 'paused');
  assert.equal(app.recovered, 2);
  wrong = true;
  await app.command('resume', { source: start.source, id: job.id });
  assert.match((await app.settled()).message, /身份|账户/);
  assert.equal(app.recovered, 2);
  assert.equal(app.files.length, 0);
});

test('closing the service aborts a pending session and binds current-shop retries to the verified identity', async t => {
  const entered = Promise.withResolvers();
  let changed = false;
  const app = await fixture(t, {
    async collectTarget({ signal, onIdentity }) {
      await onIdentity(identity(changed ? '另一店' : '当前店'));
      entered.resolve();
      await delay(5000, null, { signal });
    },
  });
  await app.command('start', current);
  await entered.promise;
  await app.restart();
  const job = (await app.view()).jobs.compass;
  assert.equal(job.phase, 'paused');
  changed = true;
  await app.command('resume', { source: 'compass', id: job.id });
  assert.match((await app.settled('compass')).message, /身份|店铺/);
  assert.equal(app.files.length, 0);
});

test('an interruption after the last archive rename restores completion instead of an outdated running message', async t => {
  const app = await fixture(t);
  await app.command('start', current);
  await app.settled('compass');
  const path = join(app.dataDir, 'job-compass.json');
  const last = JSON.parse(await readFile(path, 'utf8'));
  await writeFile(path, JSON.stringify({ ...last, phase: 'running', message: '正在扫描' }));
  await app.restart();
  const restored = (await app.view()).jobs.compass;
  assert.equal(restored.phase, 'complete');
  assert.match(restored.message, /完成/);
});

test('one connection completes all four advertisers before any of the three video shops', async t => {
  const calls = [];
  let connections = 0;
  let entries = 0;
  const app = await fixture(t, {
    connect: async () => {
      connections++;
      return { page: {}, async enter() { entries++; }, async close() {} };
    },
    async collectTarget({ onIdentity, period, source, target }) {
      await onIdentity(identity(target));
      calls.push({ source, target });
      return { source, ...period, complete: true };
    },
  });
  const { targets } = await app.view();
  await assert.rejects(app.command('start', { source: 'all', selection: 'current', period }));
  await app.command('start', { source: 'all', selection: 'all', period });
  const job = await app.settled('all');
  assert.equal(job.phase, 'complete');
  assert.equal(connections, 1);
  assert.equal(entries, 1);
  assert.deepEqual(calls, [
    ...targets.qianchuan.map(target => ({ source: 'qianchuan', target })),
    ...targets.compass.map(target => ({ source: 'compass', target })),
  ]);
  assert.equal(job.completed.length, 7);
  assert.deepEqual(job.completed.map(item => item.source), calls.map(item => item.source));
  assert.ok(app.files.every(file => file.startDate === period.startDate && file.endDate === period.endDate));
});

test('a failed first stage blocks Compass, a resumed second stage skips the DouDian Qianchuan entry', async t => {
  let entries = 0;
  let calls = 0;
  const app = await fixture(t, {
    connect: async () => ({ page: { isClosed: () => false }, async enter() { entries++; }, async close() {} }),
    async collectTarget({ onIdentity, period, source, target }) {
      await onIdentity(identity(target));
      calls++;
      if (calls === 3 || calls === 7) throw new CollectorError('请重新登录。');
      return { source, ...period, complete: true };
    },
  });
  await app.command('start', { source: 'all', selection: 'all', period });
  const first = await app.settled('all');
  assert.equal(first.phase, 'paused');
  assert.deepEqual(app.files.map(file => file.source), ['qianchuan', 'qianchuan']);
  await app.restart();
  const control = { source: 'all', id: first.id };
  await app.command('resume', control);
  const second = await app.settled('all');
  assert.equal(second.phase, 'paused');
  assert.equal(second.completed.length, 5);
  assert.equal(second.completed[4].source, 'compass');
  assert.equal(entries, 2);
  await app.restart();
  await app.command('resume', control);
  assert.equal((await app.settled('all')).phase, 'complete');
  assert.equal(entries, 2);
  assert.equal(app.files.length, 7);
});
