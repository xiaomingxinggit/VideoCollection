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

// Runs only in the task's top document. Removing a notice must never invoke
// one of its actions (the primary Qianchuan button starts a deletion flow).
function watchNotices() {
  if (window !== top) return;
  const qc = location.origin === 'https://qianchuan.jinritemai.com';
  if (!qc && location.origin !== 'https://fxg.jinritemai.com') return;
  const installed = Symbol.for('video-collection.notices');
  if (window[installed]) return;
  const base = qc ? 'aurora-qc-modal' : 'ws-arrival-modal';
  const title = qc ? /^低效计划清理通知/ : /^商品信息不一致请在\d+天内修改/;
  const dialogs = document.getElementsByClassName(base);

  function coversPage(node) {
    if (!['absolute', 'fixed'].includes(getComputedStyle(node).position)) return false;
    const rect = node.getBoundingClientRect();
    return rect.left <= 1 && rect.top <= 1 && rect.right >= document.documentElement.clientWidth - 1
      && rect.bottom >= document.documentElement.clientHeight - 1;
  }

  function removeNotices() {
    if (!dialogs.length) return;
    for (const dialog of [...dialogs]) {
      const heading = dialog.querySelector('h1,h2,h3,h4,h5,h6,[role="heading"],.' + base + '-title');
      const text = (heading || dialog).textContent.replace(/\s/g, '').replace(/^(×|关闭弹窗|关闭)/, '');
      if (!dialog.matches('[role="dialog"][aria-modal="true"]')
        || !dialog.querySelector('button[aria-label*="关闭"]')
        || !title.test(text)
        || dialog.querySelector('form,input,textarea,select,iframe,[contenteditable="true"],#captcha_container,[role="dialog"]')
        || !dialog.getClientRects().length || getComputedStyle(dialog).visibility === 'hidden') continue;
      // The backdrop can be the wrapper itself or a sibling of the modal wrap.
      // Never remove a shared portal, an application root or an unrelated mask.
      let layer = dialog;
      while (layer.parentElement?.matches('div:not(#app,#root,[role])')) {
        const parent = layer.parentElement;
        if (parent.childElementCount === 2) {
          const sibling = layer.previousElementSibling || layer.nextElementSibling;
          if (sibling.matches('div.' + base + '-mask:empty') && coversPage(sibling)) sibling.remove();
        }
        if (parent.childElementCount !== 1 || !coversPage(parent)) break;
        layer = parent;
      }
      layer.remove();
    }
  }

  const observer = new MutationObserver(removeNotices);
  window[installed] = observer;
  observer.observe(document, {
    childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ['role', 'aria-modal', 'aria-label', 'hidden', 'class', 'style'],
  });
  removeNotices();
}

export async function installReportScripts(page, marker) {
  await page.addInitScript(guardDispatch, marker);
  await page.addInitScript(watchNotices);
}

export async function prepareReportPage(page, marker) {
  await installReportScripts(page, marker);
  // The popup may already have loaded its first document before the popup event was delivered.
  try {
    await page.evaluate(guardDispatch, marker);
    await page.evaluate(watchNotices);
  } catch (error) {
    if (!error.message.includes('Execution context was destroyed')) throw error;
  }
}

export async function enterFromDoudian(page, signal, progress) {
  signal.throwIfAborted();
  progress('正在打开抖店');
  const links = page.getByText('巨量千川', { exact: true }).filter({ visible: true });
  try {
    await page.addInitScript(watchNotices);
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
