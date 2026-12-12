import { setTimeout as delay } from 'node:timers/promises';
import { CollectorError } from './errors.mjs';
import { collectReport, readTemplate } from './reports.mjs';

const qianchuan = {
  origin: 'https://qianchuan.jinritemai.com',
  report: '/dataV3/roi2-material-analysis',
  account: '/ad/api/v1/account/user/info',
  list: '/ad/api/data/v1/common/statQuery',
};
const compass = {
  origin: 'https://compass.jinritemai.com',
  report: '/shop/video/self',
  account: '/ecomauth/loginv1/get_account_info',
  shop: '/business_api/home/unify_track',
  list: '/compass_api/shop/video/overview/video_list',
};
const changed = '页面、店铺或推广账户已变化，请核对身份后继续。';
const clean = value => typeof value === 'string' ? value.trim() : '';

export function verifyIdentity(source, header, account, shop) {
  if (source === 'qianchuan') {
    const name = clean(account?.data?.accountInfo?.advName);
    const accountId = clean(account?.data?.accountInfo?.advId);
    const shopId = clean(account?.data?.shopInfo?.shopId);
    const shopName = clean(account?.data?.shopInfo?.shopName);
    if (String(account?.status_code) !== '0' || !accountId || !shopId || !shopName
      || !name || name !== header.name || accountId !== header.accountId) {
      throw new CollectorError('无法核验千川账户与店铺，请检查登录及账户信息。');
    }
    return { name, accountId, shopId, shopName };
  }
  const name = clean(account?.data?.account_name);
  const shopId = clean(shop?.data?.shop_id);
  if (String(account?.st) !== '0' || String(shop?.st) !== '0' || !shopId
    || shopId !== clean(account?.data?.account_id) || !name || name !== header.name) {
    throw new CollectorError('罗盘店铺与当前视角不一致，请检查登录及店铺信息。');
  }
  return { name, accountId: shopId, shopId, shopName: name };
}

async function waitFor(check, signal, message, timeout = 15000, verification) {
  let deadline = Date.now() + timeout;
  do {
    signal?.throwIfAborted();
    if (await verification?.()) deadline = Date.now() + timeout;
    const result = await check();
    if (result) return result;
    await delay(150, null, { signal });
  } while (Date.now() < deadline);
  throw new CollectorError(message);
}

function verificationGuard(page, signal, progress) {
  const challenge = page.locator('#captcha_container:visible, iframe[src*="captcha"]:visible').first();
  return async () => {
    signal?.throwIfAborted();
    if (new URL(page.url()).origin !== qianchuan.origin || !await challenge.isVisible()) return false;
    const before = await readHeader(page, qianchuan);
    progress('请在 Chrome 完成千川人工验证，完成后自动继续');
    await waitFor(async () => !await challenge.isVisible(), signal, '等待千川人工验证超时，请完成验证后继续。', 180000);
    progress('正在重新核对千川账户');
    const after = await readHeader(page, qianchuan);
    if (before && (after?.name !== before.name || after.accountId !== before.accountId)) throw new CollectorError(changed);
    return true;
  };
}

async function readHeader(page, site) {
  const url = new URL(page.url());
  if (url.origin !== site.origin) return null;
  const header = await page.evaluate(isMaterial => {
    const visible = node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
    const selector = isMaterial ? '.qc-navigator-account .shop-name:not(.gray)' : '#compass-shop-header [class*="userName-"]';
    const names = [...document.querySelectorAll(selector)].filter(visible);
    if (names.length !== 1) return null;
    const label = names[0].closest('.qc-navigator-account')?.querySelector('.shop-name.gray');
    const accountId = (label?.title || label?.textContent || '').trim().replace(/^ID\s*[：:]\s*/i, '');
    return { name: names[0].textContent.trim(), accountId };
  }, site === qianchuan).catch(error => {
    if (/Execution context was destroyed/.test(error.message)) return null;
    throw error;
  });
  if (!header?.name || page.url() !== url.href) return null;
  if (site === qianchuan) {
    const ids = url.searchParams.getAll('aavid');
    if (ids.length > 1 || (ids.length && header.accountId && ids[0] !== header.accountId)) return null;
    header.accountId ||= ids[0];
    if (!/^\d+$/.test(header.accountId)) return null;
  }
  return header;
}

async function selectTarget({ page, site, target, signal, progress, recovering, verification }) {
  if (site === compass) await page.goto(site.origin + site.report, { waitUntil: 'domcontentloaded' });
  const options = { timeout: 10000 };
  let choseLogin = false;
  const waitHeader = async expected => waitFor(async () => {
    const url = new URL(page.url());
    if (!expected && !recovering && !choseLogin && target && site === qianchuan
      && url.origin === site.origin && /^\/login\/?$/.test(url.pathname)) {
      const choice = page.locator('.account-list-item .nickname:visible').and(page.getByText(target, { exact: true }));
      if (await choice.count() === 1) {
        choseLogin = true;
        await choice.click(options);
      }
    }
    const info = await readHeader(page, site);
    if (info && (!expected || info.name === expected)) return info;
  }, signal, '未能确认目标店铺或账户，请在 Chrome 检查登录和权限。', 30000, verification);

  const initial = await waitHeader();
  if (!target || initial.name === target) return initial;
  if (recovering) throw new CollectorError(changed);
  progress(site === qianchuan ? '正在切换千川账户' : '正在切换罗盘店铺');
  signal?.throwIfAborted();
  if (site === qianchuan) {
    await page.locator('.qc-navigator-account [data-auto-id="popover-hover-slot"]:visible').hover(options);
    await page.locator('.checkout-account:visible').filter({ hasText: /^\s*切换\s*$/ }).click(options);
    await page.locator('.qc-ui-navigator-account-item .account-name:visible')
      .and(page.getByText(target, { exact: true })).click(options);
  } else {
    await page.locator('#compass-shop-header [class*="userName-"]:visible').hover(options);
    await page.getByText('切换数据视角', { exact: true }).filter({ visible: true }).click(options);
    await page.locator('[role="dialog"] [class*="introName"]:visible')
      .and(page.getByText(target, { exact: true })).click(options);
  }
  const selected = await waitHeader(target);
  if (site === qianchuan && initial.accountId === selected.accountId) throw new CollectorError(changed);
  return selected;
}

async function compassHomeAccount(page, header, signal) {
  const home = compass.origin + '/shop';
  const [response] = await Promise.all([
    page.waitForResponse(response => {
      const url = new URL(response.url());
      const request = response.request();
      return url.origin === compass.origin && url.pathname === compass.account && !url.username && !url.password
        && request.method() === 'GET' && request.frame() === page.mainFrame() && !request.redirectedFrom();
    }, { timeout: 15000 }).catch(error => {
      if (error.name === 'TimeoutError') throw new CollectorError('罗盘首页未返回账户信息，请检查店铺登录状态。');
      throw error;
    }),
    page.goto(home, { waitUntil: 'domcontentloaded' }),
  ]);
  signal?.throwIfAborted();
  const json = response.ok() ? await response.json().catch(() => null) : null;
  const id = clean(json?.data?.account_id);
  if (String(json?.st) !== '0' || !id || clean(json?.data?.account_name) !== header.name) throw new CollectorError(changed);
  const name = page.locator('#compass-shop-header').getByText(header.name, { exact: true }).filter({ visible: true });
  await waitFor(() => name.isVisible(), signal, '无法核验罗盘首页店铺。');
  const current = new URL(page.url());
  if (current.origin !== compass.origin || current.pathname !== '/shop') throw new CollectorError(changed);
  return { id, url: response.url() };
}

// Run inside the task page. Neither credentials nor signed URLs are returned to the client.
async function pageQuery({ site, accountId, query }) {
  const url = new URL(query.url);
  const ids = new URL(location.href).searchParams.getAll('aavid');
  if (location.origin !== site.origin || location.pathname !== site.report
    || (accountId && (ids.length !== 1 || ids[0] !== accountId))
    || url.origin !== site.origin || url.username || url.password
    || ![site.account, site.shop, site.list].includes(url.pathname)) return { changed: true };
  try {
    const response = await fetch(new Request(url, {
      method: query.method, headers: query.headers, body: query.body,
      credentials: 'same-origin', mode: 'same-origin', redirect: 'error',
      signal: AbortSignal.timeout(15000),
    }));
    return { status: response.status, json: await response.json().catch(() => null) };
  } catch (error) {
    return { status: 0, timedOut: error.name === 'TimeoutError' };
  }
}

// Start listening before navigation and keep only the last matching request of each kind.
function observe({ page, site, source, header }) {
  const identities = new Map();
  const lists = new Map();
  function rememberIdentity(url) {
    if (url.origin !== site.origin || url.username || url.password) return;
    if (site === qianchuan) {
      const ids = url.searchParams.getAll('aavid');
      if (ids.length !== 1 || ids[0] !== header.accountId) return;
    }
    if (url.pathname === site.account || url.pathname === site.shop) identities.set(url.pathname, url.href);
  }

  async function capture(request) {
    let url;
    try {
      if (request.frame() !== page.mainFrame() || request.redirectedFrom()) return;
      const current = new URL(page.url());
      if (current.origin !== site.origin || current.pathname !== site.report) return;
      url = new URL(request.url());
    } catch { return; }
    if (url.origin !== site.origin) return;
    if (request.method() === 'GET') rememberIdentity(url);
    if (url.pathname !== site.list) return;
    const template = readTemplate(source, {
      accountId: header.accountId, url: url.href, method: request.method(),
      headers: request.headers(), body: request.postData(),
    });
    if (!template) return;
    const pending = { template };
    lists.set(template.mode, pending);
    try {
      const response = await request.response();
      const json = response?.ok() ? await response.json() : null;
      pending.ok = String(site === qianchuan ? json?.status_code : json?.st) === '0';
    } catch { pending.ok = false; }
  }

  page.on('request', capture);
  return {
    lists,
    async identityUrls(signal, verification) {
      const paths = [site.account, site.shop].filter(Boolean);
      if (paths.some(path => !identities.has(path))) {
        // Some startup requests can precede attachment. Only reuse same-document GET endpoints.
        const resources = await page.evaluate(paths => performance.getEntriesByType('resource')
          .filter(item => ['fetch', 'xmlhttprequest'].includes(item.initiatorType))
          .map(item => new URL(item.name))
          .filter(url => url.origin === location.origin && paths.includes(url.pathname))
          .map(url => url.href), paths);
        for (const url of resources) rememberIdentity(new URL(url));
      }
      let home;
      if (site === compass && !identities.has(site.account)) {
        // The self-video page may only request the shop ID. Resolve its name on the same task tab.
        home = await compassHomeAccount(page, header, signal);
        lists.clear();
        identities.clear();
        identities.set(site.account, home.url);
        await page.goto(site.origin + site.report, { waitUntil: 'domcontentloaded' });
        await waitFor(() => readHeader(page, site), signal, '未能确认自营视频页店铺。');
      }
      await waitFor(() => paths.every(path => identities.has(path)), signal, '未收到店铺身份请求，请重新登录后继续。', 15000, verification);
      return { urls: paths.map(path => identities.get(path)), homeId: home?.id };
    },
    dispose() { page.off('request', capture); },
  };
}

async function prepareTemplates({ page, site, lists, signal, verification }) {
  const options = { timeout: 10000 };
  const ready = () => waitFor(() => {
    const requests = [...lists.values()];
    if (requests.some(item => item.ok === false)) throw new CollectorError('列表查询失败，请检查登录及权限后继续。');
    if (requests.every(item => item.ok)) return requests.map(item => item.template);
  }, signal, '等待列表响应超时，请检查登录及权限后继续。', 15000, verification);
  if (site === qianchuan) {
    const tab = page.getByRole('tab', { name: '视频素材', exact: true });
    const radio = mode => page.locator('label:visible').filter({
      has: page.locator('input.aurora-qc-radio-button-input[value="' + mode + '"]'),
    }).or(page.locator('label:visible').filter({ hasText: mode === '2' ? /^\s*推直播间\s*$/ : /^\s*推商品\s*$/ }));
    const selectMode = async mode => {
      await verification();
      const previous = lists.get(mode);
      await radio(mode).click(options);
      // The page may debounce a change, then cancel its request on the next click.
      await waitFor(() => lists.get(mode) !== previous, signal, '未收到视频素材请求，请检查推广类型和账户权限。', 15000, verification);
      await ready();
    };
    await waitFor(async () => lists.size || await tab.isVisible() || await radio('1').isVisible(),
      signal, '未找到视频素材标签，请检查账户权限。', 15000, verification);
    if (await tab.isVisible() && await tab.getAttribute('aria-selected') !== 'true') await tab.click(options);
    await ready();
    for (const mode of ['2', '1']) {
      if (lists.has(mode)) continue;
      const label = radio(mode);
      await label.waitFor({ state: 'visible', ...options });
      if (await label.locator('input').isChecked() && !lists.has(mode)) {
        await selectMode(mode === '2' ? '1' : '2');
      }
      if (!lists.has(mode)) await selectMode(mode);
    }
  } else if (!lists.size) {
    for (const name of ['象限图', '列表']) {
      signal?.throwIfAborted();
      await page.getByRole('tab', { name, exact: true }).click(options);
    }
    await waitFor(() => lists.size, signal, '未收到罗盘视频明细请求，请检查当前店铺。');
  }
  return ready();
}

export async function collectTarget({ page, source, target, period, signal, progress = () => {}, onIdentity, recovering }) {
  const site = source === 'qianchuan' ? qianchuan : compass;
  signal?.throwIfAborted();
  progress('正在核对店铺，请在 Chrome 完成登录或验证');
  const verification = verificationGuard(page, signal, progress);
  const header = await selectTarget({ page, site, target, signal, progress, recovering, verification });
  const accountId = site === qianchuan ? header.accountId : undefined;
  const report = new URL(site.report, site.origin);
  if (accountId) report.searchParams.set('aavid', accountId);

  async function checkHeader() {
    await verification();
    const current = await readHeader(page, site);
    if (new URL(page.url()).pathname !== site.report || current?.name !== header.name
      || (accountId && current.accountId !== accountId)) throw new CollectorError(changed);
  }
  async function request(query) {
    await checkHeader();
    const result = await page.evaluate(pageQuery, { site, accountId, query });
    await checkHeader();
    if (result.changed) throw new CollectorError(changed);
    return result;
  }
  async function identify(urls) {
    const responses = await Promise.all(urls.map(url => request({ method: 'GET', url })));
    const [account, shop] = responses.map(({ status, json }) => status >= 200 && status < 300 ? json : null);
    return verifyIdentity(source, header, account, shop);
  }

  const observer = observe({ page, site, source, header });
  let identity, urls, templates;
  try {
    await verification();
    await page.goto(report.href, { waitUntil: 'domcontentloaded' });
    await waitFor(() => readHeader(page, site), signal, '未能确认报表页店铺或账户。', 15000, verification);
    const resolved = await observer.identityUrls(signal, verification);
    urls = resolved.urls;
    identity = await identify(urls);
    if (resolved.homeId && resolved.homeId !== identity.shopId) throw new CollectorError(changed);
    const { name, shopId } = identity;
    await onIdentity?.({ name, accountId: identity.accountId, shopId });
    progress(site === qianchuan ? '正在准备两种推广类型' : '正在准备视频明细');
    templates = await prepareTemplates({ page, site, lists: observer.lists, signal, verification });
  } finally {
    observer.dispose();
  }

  const snapshot = await collectReport({ source, period, identity, templates, request, signal, onProgress: progress });
  const final = await identify(urls);
  if (final.shopId !== identity.shopId || final.shopName !== identity.shopName) throw new CollectorError(changed);
  signal?.throwIfAborted();
  return snapshot;
}
