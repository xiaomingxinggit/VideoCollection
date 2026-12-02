const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function mountPanel(overrides = {}) {
  const filename = path.join(__dirname, '..', 'qianchuan-material-collector.user.js');
  const userscript = fs.readFileSync(filename, 'utf8');
  const opening = userscript.indexOf('const videoCollectionLiquidUi = (() => {');
  const closing = userscript.indexOf('\n})();', opening) + '\n})();'.length;
  const view = {
    startDate: '2026-11-01', endDate: '2026-11-30', running: false,
    automation: { active: false, busy: false, hasCache: true, hasResults: false, completed: 0, total: 4, phase: 'paused' },
  };
  const calls = { clear: 0, start: 0, automaticStart: 0, download: 0, automaticDownload: 0, sync: 0, automaticSync: 0 };
  const focused = [];
  let component;
  let state;
  const sandbox = {
    document: {
      createElement: () => ({ attachShadow: () => ({ append() {} }) }),
      body: { append() {} },
    },
    window: { addEventListener() {} },
    ElementPlus: {},
    Vue: {
      nextTick: (callback) => callback(),
      createApp(options) {
        component = options;
        return {
          use() {},
          mount() {
            state = component.data();
            for (const [name, method] of Object.entries(component.methods)) state[name] = method.bind(state);
            for (const [name, getter] of Object.entries(component.computed)) {
              Object.defineProperty(state, name, { get: getter.bind(state) });
            }
            state.$refs = Object.fromEntries(['automaticClearButton', 'automaticStartButton', 'automaticClearCancel', 'closeButton', 'launcher']
              .map((name) => [name, { $el: { focus: () => focused.push(name) } }]));
            Object.defineProperty(state.$refs.automaticClearButton.$el, 'disabled', {
              get: () => state.automaticBusy || !view.automation.hasCache,
            });
            Object.defineProperty(state.$refs.automaticStartButton.$el, 'disabled', {
              get: () => state.automaticBusy || state.automaticClearConfirm,
            });
            state.panelOpen = true;
            return state;
          },
        };
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(`${userscript.slice(opening, closing)}\nglobalThis.ui = videoCollectionLiquidUi;`, sandbox);
  sandbox.ui.mount({
    hostId: 'automatic-clear-test',
    initialPeriod: () => ({ startDate: view.startDate, endDate: view.endDate }),
    getView: () => view,
    isVisible: () => true,
    start: () => { calls.start++; },
    startAutomatic: () => { calls.automaticStart++; },
    download: () => { calls.download++; },
    downloadAutomatic: () => { calls.automaticDownload++; },
    syncFiles: () => { calls.sync++; },
    syncAutomatic: () => { calls.automaticSync++; },
    clearAutomatic: () => {
      calls.clear++;
      Object.assign(view.automation, { hasCache: false, hasResults: false, completed: 0, phase: 'idle', error: '' });
    },
    ...overrides,
  });
  return { state, view, calls, focused };
}

test('zero-result paused caches can be confirmed, and Escape cancels without closing the panel', () => {
  const { state, calls, focused } = mountPanel();
  state.requestAutomaticClear();
  assert.equal(state.automaticClearConfirm, true);
  assert.equal(focused.at(-1), 'automaticClearCancel');
  let stopped = false;
  state.handleEscape({ stopPropagation() { stopped = true; } });
  assert.equal(stopped, true);
  assert.equal(state.automaticClearConfirm, false);
  assert.equal(state.panelOpen, true);
  assert.equal(calls.clear, 0);
  assert.equal(focused.at(-1), 'automaticClearButton');
});

test('successful clearing refreshes progress, replaces old messages, and focuses an enabled action', async () => {
  const { state, view, calls, focused } = mountPanel();
  Object.assign(view.automation, { completed: 2, hasResults: true, error: '旧采集错误' });
  state.automaticError = '旧导出错误';
  state.automaticMessage = '旧同步消息';
  const revision = state.revision;
  state.requestAutomaticClear();
  await state.clearAutomatic();
  assert.equal(calls.clear, 1);
  assert.equal(state.automaticClearConfirm, false);
  assert.equal(state.automaticClearing, false);
  assert.equal(state.automaticError, '');
  assert.equal(state.automaticMessage, '自动化缓存已清空。');
  assert.equal(state.view.automation.completed, 0);
  assert.equal(state.view.automation.total, 4);
  assert.equal(state.view.automation.hasCache, false);
  assert.ok(state.revision > revision);
  assert.equal(state.dateStart, '2026-11-01');
  assert.equal(state.dateEnd, '2026-11-30');
  assert.equal(focused.at(-1), 'automaticStartButton');
});

test('failed clearing preserves the cache and shows the error without success feedback', async () => {
  const { state, view } = mountPanel({ clearAutomatic: () => { throw new Error('另一个页面正在使用缓存'); } });
  state.automaticMessage = '旧同步成功';
  state.requestAutomaticClear();
  await state.clearAutomatic();
  assert.equal(view.automation.hasCache, true);
  assert.equal(state.automaticClearConfirm, true);
  assert.equal(state.automaticClearing, false);
  assert.equal(state.automaticError, '另一个页面正在使用缓存');
  assert.equal(state.automaticMessage, '');
});

test('running and transfer states block clearing, including a state change after confirmation', async () => {
  const busyStates = [
    (state, view) => { view.running = true; },
    (state, view) => { view.automation.active = true; },
    (state, view) => { view.automation.busy = true; },
    (state) => { state.automaticStarting = true; },
    (state) => { state.automaticSyncing = true; },
    (state) => { state.automaticDownloading = true; },
    (state) => { state.automaticClearing = true; },
    (state) => { state.syncing = true; },
    (state, view) => { view.automation.hasCache = false; },
  ];
  for (const setBusy of busyStates) {
    const { state, view, calls } = mountPanel();
    setBusy(state, view);
    state.requestAutomaticClear();
    assert.equal(state.automaticClearConfirm, false);
    state.automaticClearConfirm = true;
    await state.clearAutomatic();
    assert.equal(calls.clear, 0);
  }
});

test('confirmation blocks competing start, sync and export actions until canceled', async () => {
  const { state, calls } = mountPanel();
  state.requestAutomaticClear();
  state.startRun();
  state.download();
  await state.startAutomatic();
  await state.downloadAutomatic();
  await state.syncAutomatic();
  await state.syncFiles();
  assert.ok(Object.values(calls).every((count) => count === 0));
  state.cancelAutomaticClear();
  await state.downloadAutomatic();
  assert.equal(calls.automaticDownload, 1);
});

test('an unfinished automatic export prevents clearing and duplicate exports', async () => {
  let finish;
  let downloads = 0;
  const { state, calls } = mountPanel({ downloadAutomatic: () => {
    downloads++;
    return new Promise((resolve) => { finish = resolve; });
  } });
  const exporting = state.downloadAutomatic();
  assert.equal(state.automaticDownloading, true);
  state.requestAutomaticClear();
  await state.downloadAutomatic();
  assert.equal(state.automaticClearConfirm, false);
  assert.equal(calls.clear, 0);
  assert.equal(downloads, 1);
  finish();
  await exporting;
  assert.equal(state.automaticDownloading, false);
  state.requestAutomaticClear();
  assert.equal(state.automaticClearConfirm, true);
});
