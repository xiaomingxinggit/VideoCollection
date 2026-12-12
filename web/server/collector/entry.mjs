import { CollectorError } from './errors.mjs';

const home = new URL('https://fxg.jinritemai.com/ffa/mshop/homepage/index');
export const reportOrigin = 'https://qianchuan.jinritemai.com';

// This function runs in the page. The native bridge can detach the extension from Chrome.
export function guardDispatch(marker) {
  if (window !== top || location.origin !== 'https://qianchuan.jinritemai.com') return;
  if (!window.__videoCollectionDocument) {
    Object.defineProperty(window, '__videoCollectionDocument', { value: marker });
  }
  const proto = HTMLIFrameElement.prototype;
  const installed = Symbol.for('video-collection.qianchuan.dispatch');
  if (proto[installed]) return;
  const bridge = 'bytedance://dispatch_message/';
  const src = Object.getOwnPropertyDescriptor(proto, 'src');
  const setAttribute = proto.setAttribute;
  Object.defineProperty(proto, 'src', {
    ...src,
    set(value) {
      if (value !== bridge) src.set.call(this, value);
    },
  });
  Object.defineProperty(proto, 'setAttribute', {
    configurable: true, writable: true,
    value(name, value) {
      if (value === bridge && typeof name === 'string' && name.toLowerCase() === 'src') return;
      return setAttribute.apply(this, arguments);
    },
  });
  Object.defineProperty(proto, installed, { value: true });
}

export async function prepareReportPage(page, marker) {
  await page.addInitScript(guardDispatch, marker);
  // The popup may already have loaded its first document before the popup event was delivered.
  await page.evaluate(guardDispatch, marker).catch(error => {
    if (!error.message.includes('Execution context was destroyed')) throw error;
  });
}

export async function enterFromDoudian(page, signal, progress) {
  signal.throwIfAborted();
  progress('正在打开抖店');
  const links = page.getByText('巨量千川', { exact: true }).filter({ visible: true });
  try {
    await page.goto(home.href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (new URL(page.url()).origin !== home.origin) progress('请在 Chrome 中登录抖店');
    await links.first().waitFor({ state: 'visible', timeout: 90000 });
  } catch {
    signal.throwIfAborted();
    throw new CollectorError('未找到巨量千川入口，请检查抖店登录状态和店铺权限');
  }
  let entry;
  const total = await links.count();
  for (let i = 0; i < total; i++) {
    const link = links.nth(i);
    const box = await link.boundingBox({ timeout: 5000 });
    if (!box || box.y < 0 || box.y >= 100) continue;
    if (entry) throw new CollectorError('抖店顶部有多个巨量千川入口，无法确认');
    entry = link;
  }
  if (!entry || new URL(page.url()).origin !== home.origin) throw new CollectorError('无法确认抖店顶部的巨量千川入口');
  progress('正在从抖店进入千川');
  await entry.hover({ timeout: 6000 });
  signal.throwIfAborted();
  if (new URL(page.url()).origin !== home.origin) throw new CollectorError('抖店页面已切换');
  const pending = page.waitForEvent('popup', { timeout: 15000 });
  const closePending = () => { void pending.then(popup => popup.close()).catch(() => {}); };
  signal.addEventListener('abort', closePending, { once: true });
  try {
    const [popup] = await Promise.all([pending, entry.click({ timeout: 8000 })]);
    await popup.waitForURL(url => url.origin === reportOrigin, { waitUntil: 'commit', timeout: 15000 });
    signal.throwIfAborted();
    if (new URL(popup.url()).origin !== reportOrigin) throw new Error();
    return popup;
  } catch {
    signal.throwIfAborted();
    closePending();
    throw new CollectorError('未能从抖店打开千川，请检查弹窗权限和登录状态');
  } finally {
    signal.removeEventListener('abort', closePending);
  }
}
