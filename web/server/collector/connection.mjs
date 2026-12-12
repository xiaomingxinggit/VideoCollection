import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { enterFromDoudian, guardDispatch, prepareReportPage, reportOrigin } from './entry.mjs';
import { CollectorError } from './errors.mjs';
import { chromeProfile } from './settings.mjs';

async function interruptible(pending, signal, onLate) {
  const abort = Promise.withResolvers();
  const cancel = () => abort.reject(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });
  try {
    signal.throwIfAborted();
    return await Promise.race([pending, abort.promise]);
  } catch (error) {
    if (signal.aborted) {
      void pending.then(onLate).catch(() => {});
      signal.throwIfAborted();
    }
    throw error;
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}

export async function trackTaskPage(page) {
  const marker = randomUUID();
  const context = page.context();
  const candidates = new Set();
  const added = candidate => candidates.add(candidate);
  const dispose = () => {
    context.off('page', added);
    candidates.clear();
  };
  // Never enumerate pre-existing tabs. Only a new handle to this document is eligible.
  context.on('page', added);
  try {
    await prepareReportPage(page, marker);
  } catch (error) {
    dispose();
    throw error;
  }

  async function matches(candidate) {
    if (candidate.isClosed() || !candidate.url().startsWith(reportOrigin + '/')) return false;
    const id = await candidate.evaluate(() => window.__videoCollectionDocument).catch(() => null);
    return id === marker && !candidate.isClosed() && candidate.url().startsWith(reportOrigin + '/');
  }

  async function recover(previous, signal) {
    if (!previous.url().startsWith(reportOrigin + '/')) return null;
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(2500)]);
    try {
      while (!deadline.aborted) {
        for (const candidate of candidates) {
          if (candidate === previous || !await interruptible(matches(candidate), deadline)) continue;
          // Another detach can invalidate this handle while the extension is reattaching.
          const prepared = await interruptible(candidate.addInitScript(guardDispatch, marker).then(() => true, () => false), deadline);
          if (!prepared) continue;
          if (await interruptible(matches(candidate), deadline)) return candidate;
        }
        await delay(100, undefined, { signal: deadline });
      }
    } catch {
      signal.throwIfAborted();
    }
    return null;
  }
  return { recover, dispose };
}

async function closeResource(resource) {
  await resource?.close().catch(() => {});
}

export async function connect({ profile, token }, signal = new AbortController().signal, driver) {
  signal.throwIfAborted();
  const endpoint = 'extension://chrome' + (profile === 'Default' ? '' : '/' + encodeURIComponent(chromeProfile(profile)));
  const headers = {
    'x-playwright-extension-client-name': 'VideoCollection',
    'x-playwright-extension-tab-group': 'false',
  };
  if (token) {
    headers['x-playwright-extension-token'] = token;
    headers['x-playwright-extension-close-tabs-on-disconnect'] = 'true';
  }
  let browser, page, doudian, tracker, closing;
  function close() {
    closing ??= (async () => {
      signal.removeEventListener('abort', close);
      tracker?.dispose();
      await closeResource(page);
      if (doudian !== page) await closeResource(doudian);
      await closeResource(browser);
    })();
    return closing;
  }
  try {
    driver ??= (await import('playwright-core')).chromium;
    signal.throwIfAborted();
    browser = await interruptible(driver.connectOverCDP(endpoint, {
      noDefaults: true, headers, timeout: token ? 20000 : 60000,
    }), signal, closeResource);
    signal.throwIfAborted();
    const context = browser.contexts()[0];
    // A manual pairing may expose an existing user tab. Only token sessions create a fresh blank tab.
    const blank = token && context.pages().find(candidate => candidate.url() === 'about:blank');
    page = blank || await interruptible(context.newPage(), signal, closeResource);
    signal.throwIfAborted();
    signal.addEventListener('abort', close, { once: true });
    return {
      get page() { return page; },
      close,
      async enter(progress) {
        doudian = page;
        page = await interruptible(enterFromDoudian(doudian, signal, progress), signal, closeResource);
        signal.throwIfAborted();
        tracker = await interruptible(trackTaskPage(page), signal, late => late.dispose());
        if (signal.aborted) tracker.dispose();
        signal.throwIfAborted();
      },
      async recover() {
        const replacement = await tracker.recover(page, signal);
        signal.throwIfAborted();
        if (!replacement) throw new CollectorError('千川标签页已关闭或扩展连接已断开，请检查 Chrome 后继续');
        page = replacement;
      },
    };
  } catch (error) {
    await close();
    signal.throwIfAborted();
    if (error.message?.includes('Extension not found')) throw new CollectorError('请在当前 Chrome 配置中安装 Playwright 扩展');
    throw new CollectorError(token ? 'Chrome 连接失败，请检查配置、扩展版本和 Token' : 'Chrome 连接失败，请在扩展页面允许连接');
  }
}
