const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function mountPanel(view) {
  const filename = path.join(__dirname, '..', 'qianchuan-material-collector.user.js');
  const userscript = fs.readFileSync(filename, 'utf8');
  const opening = userscript.indexOf('const videoCollectionLiquidUi = (() => {');
  const closing = userscript.indexOf('\n})();', opening) + '\n})();'.length;
  let component;
  let state;
  const applied = [];
  const sandbox = {
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : ['2026-12-02T04:00:00Z'])); }
    },
    document: {
      createElement: () => ({ attachShadow: () => ({ append() {} }) }),
      body: { append() {} },
    },
    window: { addEventListener() {} },
    ElementPlus: {},
    Vue: {
      createApp(options) {
        component = options;
        return {
          use() {},
          mount() {
            state = component.data();
            state.sync = () => component.methods.sync.call(state);
            return state;
          },
        };
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(`${userscript.slice(opening, closing)}\nglobalThis.ui = videoCollectionLiquidUi;`, sandbox);
  sandbox.ui.mount({
    hostId: 'date-restore-test',
    initialPeriod: () => ({ startDate: view.startDate, endDate: view.endDate }),
    getView: () => view,
    isVisible: () => true,
    applyDates: (...args) => applied.push(args),
  });
  return { state, applied };
}

test('restored last-month queue highlights last month without changing its frozen dates', () => {
  for (const active of [true, false]) {
    const view = {
      startDate: '2026-11-01', endDate: '2026-11-30',
      periodAutomatic: false, automation: { active },
    };
    const { state, applied } = mountPanel(view);
    assert.equal(state.activePreset, 'previousMonth');
    assert.equal(state.dateStart, '2026-11-01');
    assert.equal(state.dateEnd, '2026-11-30');
    assert.equal(applied.length, 0);
  }
});

test('restored custom period has no month preset selected', () => {
  const view = {
    startDate: '2026-10-05', endDate: '2026-10-28',
    periodAutomatic: false, automation: { active: false },
  };
  const { state, applied } = mountPanel(view);
  assert.equal(state.activePreset, '');
  assert.equal(state.dateStart, view.startDate);
  assert.equal(state.dateEnd, view.endDate);
  assert.equal(applied.length, 0);
});

test('automatic month remains selected while manual changes clear a stale month selection', () => {
  const view = { startDate: '2026-12-01', endDate: '2026-12-01', periodAutomatic: true };
  const { state, applied } = mountPanel(view);
  assert.equal(state.activePreset, 'month');
  view.periodAutomatic = false;
  state.dateStart = '2026-10-08';
  state.dateEnd = '2026-10-14';
  state.sync();
  assert.equal(state.activePreset, '');
  assert.equal(state.dateStart, '2026-10-08');
  assert.equal(state.dateEnd, '2026-10-14');
  state.activePreset = '7d';
  state.sync();
  assert.equal(state.activePreset, '7d');
  assert.equal(applied.length, 0);
});
