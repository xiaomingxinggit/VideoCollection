import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { connect, trackTaskPage } from '../server/collector/connection.mjs';

test('manual pairing creates a task tab and abort never closes the user-selected tab', async () => {
  const closed = [];
  const existing = { close: async () => closed.push('existing') };
  const own = { close: async () => closed.push('own') };
  const context = { pages: () => [existing], newPage: async () => own };
  const controller = new AbortController();
  const chromium = { connectOverCDP: async (endpoint, options) => {
    assert.equal(endpoint, 'extension://chrome/Profile%201');
    assert.equal(options.noDefaults, true);
    assert.equal(options.headers['x-playwright-extension-token'], undefined);
    assert.notEqual(options.headers['x-playwright-extension-close-tabs-on-disconnect'], 'true');
    return { contexts: () => [context], close: async () => closed.push('browser') };
  } };
  const session = await connect({ profile: 'Profile 1' }, controller.signal, chromium);
  assert.equal(session.page, own);
  controller.abort();
  await session.close();
  await session.close();
  assert.deepEqual(closed, ['own', 'browser']);
});

test('automatic pairing reuses the new extension session blank tab only', async () => {
  const blank = { url: () => 'about:blank', close: async () => {} };
  const existing = { url: () => 'https://example.org/' };
  const context = { pages: () => [existing, blank] };
  const token = 'test_'.repeat(8);
  const chromium = { connectOverCDP: async (endpoint, options) => {
    assert.equal(endpoint, 'extension://chrome');
    assert.equal(options.headers['x-playwright-extension-token'], token);
    return { contexts: () => [context], close: async () => {} };
  } };
  const session = await connect({ profile: 'Default', token }, undefined, chromium);
  assert.equal(session.page, blank);
  await session.close();
});

test('aborting a pending connection closes late resources and never navigates them', async () => {
  const controller = new AbortController();
  const pending = Promise.withResolvers();
  const closed = Promise.withResolvers();
  const promise = connect({ profile: 'Default' }, controller.signal, { connectOverCDP: () => pending.promise });
  controller.abort();
  await assert.rejects(promise, { name: 'AbortError' });
  let touched = false;
  pending.resolve({ contexts() { touched = true; }, close: async () => closed.resolve() });
  await closed.promise;
  assert.equal(touched, false);
});

test('connection errors do not pass through browser details or the pairing secret', async () => {
  const token = 'test_'.repeat(8);
  const chromium = { connectOverCDP: async () => { throw new Error('private ' + token); } };
  await assert.rejects(connect({ profile: 'Default', token }, undefined, chromium),
    error => /Chrome/.test(error.message) && !error.message.includes('private') && !error.message.includes(token));
});

const report = 'https://qianchuan.jinritemai.com';

function trackedPage() {
  const context = new EventEmitter();
  const tab = {
    url: () => report + '/home',
    context: () => context,
    isClosed: () => false,
    addInitScript: async (_, marker) => { if (marker) tab.marker = marker; },
    evaluate: async () => {},
  };
  return { tab, context };
}

test('a new page must have the original document marker and origin before it can be reattached', async () => {
  const { tab, context } = trackedPage();
  let unrelatedReads = 0;
  const existing = { ...tab, evaluate: async () => { unrelatedReads++; return tab.marker; } };
  context.pages = () => [existing, tab];
  const tracker = await trackTaskPage(tab);
  assert.ok(tab.marker);
  tab.isClosed = () => true;
  context.emit('page', { ...existing, url: () => report + '.example.org/' });
  context.emit('page', { ...existing, evaluate: async () => 'different' });
  context.emit('page', { ...existing, evaluate: async () => tab.marker,
    addInitScript: async () => { throw new Error('Detached while handling command'); } });
  context.emit('page', { ...existing, evaluate: async () => tab.marker, addInitScript: async function () {
    this.evaluate = async () => undefined;
  } });
  const replacement = {
    ...existing, evaluate: async () => tab.marker,
    addInitScript: async (_, id) => { if (id) replacement.installed = id; },
  };
  context.emit('page', replacement);
  assert.equal(await tracker.recover(tab, new AbortController().signal), replacement);
  assert.equal(replacement.installed, tab.marker);
  assert.equal(unrelatedReads, 0);
  tracker.dispose();
  assert.equal(context.listenerCount('page'), 0);
});

test('cancellation interrupts a stuck reattachment probe', async () => {
  const { tab, context } = trackedPage();
  const tracker = await trackTaskPage(tab);
  context.emit('page', { ...tab, evaluate: () => new Promise(() => {}) });
  const controller = new AbortController();
  const pending = tracker.recover(tab, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  tracker.dispose();
});
