import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { enterFromDoudian, guardDispatch, prepareReportPage } from '../server/collector/entry.mjs';

const home = 'https://fxg.jinritemai.com/ffa/mshop/homepage/index';
const report = 'https://qianchuan.jinritemai.com';
const bridge = 'bytedance://dispatch_message/';

function documentAt(url, nested = false) {
  const navigations = [];
  class Frame {
    set src(value) { navigations.push(value); this.address = value; }
    get src() { return this.address; }
    setAttribute(name, value) { navigations.push([name, value]); }
  }
  const window = {};
  const context = vm.createContext({ window, top: nested ? {} : window, location: new URL(url), HTMLIFrameElement: Frame });
  return {
    navigations, frame: new Frame(),
    install: (fn, id) => fn === guardDispatch && vm.runInContext('(' + fn + ')(' + JSON.stringify(id) + ')', context),
  };
}

test('blocks only the exact iframe bridge in the current and next task documents', async () => {
  const current = documentAt(report);
  const next = documentAt(report + '/home');
  const page = {
    addInitScript: async (fn, id) => next.install(fn, id),
    evaluate: async (fn, id) => current.install(fn, id),
  };
  await prepareReportPage(page, 'marker');
  await prepareReportPage(page, 'marker');
  for (const { frame, navigations } of [current, next]) {
    frame.src = 'about:blank';
    frame.src = bridge;
    frame.setAttribute('SRC', bridge);
    assert.equal(frame.src, 'about:blank');
    const allowed = [bridge + '?other', bridge + 'path', 'bytedance://other/', report];
    for (const url of allowed) frame.src = url;
    frame.setAttribute('title', bridge);
    assert.deepEqual(navigations, ['about:blank', ...allowed, ['title', bridge]]);
  }
});

test('never changes DouDian, foreign origins or nested documents', () => {
  for (const page of [documentAt(home), documentAt(report + '.example.org'), documentAt(report, true)]) {
    page.install(guardDispatch, 'unused');
    page.frame.src = bridge;
    assert.deepEqual(page.navigations, [bridge]);
  }
});

function doudian() {
  const steps = [];
  const popup = {
    url: () => report + '/home',
    waitForURL: async predicate => { assert.ok(predicate(new URL(popup.url()))); },
    close: async () => steps.push('close'),
  };
  const link = {
    filter: () => link, first: () => link, waitFor: async () => {}, count: async () => 1,
    nth: () => link, boundingBox: async () => ({ y: 18, width: 60, height: 21 }),
    hover: async () => steps.push('hover'), click: async () => steps.push('click'),
  };
  const page = {
    addInitScript: async () => {},
    goto: async url => steps.push(url),
    url: () => home,
    getByText: (text, options) => {
      assert.equal(text, '巨量千川');
      assert.equal(options.exact, true);
      return link;
    },
    waitForEvent: async name => { steps.push(name); return popup; },
  };
  return { steps, popup, link, page };
}

test('listens before clicking the unique top entry and checks both origins', async () => {
  const { steps, page, link, popup } = doudian();
  const enter = () => enterFromDoudian(page, new AbortController().signal, () => {});
  assert.equal(await enter(), popup);
  assert.deepEqual(steps, [home, 'hover', 'popup', 'click']);
  steps.length = 0;
  link.count = async () => 2;
  await assert.rejects(enter(), /多个/);
  link.count = async () => 1;
  page.url = () => 'https://example.org/';
  await assert.rejects(enter(), /入口/);
  assert.ok(!steps.includes('click'));
  page.url = () => home;
  popup.url = () => report + '.example.org/';
  await assert.rejects(enter(), /打开千川/);
  assert.equal(steps.at(-1), 'close');
});

test('abort closes a task popup while its destination is still loading', async () => {
  const { steps, page, popup } = doudian();
  const controller = new AbortController();
  const waiting = Promise.withResolvers();
  const navigation = Promise.withResolvers();
  popup.waitForURL = () => {
    waiting.resolve();
    return navigation.promise;
  };
  const pending = enterFromDoudian(page, controller.signal, () => {});
  await waiting.promise;
  controller.abort();
  await new Promise(resolve => setImmediate(resolve));
  const closedDuringWait = steps.includes('close');
  navigation.resolve();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.ok(closedDuringWait);
  assert.equal(steps.filter(step => step === 'close').length, 1);
});
