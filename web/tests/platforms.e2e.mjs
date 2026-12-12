import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { collectTarget } from '../server/collector/platforms.mjs';

const period = { startDate: '2026-04-03', endDate: '2026-04-09' };
const qianchuan = 'https://qianchuan.jinritemai.com';
const compass = 'https://compass.jinritemai.com';
let browser;

before(async () => { browser = await chromium.launch({ channel: 'chrome', headless: true }); });
after(async () => { await browser?.close(); });

async function site(t, handler) {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  t.after(() => page.close());
  await page.route('**/*', async route => {
    const request = route.request();
    const data = await handler(new URL(request.url()), request);
    if (typeof data === 'string') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: data });
    if (data) return route.fulfill({ json: data });
    return route.abort();
  });
  return page;
}

function materialPage(id, name, { silentLive = false, requestDelay = 0 } = {}) {
  return `<!doctype html>
    <div class="qc-navigator-account">
      <span class="shop-name">${name}</span><span class="shop-name gray">ID: ${id}</span>
      <button data-auto-id="popover-hover-slot" onmouseenter="document.querySelector('.checkout-account').hidden=false">账户</button>
    </div>
    <button hidden class="checkout-account" onclick="document.querySelector('.qc-ui-navigator-account-item').hidden=false">切换</button>
    <div class="qc-ui-navigator-account-item" hidden>
      <a href="/home?aavid=102" class="account-name">演示店-6</a>
      <a href="/home?aavid=103" class="account-name">演示店-66</a>
    </div>
    <button role="tab" aria-selected="true">视频素材</button>
    <label><input name="mode" type="radio" class="aurora-qc-radio-button-input" value="1" ${silentLive ? '' : 'checked'}>推商品</label>
    <label><input name="mode" type="radio" class="aurora-qc-radio-button-input" value="2" ${silentLive ? 'checked' : ''}>推直播间</label>
    <script>
      let controller;
      function load(mode) {
        controller?.abort();
        controller = new AbortController();
        fetch('/ad/api/data/v1/common/statQuery?aavid=${id}&reqFrom=roi2_material_list', {
          signal: controller.signal,
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            DataSetKey: 'roi2_video_material_analysis', StartTime: '2026-02-01 00:00:00', EndTime: '2026-02-02 23:59:59',
            PageParams: { Offset: 0, Limit: 10 },
            Filters: { Conditions: [
              { Field: 'material_type', Values: ['3'] }, { Field: 'marketing_goal', Values: [mode] },
              { Field: 'advertiser_id', Values: ['${id}'] }
            ] }
          })
        });
      }
      if (location.pathname.includes('roi2-material-analysis')) {
        fetch('/ad/api/v1/account/user/info?aavid=${id}');
        if (!${silentLive}) load('1');
        document.onchange = event => {
          const mode = event.target.value;
          if (${requestDelay}) setTimeout(() => load(mode), ${requestDelay});
          else load(mode);
        };
      }
    </script>`;
}

async function openMaterials(t, initialResponse, options) {
  const calls = [];
  const page = await site(t, (url, request) => {
    if (url.origin !== qianchuan) return;
    const advId = url.searchParams.get('aavid');
    const advName = advId === '102' ? '演示店-6' : '演示店';
    if (url.pathname === '/login') return `<!doctype html>
      <div class="account-list-item" hidden><a href="/home?aavid=102" class="nickname">演示店-6</a></div>
      <script>setTimeout(() => document.querySelector('div').hidden = false, 400)</script>`;
    if (request.isNavigationRequest()) return materialPage(advId, advName, options);
    if (url.pathname.endsWith('/user/info')) return {
      status_code: 0, data: { accountInfo: { advId, advName }, shopInfo: { shopId: '91', shopName: '演示店' } },
    };
    if (url.pathname.endsWith('/statQuery')) {
      const body = request.postDataJSON();
      if (body.StartTime === '2026-04-03 00:00:00') calls.push([advId, body.OrderBy[0].Field]);
      else if (initialResponse) return initialResponse(body);
      return { status_code: 0, data: { StatsData: { TotalCount: 0, Rows: [] } } };
    }
  });
  await page.goto(qianchuan + '/home?aavid=101');
  return { page, calls };
}

test('千川切换至精确的 -6 账户，主动请求两种推广类型，结果不包含身份请求', async t => {
  const { page, calls } = await openMaterials(t);
  const identities = [];
  const result = await collectTarget({
    page, source: 'qianchuan', period, target: '演示店-6', onIdentity: info => identities.push(info),
  });
  assert.deepEqual(identities, [{ name: '演示店-6', accountId: '102', shopId: '91' }]);
  assert.equal(result.shop.name, '演示店');
  assert.deepEqual(calls, [['102', 'live_show_count_for_roi2_v2'], ['102', 'product_show_count_for_roi2']]);
  assert.equal(result.complete, true);
  assert.equal(JSON.stringify(result).includes('aavid'), false);
});

test('重连后广告主不一致时暂停，不主动切回目标掩盖页面变化', async t => {
  const { page, calls } = await openMaterials(t);
  await assert.rejects(collectTarget({
    page, source: 'qianchuan', period, target: '演示店-6', recovering: true,
  }), /账户/);
  assert.deepEqual(calls, []);
});

test('千川登录页延迟加载账户列表时选择唯一匹配的目标', async t => {
  const { page, calls } = await openMaterials(t);
  await page.goto(qianchuan + '/login');
  await collectTarget({ page, source: 'qianchuan', period, target: '演示店-6', signal: AbortSignal.timeout(4500) });
  assert.deepEqual(calls.map(([id]) => id), ['102', '102']);
});

test('千川页头已出现但有验证提示时保留原页，人工完成验证后才进入素材页', async t => {
  const { page, calls } = await openMaterials(t);
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div id="captcha_container">等待人工验证</div>'));
  const messages = [];
  const task = collectTarget({
    page, source: 'qianchuan', period, signal: AbortSignal.timeout(6000), progress: message => messages.push(message),
  });
  await new Promise(resolve => setTimeout(resolve, 450));
  const pathBeforeVerification = new URL(page.url()).pathname;
  await page.evaluate(() => document.querySelector('#captcha_container')?.remove());
  await task;
  assert.equal(pathBeforeVerification, '/home');
  assert.ok(messages.some(message => message.includes('人工验证')));
  assert.equal(calls.length, 2);
});

test('千川等待 iframe 里的人工验证时可以暂停，不发起采集请求', async t => {
  const { page, calls } = await openMaterials(t);
  const controller = new AbortController();
  const messages = [];
  const task = collectTarget({
    page, source: 'qianchuan', period, signal: controller.signal, progress: message => messages.push(message),
    async onIdentity() {
      await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<iframe src="about:blank#captcha"></iframe>'));
      setTimeout(() => controller.abort(), 220);
    },
  });
  await assert.rejects(task, { name: 'AbortError' });
  assert.ok(messages.some(message => message.includes('人工验证')));
  assert.equal(await page.locator('input[value="1"]').isChecked(), true);
  assert.deepEqual(calls, []);
});

test('人工验证后重新核对原千川账户，身份变化时不得进入采集页', async t => {
  const { page, calls } = await openMaterials(t);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<div id="captcha_container">审核中</div>');
    setTimeout(() => {
      document.querySelector('.shop-name').textContent = '另一账户';
      document.querySelector('#captcha_container').remove();
    }, 300);
  });
  await assert.rejects(collectTarget({ page, source: 'qianchuan', period, signal: AbortSignal.timeout(4500) }), /账户/);
  assert.equal(new URL(page.url()).pathname, '/home');
  assert.deepEqual(calls, []);
});

test('千川模板失败不发起分页，也不向客户端暴露站点的报错内容', async t => {
  const { page, calls } = await openMaterials(t, () => ({ status_code: 401, error: 'private-response' }));
  await assert.rejects(collectTarget({ page, source: 'qianchuan', period }), error =>
    error.message.includes('列表查询失败') && !error.message.includes('private-response'));
  assert.deepEqual(calls, []);
});

test('切换推广类型前先等当前模板完成，避免页面中止上一次请求', async t => {
  const { page, calls } = await openMaterials(t, async () => {
    await new Promise(resolve => setTimeout(resolve, 380));
    return { status_code: 0, data: { StatsData: { TotalCount: 0, Rows: [] } } };
  });
  await collectTarget({ page, source: 'qianchuan', period, signal: AbortSignal.timeout(5500) });
  assert.deepEqual(calls.map(([id]) => id), ['101', '101']);
});

for (const requestDelay of [0, 250]) {
  test(`千川初选直播间但未发出模板，切换后等待新请求及响应再切回（请求延迟 ${requestDelay}ms）`, async t => {
    const modes = [];
    const { page, calls } = await openMaterials(t, async body => {
      modes.push(body.Filters.Conditions.find(item => item.Field === 'marketing_goal').Values[0]);
      await new Promise(resolve => setTimeout(resolve, 400));
      return { status_code: 0, data: { StatsData: { TotalCount: 0, Rows: [] } } };
    }, { silentLive: true, requestDelay });
    await collectTarget({ page, source: 'qianchuan', period, signal: AbortSignal.timeout(6500) });
    assert.deepEqual(modes, ['1', '2']);
    assert.deepEqual(calls, [['101', 'live_show_count_for_roi2_v2'], ['101', 'product_show_count_for_roi2']]);
  });
}

test('等待素材模板响应时暂停，立即结束等待且不回放迟到响应', async t => {
  const pending = Promise.withResolvers();
  const controller = new AbortController();
  const { page, calls } = await openMaterials(t, () => pending.promise);
  const task = collectTarget({
    page, source: 'qianchuan', period, signal: controller.signal,
    onIdentity: () => setTimeout(() => controller.abort(), 300),
  });
  const release = () => pending.resolve({ status_code: 0, data: { StatsData: { TotalCount: 0 } } });
  let fallbackTriggered = false;
  const fallback = setTimeout(() => { fallbackTriggered = true; release(); }, 1600);
  try {
    await assert.rejects(task, { name: 'AbortError' });
    assert.equal(fallbackTriggered, false);
    assert.deepEqual(calls, []);
  } finally {
    clearTimeout(fallback);
    release();
  }
});

const videoPage = (name, showAccount) => `<!doctype html>
  <header id="compass-shop-header">
    <span class="userName-test" onmouseover="document.querySelector('button').hidden=false">${name}</span>
  </header>
  <button hidden onclick="document.querySelector('[role=dialog]').hidden=false">切换数据视角</button>
  <div role="dialog" hidden>
    <button class="roleItem-test" onclick="location.assign('/home?next=2')"><span class="introName-test">乙店</span></button>
  </div>
  <button role="tab">象限图</button>
  <button role="tab" onclick="load()">列表</button>
  <script>
    fetch('/business_api/home/unify_track');
    if (${showAccount}) fetch('/ecomauth/loginv1/get_account_info');
    function load() {
      fetch('/compass_api/shop/video/overview/video_list?' + new URLSearchParams({
        begin_date: '2026/01/01 00:00:00', end_date: '2026/01/03 00:00:00', page_no: '1', page_size: '10'
      }));
    }
  </script>`;

async function openVideos(t, { changeAtEnd, homeOnly, wrongHome } = {}) {
  const calls = [];
  const visits = [];
  let second = false;
  const page = await site(t, (url, request) => {
    if (url.origin !== compass) return;
    if (url.searchParams.has('next')) second = true;
    const name = second ? '乙店' : '甲店';
    const id = second ? '92' : '91';
    if (request.isNavigationRequest()) {
      visits.push([name, url.pathname]);
      return videoPage(name, !homeOnly || url.pathname === '/shop');
    }
    if (url.pathname.endsWith('/unify_track')) return { st: 0, data: { shop_id: calls.length && changeAtEnd ? '93' : id } };
    if (url.pathname.endsWith('/get_account_info')) return { st: 0, data: {
      account_id: wrongHome ? '999' : id, account_name: name,
    } };
    if (url.pathname.endsWith('/video_list')) {
      if (url.searchParams.get('begin_date') === '2026/04/03 00:00:00') {
        calls.push([name, url.searchParams.get('sort_field'), url.searchParams.get('is_asc')]);
      }
      return { st: 0, data: { module_data: { core_data_0: { compass_general_table_value: {
        data: [{ cell_info: { video: { video: { video_id: '1', video_title: '片段' } },
          watch_cnt: { index_values: { value: { value: 21000 } } } } }],
        page_result: { page_no: 1, page_size: 10, total: 1 },
      } } } } };
    }
  });
  return { page, calls, visits };
}

test('罗盘切换数据视角，返回自营视频后触发列表，主动请求指定日期及观看倒序', async t => {
  const { page, calls } = await openVideos(t);
  const result = await collectTarget({ page, source: 'compass', period, target: '乙店' });
  assert.deepEqual(calls, [['乙店', 'watch_cnt', 'false']]);
  assert.equal(result.shop.name, '乙店');
  assert.deepEqual(result.rows, [{ title: '片段', watchCount: 21000 }]);
});

test('罗盘当前店铺采集结束后身份失配时拒绝归档', async t => {
  const { page, calls } = await openVideos(t, { changeAtEnd: true });
  await assert.rejects(collectTarget({ page, source: 'compass', period, target: '' }), /店铺/);
  assert.equal(calls.length, 1);
});

test('自营视频页仅有视角信息时，切店后经罗盘首页核验当前账户并返回重新采集', async t => {
  const { page, calls, visits } = await openVideos(t, { homeOnly: true });
  const result = await collectTarget({
    page, source: 'compass', period, target: '乙店', signal: AbortSignal.timeout(5000),
  });
  assert.deepEqual(visits.slice(-2), [['乙店', '/shop'], ['乙店', '/shop/video/self']]);
  assert.deepEqual(calls, [['乙店', 'watch_cnt', 'false']]);
  assert.equal(result.shop.name, '乙店');
});

test('罗盘首页账户与视频视角不同即暂停，不同步或回放明细', async t => {
  const { page, calls } = await openVideos(t, { homeOnly: true, wrongHome: true });
  await assert.rejects(collectTarget({
    page, source: 'compass', period, target: '乙店', signal: AbortSignal.timeout(5000),
  }), /店铺/);
  assert.deepEqual(calls, []);
});
