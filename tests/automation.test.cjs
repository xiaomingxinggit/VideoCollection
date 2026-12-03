const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const scriptPath = path.join(__dirname, '..', 'qianchuan-material-collector.user.js');
const script = fs.readFileSync(scriptPath, 'utf8');
const period = Object.freeze({ startDate: '2026-11-01', endDate: '2026-11-30' });
const qianchuanNames = [
  'chikoku女鞋旗舰店-6', 'chikoku鞋类旗舰店', 'chikoku女鞋旗舰店', 'chikoku官方旗舰店',
];
const compassNames = ['chikoku鞋类旗舰店', 'chikoku女鞋旗舰店', 'chikoku官方旗舰店'];

function moduleSource(name) {
  const opening = script.indexOf(`const ${name} = (() => {`);
  assert.notEqual(opening, -1, `${name} must exist`);
  const closing = script.indexOf('\n})();', opening) + '\n})();'.length;
  return script.slice(opening, closing);
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

async function flush() {
  for (let index = 0; index < 20; index += 1) await Promise.resolve();
}

function storage(map = new Map()) {
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

function loadModules({ store = new Map(), session = new Map(), globals = {} } = {}) {
  let now = Date.parse('2026-12-02T06:30:05Z');
  let nextTimer = 1;
  const timers = new Map();
  class TestDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const sandbox = {
    console,
    Error,
    Date: TestDate,
    Intl,
    URL,
    URLSearchParams,
    AbortController,
    sessionStorage: storage(session),
    location: { origin: 'https://qianchuan.jinritemai.com', pathname: '/dataV3/roi2-material-analysis' },
    document: { body: null, addEventListener() {}, visibilityState: 'visible' },
    addEventListener() {},
    removeEventListener() {},
    GM_getValue: (key, fallback) => store.has(key) ? store.get(key) : fallback,
    GM_setValue: (key, value) => store.set(key, value),
    GM_deleteValue: (key) => store.delete(key),
    setTimeout(callback, delay = 0) {
      const id = nextTimer++;
      timers.set(id, { callback, at: now + delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    setInterval(callback, delay) {
      const id = nextTimer++;
      timers.set(id, { callback, at: now + delay, delay });
      return id;
    },
    clearInterval(id) { timers.delete(id); },
    ...globals,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`${moduleSource('videoCollectionWorkbook')}\n${moduleSource('videoCollectionAutomation')}
    globalThis.modules = { workbook: videoCollectionWorkbook, automation: videoCollectionAutomation };
  `, sandbox, { filename: scriptPath });
  return {
    ...sandbox.modules,
    store,
    session,
    sandbox,
    async advance(milliseconds = 1000) {
      now += milliseconds;
      for (const [id, timer] of [...timers]) {
        if (timer.at > now || !timers.has(id)) continue;
        if (timer.delay) timer.at = now + timer.delay;
        else timers.delete(id);
        timer.callback();
      }
      await flush();
    },
  };
}

function rawSnapshot(source, name, scope, selectedPeriod = period) {
  return {
    scope,
    shop: { key: `v1:shop${scope.replace(/\W/g, '')}`, name },
    ...selectedPeriod,
    scanned: 1,
    rows: source === 'qianchuan'
      ? [{ promotionType: '推商品', materialId: scope, title: `视频 ${scope}`, spendYuan: 1200, impressions: 30000 }]
      : [{ title: `视频 ${scope}`, watchCount: 30000 }],
  };
}

function queueState(runtime, source = 'qianchuan') {
  const value = runtime.store.get(`video-collection:automation:${source}:v1`);
  return typeof value === 'string' ? JSON.parse(value) : value;
}

function makeAdapter(source, options = {}) {
  const names = source === 'qianchuan' ? qianchuanNames : compassNames;
  let identity = { name: options.initialName || names[0], scope: 'account0', ready: true };
  const events = [];
  const adapter = {
    currentIdentity: () => identity,
    async switchTo(name) {
      events.push({ type: 'switch', name });
      identity = { name, scope: `account${names.indexOf(name)}`, ready: true };
      return true;
    },
    async prepare(selectedPeriod) {
      events.push({ type: 'prepare', period: { ...selectedPeriod } });
      return true;
    },
    async collect(selectedPeriod) {
      events.push({ type: 'collect', name: identity.name, period: { ...selectedPeriod } });
      return rawSnapshot(source, identity.name, identity.scope, selectedPeriod);
    },
    stop() { events.push({ type: 'stop' }); },
    ...options.adapter,
  };
  return { adapter, events, setIdentity(value) { identity = value; } };
}

async function runUntil(runtime, condition, description) {
  await flush();
  for (let attempt = 0; attempt < 30 && !condition(); attempt += 1) await runtime.advance(600);
  assert.ok(condition(), description || 'queue reached the expected state');
}

test('automatic collection uses only the exact platform allowlists and preserves each account before switching', async () => {
  for (const [source, names] of [['qianchuan', qianchuanNames], ['compass', compassNames]]) {
    const runtime = loadModules();
    assert.deepEqual(Array.from(runtime.automation.targets[source]), names);
    const fixture = makeAdapter(source, { initialName: `${names[0]}-extra` });
    const switchTo = fixture.adapter.switchTo;
    fixture.adapter.switchTo = async (name) => {
      const index = names.indexOf(name);
      if (index > 0) {
        const previous = queueState(runtime, source).results[index - 1];
        assert.equal(previous.name, names[index - 1]);
        assert.equal(previous.snapshot.complete, true);
        assert.equal(previous.snapshot.rows.length, 1);
      }
      return switchTo(name);
    };
    const controller = runtime.automation.create(source, fixture.adapter);
    controller.start({ ...period });
    await runUntil(runtime, () => controller.view().completed === names.length, source);
    assert.deepEqual(fixture.events.filter((event) => event.type === 'collect').map((event) => event.name), names);
    assert.equal(controller.view().active, false);
    const saved = queueState(runtime, source).results;
    assert.equal(new Set(saved.map((item) => item.snapshot.scope)).size, names.length);
    assert.ok(saved.every((item) => /^v1:/.test(item.snapshot.scope)));
    controller.destroy();
  }
});

test('target list follows archived progress through collection, pause and completion without mutating storage', async () => {
  for (const [source, names] of [['qianchuan', qianchuanNames], ['compass', compassNames]]) {
    const store = new Map();
    let writes = 0;
    const runtime = loadModules({ store, globals: {
      GM_setValue(key, value) { writes++; store.set(key, value); },
    } });
    const pending = deferred();
    let collectingSecond = false;
    let collectionCount = 0;
    const fixture = makeAdapter(source, { adapter: {
      collect(selectedPeriod) {
        const index = collectionCount++;
        if (index === 1) {
          collectingSecond = true;
          return pending.promise;
        }
        const target = collectingSecond ? index - 1 : index;
        return rawSnapshot(source, names[target], `account${target}`, selectedPeriod);
      },
    } });
    const controller = runtime.automation.create(source, fixture.adapter);
    const readItems = () => {
      const stored = [...store.entries()];
      const writeCount = writes;
      const items = JSON.parse(JSON.stringify(controller.view().items));
      assert.equal(writes, writeCount, 'rendering progress must not write storage');
      assert.deepEqual([...store.entries()], stored);
      assert.deepEqual(items.map((item) => item.name), names);
      for (const item of items) assert.deepEqual(Object.keys(item).sort(), ['label', 'name', 'state']);
      return items;
    };
    assert.ok(readItems().every((item) => item.state === 'waiting'));
    controller.start(period);
    await runUntil(runtime, () => collectingSecond, source);
    let items = readItems();
    assert.equal(items[0].state, 'done');
    assert.equal(items[1].state, 'active');
    assert.equal(items[1].label, '采集中');
    assert.ok(items.slice(2).every((item) => item.state === 'waiting'));
    assert.equal(queueState(runtime, source).results.length, 1);
    controller.stop();
    pending.resolve(rawSnapshot(source, names[1], 'account1'));
    await flush();
    items = readItems();
    assert.equal(items[0].state, 'done');
    assert.equal(items[1].state, 'paused');
    assert.equal(items[1].label, '已暂停');
    controller.start(period);
    await runUntil(runtime, () => controller.view().completed === names.length, source);
    assert.ok(readItems().every((item) => item.state === 'done' && item.label === '已完成'));
    controller.destroy();
  }
});

test('navigation resumes the owned queue with the originally selected dates', async () => {
  const initial = loadModules();
  const fixture = makeAdapter('qianchuan', { initialName: 'another-account' });
  const navigation = deferred();
  fixture.adapter.switchTo = () => navigation.promise;
  const controller = initial.automation.create('qianchuan', fixture.adapter);
  const mutablePeriod = { ...period };
  controller.start(mutablePeriod);
  mutablePeriod.startDate = '2026-12-01';
  mutablePeriod.endDate = '2026-12-01';
  await flush();
  assert.deepEqual(JSON.parse(JSON.stringify(queueState(initial).period)), period);
  controller.destroy();

  const reloaded = loadModules({ store: initial.store, session: initial.session });
  const resumed = makeAdapter('qianchuan');
  const resumedController = reloaded.automation.create('qianchuan', resumed.adapter);
  await runUntil(reloaded, () => resumedController.view().completed === qianchuanNames.length);
  assert.ok(resumed.events.filter((event) => event.period).every((event) =>
    event.period.startDate === period.startDate && event.period.endDate === period.endDate));
  resumedController.destroy();
});

test('stopping during collection ignores a late completed response and retains the current index', async () => {
  const runtime = loadModules();
  const pending = deferred();
  let started = false;
  const fixture = makeAdapter('qianchuan', { adapter: { collect() { started = true; return pending.promise; } } });
  const controller = runtime.automation.create('qianchuan', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => started);
  controller.stop();
  pending.resolve(rawSnapshot('qianchuan', qianchuanNames[0], 'account0'));
  await flush();
  assert.equal(controller.view().active, false);
  assert.equal(controller.view().completed, 0);
  assert.equal(queueState(runtime).index, 0);
  assert.equal(queueState(runtime).results.length, 0);
  assert.equal(fixture.events.filter((event) => event.type === 'switch').length, 0);
  controller.destroy();
});

test('a failed account pauses the queue instead of being counted as complete', async () => {
  const runtime = loadModules();
  const fixture = makeAdapter('compass', { adapter: {
    async collect() { throw new Error('模拟采集失败'); },
  } });
  const controller = runtime.automation.create('compass', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => Boolean(controller.view().error));
  assert.equal(controller.view().active, false);
  assert.equal(controller.view().completed, 0);
  assert.match(controller.view().error, /模拟采集失败/);
  assert.equal(queueState(runtime, 'compass').index, 0);
  assert.equal(fixture.events.filter((event) => event.type === 'switch').length, 0);
  controller.destroy();
});

test('an account change during collection cannot archive the response under the target name', async () => {
  const runtime = loadModules();
  const fixture = makeAdapter('qianchuan');
  fixture.adapter.collect = async () => {
    fixture.setIdentity({ name: qianchuanNames[1], scope: 'another-account', ready: true });
    return rawSnapshot('qianchuan', qianchuanNames[0], 'account0');
  };
  const controller = runtime.automation.create('qianchuan', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => Boolean(controller.view().error));
  assert.equal(controller.view().completed, 0);
  assert.equal(queueState(runtime).results.length, 0);
  controller.destroy();
});

test('a second tab cannot start or resume a queue owned by another tab', async () => {
  const first = loadModules();
  const blocked = deferred();
  const firstFixture = makeAdapter('qianchuan', { adapter: { collect: () => blocked.promise } });
  const firstController = first.automation.create('qianchuan', firstFixture.adapter);
  firstController.start(period);
  await flush();

  const second = loadModules({ store: first.store });
  const secondFixture = makeAdapter('qianchuan');
  const secondController = second.automation.create('qianchuan', secondFixture.adapter);
  await second.advance(1000);
  assert.equal(secondController.view().owned, false);
  assert.throws(() => secondController.start(period));
  await flush();
  assert.equal(secondFixture.events.length, 0);
  assert.equal(queueState(first).index, 0);
  firstController.stop();
  firstController.destroy();
  secondController.destroy();
});

test('storage failure prevents switching away from a newly collected account', async () => {
  const store = new Map();
  const runtime = loadModules({ store, globals: {
    GM_setValue(key, value) {
      if (key === 'video-collection:automation:qianchuan:v1' && JSON.parse(value).results.length) {
        throw new Error('storage full');
      }
      store.set(key, value);
    },
  } });
  const fixture = makeAdapter('qianchuan');
  const controller = runtime.automation.create('qianchuan', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => Boolean(controller.view().error));
  assert.equal(controller.view().active, false);
  assert.equal(fixture.events.filter((event) => event.type === 'switch').length, 0);
  assert.equal(queueState(runtime).results.length, 0);
  controller.destroy();
});

test('snapshot sync freezes each payload and concurrent same-platform accounts remain separate', async () => {
  const requests = [];
  const runtime = loadModules({ globals: {
    GM_xmlhttpRequest(request) { requests.push(request); return { abort() {} }; },
  } });
  runtime.workbook.save('qianchuan', rawSnapshot('qianchuan', qianchuanNames[0], 'account0'));
  const firstSnapshot = runtime.workbook.read('qianchuan');
  const first = runtime.workbook.syncSnapshot('qianchuan', firstSnapshot);
  firstSnapshot.rows[0].title = 'mutated after sync started';
  runtime.workbook.save('qianchuan', rawSnapshot('qianchuan', qianchuanNames[1], 'account1'));
  const secondSnapshot = runtime.workbook.read('qianchuan');
  const second = runtime.workbook.syncSnapshot('qianchuan', secondSnapshot);
  assert.equal(requests.length, 2);
  requests[0].onload({ status: 200, responseText: '{"token":"test-local-token"}' });
  requests[1].onload({ status: 200, responseText: '{"token":"test-local-token"}' });
  await flush();
  const posts = requests.filter((request) => request.method === 'POST');
  assert.equal(posts.length, 2);
  const sent = posts.map((request) => JSON.parse(request.data).snapshots[0]);
  assert.deepEqual(sent.map((item) => item.rows[0].title), ['视频 account0', '视频 account1']);
  assert.notEqual(sent[0].scope, sent[1].scope);
  posts.forEach((request, index) => request.onload({
    status: 200, responseText: JSON.stringify({ file: { id: `file-${index}`, name: `${index}.xlsx` } }),
  }));
  assert.notEqual((await first).id, (await second).id);
});

test('offline sync keeps every archived result and retries those snapshots instead of the latest page snapshot', async () => {
  let online = false;
  const sent = [];
  const runtime = loadModules({ globals: {
    GM_xmlhttpRequest(request) {
      if (!online) request.onerror();
      else if (request.method === 'GET') {
        request.onload({ status: 200, responseText: '{"token":"test-local-token"}' });
      } else {
        const snapshot = JSON.parse(request.data).snapshots[0];
        sent.push(snapshot);
        request.onload({ status: 200, responseText: JSON.stringify({
          file: { id: snapshot.scope, name: '测试.xlsx' },
        }) });
      }
      return { abort() {} };
    },
  } });
  const fixture = makeAdapter('compass');
  const controller = runtime.automation.create('compass', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => controller.view().completed === compassNames.length);
  assert.equal(sent.length, 0, 'collection must not depend on the sync server');
  const archived = JSON.stringify(queueState(runtime, 'compass').results);
  await assert.rejects(controller.sync(), /连接|同步/);
  assert.equal(JSON.stringify(queueState(runtime, 'compass').results), archived);
  runtime.workbook.save('compass', rawSnapshot('compass', 'unrelated-page-shop', 'other-account'));
  online = true;
  await controller.sync();
  assert.deepEqual(sent.map((snapshot) => snapshot.shop.name), compassNames);
  assert.ok(sent.every((snapshot) => snapshot.startDate === period.startDate && snapshot.endDate === period.endDate));
  assert.equal(controller.view().completed, compassNames.length);
  controller.destroy();
});

test('the archive stores canonical final rows and never captured request metadata', async () => {
  const runtime = loadModules();
  const fixture = makeAdapter('compass', { adapter: {
    async collect(selectedPeriod) {
      const identity = fixture.adapter.currentIdentity();
      const snapshot = rawSnapshot('compass', identity.name, identity.scope, selectedPeriod);
      snapshot.headers = { Authorization: 'private-request-token' };
      snapshot.cookies = 'private-cookie-value';
      snapshot.rows[0].signedUrl = 'https://example.test/?signature=private-signature';
      snapshot.shop.token = 'private-shop-token';
      return snapshot;
    },
  } });
  const controller = runtime.automation.create('compass', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => controller.view().completed === compassNames.length);
  assert.doesNotMatch(JSON.stringify(queueState(runtime, 'compass')), /private-|Authorization|cookies|signedUrl/);
  controller.destroy();
});

test('a duplicated tab with copied session storage still respects the original document lease', async () => {
  const first = loadModules();
  const pending = deferred();
  let started = false;
  const fixture = makeAdapter('qianchuan', { adapter: {
    collect() { started = true; return pending.promise; },
  } });
  const original = first.automation.create('qianchuan', fixture.adapter);
  original.start(period);
  await runUntil(first, () => started);
  const duplicate = loadModules({ store: first.store, session: new Map(first.session) });
  const duplicateFixture = makeAdapter('qianchuan');
  const copied = duplicate.automation.create('qianchuan', duplicateFixture.adapter);
  await duplicate.advance(600);
  assert.equal(duplicateFixture.events.length, 0);
  original.stop();
  pending.resolve(rawSnapshot('qianchuan', qianchuanNames[0], 'account0'));
  await flush();
  original.destroy();
  copied.destroy();
});

test('an unavailable account or missing capture request pauses after a bounded wait', async () => {
  for (const mode of ['switch', 'prepare']) {
    const runtime = loadModules();
    const fixture = makeAdapter('compass', {
      initialName: mode === 'switch' ? 'unlisted-shop' : compassNames[0],
      adapter: mode === 'switch' ? { switchTo: async () => true } : { prepare: async () => false },
    });
    const controller = runtime.automation.create('compass', fixture.adapter);
    controller.start(period);
    await runtime.advance(600);
    await runtime.advance(61000);
    assert.equal(controller.view().active, false);
    assert.match(controller.view().error, /超时/);
    assert.equal(controller.view().completed, 0);
    controller.destroy();
  }
});

test('a null result or a result for a different period never advances the queue', async () => {
  for (const mode of ['missing', 'wrong-period']) {
    const runtime = loadModules();
    const fixture = makeAdapter('compass', { adapter: {
      async collect() {
        return mode === 'missing' ? null : rawSnapshot('compass', compassNames[0], 'account0', {
          startDate: '2026-10-01', endDate: '2026-10-31',
        });
      },
    } });
    const controller = runtime.automation.create('compass', fixture.adapter);
    controller.start(period);
    await runUntil(runtime, () => Boolean(controller.view().error));
    assert.equal(controller.view().completed, 0);
    assert.equal(queueState(runtime, 'compass').results.length, 0);
    controller.destroy();
  }
});

test('the queue waits for identity recovery before switching accounts or collecting', async () => {
  const runtime = loadModules();
  const pending = deferred();
  const fixture = makeAdapter('compass');
  fixture.setIdentity({ name: '', scope: '', ready: false });
  let recoveries = 0;
  fixture.adapter.refreshIdentity = async () => {
    recoveries += 1;
    await pending.promise;
    fixture.setIdentity({ name: compassNames[0], scope: 'account0', ready: true });
  };
  const controller = runtime.automation.create('compass', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => recoveries === 1);
  assert.equal(fixture.events.length, 0);
  assert.equal(controller.view().completed, 0);
  pending.resolve();
  await runUntil(runtime, () => controller.view().completed === compassNames.length);
  assert.equal(recoveries, 1);
  assert.deepEqual(fixture.events.filter((event) => event.type === 'collect').map((event) => event.name), compassNames);
  controller.destroy();
});

test('stopping remains effective when progress storage becomes unavailable', async () => {
  const store = new Map();
  let storageUnavailable = false;
  const runtime = loadModules({ store, globals: {
    GM_setValue(key, value) {
      if (storageUnavailable) throw new Error('storage unavailable');
      store.set(key, value);
    },
  } });
  const pending = deferred();
  let started = false;
  const fixture = makeAdapter('qianchuan', { adapter: {
    collect() { started = true; return pending.promise; },
  } });
  const controller = runtime.automation.create('qianchuan', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => started);
  storageUnavailable = true;
  try { controller.stop(); } catch { /* A visible storage error is allowed; continuing collection is not. */ }
  assert.equal(fixture.events.filter((event) => event.type === 'stop').length, 1);
  assert.equal(controller.view().active, false);
  pending.resolve(rawSnapshot('qianchuan', qianchuanNames[0], 'account0'));
  await flush();
  assert.equal(controller.view().completed, 0);
  controller.destroy();
});

test('clearing a completed queue preserves the other platform, ordinary snapshots and preferences', async () => {
  const runtime = loadModules();
  const firstFixture = makeAdapter('qianchuan');
  const first = runtime.automation.create('qianchuan', firstFixture.adapter);
  const second = runtime.automation.create('compass', makeAdapter('compass').adapter);
  first.start(period);
  second.start(period);
  await runUntil(runtime, () => first.view().completed === qianchuanNames.length
    && second.view().completed === compassNames.length);
  runtime.workbook.save('qianchuan', rawSnapshot('qianchuan', '普通账户', 'manual-qianchuan'));
  runtime.workbook.save('compass', rawSnapshot('compass', '普通店铺', 'manual-compass'));
  runtime.store.set('video-collection-liquid-theme', 'dark');
  runtime.store.set('video-collection:floating-position:qianchuan', '{"x":120,"y":240}');
  const key = 'video-collection:automation:qianchuan:v1';
  const preserved = new Map([...runtime.store].filter(([name]) => name !== key));
  const owner = runtime.session.get('video-collection:automation-owner:qianchuan');
  const stops = firstFixture.events.filter((event) => event.type === 'stop').length;

  first.clear();

  assert.deepEqual(runtime.store, preserved);
  assert.equal(runtime.session.get('video-collection:automation-owner:qianchuan'), owner);
  assert.equal(firstFixture.events.filter((event) => event.type === 'stop').length, stops);
  assert.equal(first.view().phase, 'idle');
  assert.equal(first.view().completed, 0);
  assert.equal(first.view().period, null);
  assert.equal(first.view().hasCache, false);
  assert.equal(second.view().completed, compassNames.length);
  first.destroy();
  second.destroy();
});

test('clearing accepts a paused empty queue and malformed cache without stopping manual collection', () => {
  const runtime = loadModules();
  const fixture = makeAdapter('compass');
  const controller = runtime.automation.create('compass', fixture.adapter);
  const key = 'video-collection:automation:compass:v1';
  const ownerKey = 'video-collection:automation-owner:compass';
  controller.start(period);
  controller.stop();
  assert.equal(controller.view().completed, 0);
  assert.equal(controller.view().hasCache, true);
  assert.ok(runtime.session.has(`${ownerKey}:stopped`));
  const stops = fixture.events.filter((event) => event.type === 'stop').length;

  controller.clear();

  assert.equal(runtime.store.has(key), false);
  assert.equal(runtime.session.has(`${ownerKey}:stopped`), false);
  assert.equal(controller.view().phase, 'idle');
  runtime.store.set(key, '{invalid-json');
  assert.equal(controller.view().hasCache, true);
  controller.clear();
  assert.equal(runtime.store.has(key), false);
  assert.equal(controller.view().hasCache, false);
  assert.equal(fixture.events.filter((event) => event.type === 'stop').length, stops);
  controller.destroy();
});

test('a failed cache deletion preserves the queue and can be retried', () => {
  const store = new Map();
  const key = 'video-collection:automation:qianchuan:v1';
  let failDeletion = true;
  const runtime = loadModules({ store, globals: {
    GM_deleteValue(name) {
      if (name === key && failDeletion) throw new Error('storage unavailable');
      store.delete(name);
    },
  } });
  const controller = runtime.automation.create('qianchuan', makeAdapter('qianchuan').adapter);
  controller.start(period);
  controller.stop();
  const saved = store.get(key);

  assert.throws(() => controller.clear());
  assert.equal(store.get(key), saved);
  assert.equal(controller.view().hasCache, true);
  failDeletion = false;
  controller.clear();
  assert.equal(controller.view().phase, 'idle');
  assert.equal(controller.view().error, '');
  assert.equal(controller.view().hasCache, false);
  controller.destroy();
});

test('clearing restarts from the first target and preserves ownership across a reload', async () => {
  const runtime = loadModules();
  const fixture = makeAdapter('qianchuan');
  const controller = runtime.automation.create('qianchuan', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => controller.view().completed === qianchuanNames.length);
  const owner = runtime.session.get('video-collection:automation-owner:qianchuan');
  controller.clear();
  const pending = deferred();
  let nextTarget = '';
  fixture.adapter.collect = () => {
    nextTarget = fixture.adapter.currentIdentity().name;
    return pending.promise;
  };
  controller.start(period);
  await runUntil(runtime, () => Boolean(nextTarget));
  assert.equal(nextTarget, qianchuanNames[0]);
  assert.equal(queueState(runtime).index, 0);
  assert.equal(queueState(runtime).owner, owner);
  controller.destroy();

  const reloaded = loadModules({ store: runtime.store, session: runtime.session });
  const resumedFixture = makeAdapter('qianchuan');
  const resumed = reloaded.automation.create('qianchuan', resumedFixture.adapter);
  await runUntil(reloaded, () => resumed.view().completed === qianchuanNames.length);
  assert.deepEqual(resumedFixture.events.filter((event) => event.type === 'collect').map((event) => event.name), qianchuanNames);
  const completed = runtime.store.get('video-collection:automation:qianchuan:v1');
  pending.resolve(rawSnapshot('qianchuan', qianchuanNames[0], 'account0'));
  await flush();
  assert.equal(runtime.store.get('video-collection:automation:qianchuan:v1'), completed);
  resumed.destroy();
});

test('clearing rejects active queues in either tab and live foreign document leases', async () => {
  const first = loadModules();
  const original = first.automation.create('compass', makeAdapter('compass').adapter);
  original.start(period);
  const second = loadModules({ store: first.store });
  const remote = second.automation.create('compass', makeAdapter('compass').adapter);
  const key = 'video-collection:automation:compass:v1';
  const active = first.store.get(key);
  assert.throws(() => original.clear());
  assert.throws(() => remote.clear());
  assert.equal(first.store.get(key), active);
  original.stop();
  const paused = first.store.get(key);
  const leaseKey = `${key}:lease`;
  first.store.set(leaseKey, JSON.stringify({
    owner: queueState(first, 'compass').owner,
    document: 'copied-tab-with-the-same-owner',
    expiresAt: first.sandbox.Date.now() + 10000,
  }));
  assert.throws(() => original.clear());
  assert.equal(first.store.get(key), paused);
  assert.equal(JSON.parse(first.store.get(leaseKey)).document, 'copied-tab-with-the-same-owner');
  await first.advance(10001);
  original.clear();
  assert.equal(first.store.has(leaseKey), false);
  assert.equal(first.store.has(key), false);
  original.destroy();
  remote.destroy();
});

test('clearing waits for a stopped collection to settle and late results never restore the cache', async () => {
  const runtime = loadModules();
  const pending = deferred();
  let collecting = false;
  let controller;
  const notifiedBusy = [];
  const fixture = makeAdapter('qianchuan', { adapter: {
    collect() { collecting = true; return pending.promise; },
    notify() { if (controller) notifiedBusy.push(controller.view().busy); },
  } });
  controller = runtime.automation.create('qianchuan', fixture.adapter);
  controller.start(period);
  await runUntil(runtime, () => collecting);
  controller.stop();
  assert.throws(() => controller.clear());
  assert.equal(controller.view().hasCache, true);
  pending.resolve(rawSnapshot('qianchuan', qianchuanNames[0], 'account0'));
  await flush();
  assert.equal(controller.view().completed, 0);
  assert.equal(notifiedBusy.at(-1), false, 'the settled tick must refresh the UI after releasing its busy guard');
  controller.clear();
  await runtime.advance(12000);
  assert.equal(runtime.store.has('video-collection:automation:qianchuan:v1'), false);
  assert.equal(controller.view().phase, 'idle');
  assert.equal(fixture.events.filter((event) => event.type === 'switch').length, 0);
  controller.destroy();
});

test('an old local storage error cannot allow clearing a new active queue from another tab', () => {
  const store = new Map();
  let storageUnavailable = false;
  const first = loadModules({ store, globals: {
    GM_setValue(key, value) {
      if (storageUnavailable) throw new Error('storage unavailable');
      store.set(key, value);
    },
  } });
  const original = first.automation.create('compass', makeAdapter('compass').adapter);
  original.start(period);
  storageUnavailable = true;
  original.stop();
  assert.ok(original.view().error);
  storageUnavailable = false;
  original.stop();
  assert.equal(queueState(first, 'compass').phase, 'paused');

  const otherTab = loadModules({ store });
  const remote = otherTab.automation.create('compass', makeAdapter('compass').adapter);
  remote.start(period);
  const active = store.get('video-collection:automation:compass:v1');
  assert.equal(remote.view().active, true);
  assert.throws(() => original.clear());
  assert.equal(store.get('video-collection:automation:compass:v1'), active);
  remote.stop();
  original.destroy();
  remote.destroy();
});

test('remote cache changes notify only the matching platform and destruction removes its listener', async () => {
  const store = new Map();
  const listeners = new Map();
  let nextListener = 0;
  const setRemoteValue = (key, value) => {
    const previous = store.get(key);
    if (value === undefined) store.delete(key);
    else store.set(key, value);
    for (const listener of listeners.values()) {
      if (listener.key === key) listener.callback(key, previous, value, true);
    }
  };
  const globals = {
    GM_addValueChangeListener(key, callback) {
      const id = nextListener++;
      listeners.set(id, { key, callback });
      return id;
    },
    GM_removeValueChangeListener(id) { listeners.delete(id); },
    GM_deleteValue(key) { setRemoteValue(key, undefined); },
  };
  const first = loadModules({ store, globals });
  let controller;
  const notifications = [];
  const fixture = makeAdapter('compass', { adapter: {
    notify() { if (controller) notifications.push(controller.view().hasCache); },
  } });
  controller = first.automation.create('compass', fixture.adapter);
  controller.start(period);
  await runUntil(first, () => controller.view().completed === compassNames.length);
  const count = notifications.length;
  setRemoteValue('video-collection:automation:qianchuan:v1', 'unrelated-cache');
  assert.equal(notifications.length, count);

  const otherTab = loadModules({ store, globals });
  const remote = otherTab.automation.create('compass', makeAdapter('compass').adapter);
  remote.clear();
  assert.equal(notifications.length, count + 1);
  assert.equal(notifications.at(-1), false, 'the already open panel must observe remote deletion');
  controller.destroy();
  const afterDestroy = notifications.length;
  setRemoteValue('video-collection:automation:compass:v1', '{invalid-json');
  assert.equal(notifications.length, afterDestroy);
  assert.equal(listeners.size, 1);
  remote.destroy();
  assert.equal(listeners.size, 0);
});

test('an in-flight transfer blocks local clearing and remote clearing stops the remaining files', async () => {
  for (const operation of ['sync', 'download']) {
    const runtime = loadModules();
    const controller = runtime.automation.create('compass', makeAdapter('compass').adapter);
    controller.start(period);
    await runUntil(runtime, () => controller.view().completed === compassNames.length);
    const pending = deferred();
    const sent = [];
    runtime.workbook[operation === 'sync' ? 'syncSnapshot' : 'downloadSnapshot'] = (source, snapshot) => {
      sent.push(snapshot.shop.name);
      return pending.promise;
    };
    const transfer = controller[operation]();
    const rejected = assert.rejects(transfer);
    await flush();
    assert.deepEqual(sent, [compassNames[0]]);
    assert.throws(() => controller.clear());
    const otherTab = loadModules({ store: runtime.store });
    const remote = otherTab.automation.create('compass', makeAdapter('compass').adapter);
    remote.clear();
    pending.resolve(operation === 'sync' ? { id: 'first-file', name: 'first.xlsx' } : 'first.xlsx');
    await rejected;
    assert.deepEqual(sent, [compassNames[0]], `${operation} must not continue with cached results after clearing`);
    assert.equal(controller.view().hasCache, false);
    assert.equal(runtime.store.has('video-collection:automation:compass:v1'), false);
    controller.destroy();
    remote.destroy();
  }
});

test('failed transfers release the local clear guard without discarding archived results', async () => {
  for (const operation of ['sync', 'download']) {
    const runtime = loadModules();
    const controller = runtime.automation.create('compass', makeAdapter('compass').adapter);
    controller.start(period);
    await runUntil(runtime, () => controller.view().completed === compassNames.length);
    runtime.workbook[operation === 'sync' ? 'syncSnapshot' : 'downloadSnapshot'] = async () => {
      throw new Error('transfer failed');
    };
    await assert.rejects(controller[operation](), /transfer failed/);
    assert.equal(controller.view().completed, compassNames.length);
    controller.clear();
    assert.equal(controller.view().hasCache, false);
    controller.destroy();
  }
});

function navigationModule(document, location) {
  let adapter;
  const controller = { view: () => ({ active: true }) };
  const sandbox = {
    Date, Error, URLSearchParams, setTimeout, clearTimeout,
    MouseEvent: class {
      constructor(type, options = {}) {
        if (Object.hasOwn(options, 'view')) throw new TypeError('Failed to convert value to Window');
        this.type = type;
        Object.assign(this, options);
      }
    },
    document, location,
    getComputedStyle: (element) => ({ visibility: element.hidden ? 'hidden' : 'visible' }),
    videoCollectionAutomation: { create(source, value) { adapter = value; return controller; } },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`${moduleSource('videoCollectionSiteNavigation')}\n globalThis.navigation = videoCollectionSiteNavigation;`, sandbox);
  return { create(source, collector) { sandbox.navigation.create(source, collector); return adapter; } };
}

function element(text, onClick = () => {}, children = []) {
  const value = {
    textContent: text,
    children,
    click: onClick,
    getClientRects: () => [1],
    contains: (other) => children.includes(other),
    querySelectorAll: () => children,
    closest: () => value,
  };
  return value;
}

test('Compass navigation opens the hover menu in a wrapped-window sandbox and clicks the exact shop card', async () => {
  const clicked = [];
  const shopName = compassNames[1];
  const header = element('', () => assert.fail('shop header must be hovered, not clicked'));
  header.dispatchEvent = (event) => {
    assert.equal(event.type, 'mouseover');
    assert.equal(event.bubbles, true);
    clicked.push('hover');
  };
  const switchLabel = element('切换数据视角', () => clicked.push('switch'));
  const switchWrapper = element('切换数据视角', () => clicked.push('wrapper'), [switchLabel]);
  const target = element(shopName, () => assert.fail('the shop-name leaf does not activate shop switching'));
  target.closest = (selector) => {
    assert.equal(selector, '[class*="roleItem"]');
    return element(shopName, () => clicked.push(shopName));
  };
  const similar = element(`${shopName}-extra`, () => clicked.push('wrong-shop'));
  const dom = {
    querySelector(selector) {
      assert.equal(selector, '#compass-shop-header [class*="userName-"]');
      return header;
    },
    querySelectorAll: (selector) => selector === 'div, span' ? [switchWrapper, switchLabel] : [similar, target],
  };
  const adapter = navigationModule(dom, { pathname: '/shop/video/self' }).create('compass', {});
  await adapter.switchTo(shopName);
  assert.deepEqual(clicked, ['hover', 'switch', shopName]);
});

test('Qianchuan navigation opens the hover slot in a wrapped-window sandbox and selects the exact account leaf', async () => {
  const clicked = [];
  const targetName = qianchuanNames[0];
  const hoverSlot = element('', () => assert.fail('clicking the account header navigates to account information'));
  hoverSlot.dispatchEvent = (event) => {
    assert.equal(event.type, 'mouseenter');
    assert.equal(event.bubbles, false);
    clicked.push('hover');
  };
  const target = element(targetName, () => clicked.push(targetName));
  target.closest = () => assert.fail('select the observed account-name leaf');
  const dom = {
    querySelector(selector) {
      assert.equal(selector, '.qc-navigator-account [data-auto-id="popover-hover-slot"]');
      return hoverSlot;
    },
    querySelectorAll(selector) {
      if (selector === '.checkout-account') return [element('切换', () => clicked.push('switch'))];
      return [element(`${targetName}-extra`, () => clicked.push('wrong-account')), target];
    },
  };
  const adapter = navigationModule(dom, { pathname: '/dataV3/roi2-material-analysis' }).create('qianchuan', {});
  await adapter.switchTo(targetName);
  assert.deepEqual(clicked, ['hover', 'switch', targetName]);
});

test('ambiguous account names stop navigation instead of picking the first matching account', async () => {
  const clicked = [];
  const targetName = qianchuanNames[0];
  const header = element('', () => assert.fail('account header must not be clicked'));
  header.dispatchEvent = (event) => {
    assert.equal(event.type, 'mouseenter');
    clicked.push('hover');
  };
  const dom = {
    querySelector: () => header,
    querySelectorAll(selector) {
      if (selector === '.checkout-account') return [element('切换', () => clicked.push('switch'))];
      return [element(targetName, () => clicked.push('first')), element(targetName, () => clicked.push('second'))];
    },
  };
  const adapter = navigationModule(dom, { pathname: '/dataV3/roi2-material-analysis' }).create('qianchuan', {});
  await assert.rejects(adapter.switchTo(targetName), /多个/);
  assert.deepEqual(clicked, ['hover', 'switch']);
});

test('navigation returns to the collection page using the current account and navigates only once', async () => {
  const assigned = [];
  const location = { pathname: '/', search: '?aavid=test-advertiser', assign: (url) => assigned.push(url) };
  const adapter = navigationModule({}, location).create('qianchuan');
  assert.equal(await adapter.ensurePage(), false);
  assert.equal(await adapter.ensurePage(), false);
  assert.deepEqual(assigned, ['/dataV3/roi2-material-analysis?aavid=test-advertiser']);
  const loggedOut = navigationModule({}, { pathname: '/login', search: '' }).create('qianchuan');
  assert.throws(() => loggedOut.ensurePage(), /登录/);
});

test('Compass refreshes chart then list once when the initial request was discarded during identity resolution', () => {
  let adapter;
  const clicks = [];
  const originIndex = script.indexOf("const origin = 'https://compass.jinritemai.com';");
  const opening = script.lastIndexOf('(() => {', originIndex);
  const closing = script.indexOf('\n})();', opening);
  const sandbox = {
    Date, Error, Intl, URL, URLSearchParams, setTimeout, clearTimeout,
    GM_registerMenuCommand() {},
    location: { origin: 'https://compass.jinritemai.com', pathname: '/shop/video/self' },
    document: {
      body: {},
      addEventListener() {},
      querySelectorAll(selector) {
        assert.equal(selector, '[role="tab"]');
        return ['象限图', '列表'].map((label) => element(label, () => clicks.push(label)));
      },
    },
    videoCollectionSiteNavigation: {
      create(source, value) {
        adapter = value;
        return { view: () => ({ active: false }) };
      },
    },
    videoCollectionLiquidUi: { mount: () => ({ refresh() {}, open() {} }) },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`${script.slice(opening, closing)}
    globalThis.setCapture = (pending, captured) => { shopPending = pending; template = captured; };
  })();`, sandbox);
  sandbox.setCapture(true, null);
  assert.equal(adapter.prepare(period), false);
  assert.deepEqual(clicks, [], 'no refresh until the current shop is verified');
  sandbox.setCapture(false, null);
  assert.equal(adapter.prepare(period), false);
  assert.deepEqual(clicks, ['象限图']);
  assert.equal(adapter.prepare(period), false);
  assert.deepEqual(clicks, ['象限图', '列表']);
  assert.equal(adapter.prepare(period), false);
  assert.deepEqual(clicks, ['象限图', '列表'], 'wait for the fresh list without repeated tab switching');
  sandbox.setCapture(false, {});
  assert.equal(adapter.prepare(period), true);
  assert.deepEqual(clicks, ['象限图', '列表']);
});
