import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { unzipSync } from 'fflate';
import { chromium } from 'playwright-core';
import * as XLSX from 'xlsx';
import { createSyncServer } from '../server/sync-server.mjs';
import { enterFromDoudian, prepareReportPage } from '../server/collector/entry.mjs';

const period = { startDate: '2026-05-01', endDate: '2026-05-30' };

function simulatedSites(targets, requests) {
  const accounts = targets.qianchuan;
  const shops = targets.compass;
  let selected = 2;
  return route => {
    const request = route.request();
    const { hostname, pathname, searchParams } = new URL(request.url());
    const html = body => route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html>' + body });
    if (hostname === 'fxg.jinritemai.com') {
      return html('<a target="_blank" href="https://qianchuan.jinritemai.com/home?aavid=102">巨量千川</a>');
    }
    if (hostname === 'qianchuan.jinritemai.com') {
      const advId = searchParams.get('aavid');
      const advName = accounts[Number(advId) - 100];
      if (!advName) return route.abort();
      if (request.isNavigationRequest()) return html(`
        <div class="qc-navigator-account"><span class="shop-name">${advName}</span>
          <button data-auto-id="popover-hover-slot">账户</button></div>
        <button class="checkout-account">切换</button>
        <div class="qc-ui-navigator-account-item">${accounts.map((name, i) =>
          '<a class="account-name" href="/home?aavid=' + (100 + i) + '">' + name + '</a>').join('')}</div>
        <script>
          if (location.pathname.includes('roi2-material-analysis')) {
            fetch('/ad/api/v1/account/user/info?aavid=${advId}');
            for (const mode of ['2','1']) fetch('/ad/api/data/v1/common/statQuery?aavid=${advId}', {
              method: 'POST', body: JSON.stringify({
                DataSetKey: 'roi2_video_material_analysis', reqFrom: 'roi2_material_list',
                StartTime: '2026-01-01 00:00:00', EndTime: '2026-01-01 23:59:59',
                PageParams: { Offset: 0, Limit: 10 },
                Filters: { Conditions: [{ Field: 'material_type', Values: ['3'] }, { Field: 'marketing_goal', Values: [mode] }] }
              }),
            });
          }
        </script>`);
      if (pathname.endsWith('/user/info')) {
        const shopName = advName.replace(/-6$/, '');
        return route.fulfill({ json: { status_code: 0, data: {
          accountInfo: { advName, advId }, shopInfo: { shopName, shopId: String(200 + shops.indexOf(shopName)) },
        } } });
      }
      if (pathname.endsWith('/statQuery')) {
        const body = request.postDataJSON();
        if (body.StartTime === '2026-05-01 00:00:00' && body.EndTime === '2026-05-30 23:59:59') requests.push(advName);
        const row = {
          Dimensions: { material_id: { Value: '1' }, material_name_v2: { Value: '演示素材' } },
          Metrics: { stat_cost_for_roi2: { Value: 1200 }, live_show_count_for_roi2_v2: { Value: 21000 },
            product_show_count_for_roi2: { Value: 24000 } },
        };
        return route.fulfill({ json: { status_code: 0, data: { StatsData: { TotalCount: 1, Rows: [row] } } } });
      }
    }
    if (hostname === 'compass.jinritemai.com') {
      if (searchParams.has('switch')) selected = Number(searchParams.get('switch'));
      const name = shops[selected];
      const id = String(200 + selected);
      if (request.isNavigationRequest()) return html(`
        <header id="compass-shop-header"><span class="userName-demo">${name}</span></header>
        <button>切换数据视角</button>
        <div role="dialog">${shops.map((shop, i) =>
          '<a class="introName" href="/shop/video/self?switch=' + i + '">' + shop + '</a>').join('')}</div>
        <script>
          fetch('/business_api/home/unify_track');
          fetch('/ecomauth/loginv1/get_account_info');
          fetch('/compass_api/shop/video/overview/video_list?page_no=1&page_size=10&begin_date=2026/01/01+00:00:00&end_date=2026/01/01+00:00:00');
        </script>`);
      if (pathname.endsWith('/unify_track')) return route.fulfill({ json: { st: 0, data: { shop_id: id } } });
      if (pathname.endsWith('/get_account_info')) return route.fulfill({ json: { st: 0, data: {
        account_name: name, account_id: id,
      } } });
      if (pathname.endsWith('/video_list')) {
        if (searchParams.get('begin_date') === '2026/05/01 00:00:00' && searchParams.get('end_date') === '2026/05/30 00:00:00') {
          requests.push(name);
        }
        const table = {
          page_result: { page_no: 1, page_size: 10, total: 1 },
          data: [{ cell_info: { video: { video: { video_id: '1', video_title: '演示视频' } },
            watch_cnt: { index_values: { value: { value: 24000 } } } } }],
        };
        return route.fulfill({ json: { st: 0, data: { module_data: { core_data_0: { compass_general_table_value: table } } } } });
      }
    }
    return route.abort();
  };
}

test('本机一键采集仅连接一次 Chrome，依次归档千川四账户、罗盘三店，并打包七份明细', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'video-pipeline-'));
  let connections = 0;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const requests = [];
  const server = await createSyncServer({ dataDir, collectorOptions: {
    async connect(_, signal) {
      connections++;
      const context = await browser.newContext({ serviceWorkers: 'block' });
      await context.route('**/*', simulatedSites(targets, requests));
      let page = await context.newPage();
      return {
        get page() { return page; },
        async enter(progress) {
          page = await enterFromDoudian(page, signal, progress);
          await prepareReportPage(page, 'synthetic');
        },
        close: () => context.close(),
      };
    },
  } });
  t.after(async () => {
    await browser.close();
    await server.closeCollector();
    server.close();
    await rm(dataDir, { recursive: true, force: true });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/';
  async function get(path) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    return response.json();
  }
  const { targets } = await get('collection');
  const { token } = await get('sync/connection');
  const started = await fetch(base + 'collection/start', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Video-Collection-Token': token },
    body: JSON.stringify({ source: 'all', selection: 'all', period }),
  });
  assert.equal(started.status, 200);
  const deadline = Date.now() + 30000;
  let job;
  do {
    await delay(150);
    job = (await get('collection')).jobs.all;
  } while (job.phase === 'running' && Date.now() < deadline);
  assert.equal(job.phase, 'complete', job.message);
  assert.equal(connections, 1);
  assert.deepEqual(job.completed.map(item => item.source), [
    'qianchuan', 'qianchuan', 'qianchuan', 'qianchuan', 'compass', 'compass', 'compass',
  ]);
  assert.deepEqual(job.completed.map(item => item.name), [...targets.qianchuan, ...targets.compass]);
  assert.deepEqual(job.completed.map(item => item.rowCount), [2, 2, 2, 2, 1, 1, 1]);
  assert.deepEqual(requests, [...targets.qianchuan.flatMap(name => [name, name]), ...targets.compass]);

  const { files } = await get('sync/files');
  assert.equal(files.length, 7);
  const scopes = new Map();
  for (const { source, name, fileId, revision, rowCount } of job.completed) {
    const { file, snapshots } = await get('sync/files/' + fileId);
    assert.deepEqual([file.source, file.accountName, file.revision, file.rowCount], [source, name, revision, rowCount]);
    assert.deepEqual([file.startDate, file.endDate], [period.startDate, period.endDate]);
    assert.equal(snapshots.length, 1);
    scopes.set(fileId, snapshots[0].scope);
  }
  assert.equal(new Set(scopes.values()).size, 7);
  const zip = await fetch(base + 'collection/all/' + job.id + '/download');
  assert.equal(zip.status, 200);
  const books = Object.entries(unzipSync(new Uint8Array(await zip.arrayBuffer())));
  assert.equal(books.length, 7);
  for (const [filename, bytes] of books) {
    assert.match(filename, /\.xlsx$/);
    const workbook = XLSX.read(bytes);
    const { file, sources } = JSON.parse(workbook.Custprops.VideoCollectionSync);
    assert.equal(sources.length, 1);
    assert.equal(sources[0].scope, scopes.get(file.id));
    assert.equal(scopes.delete(file.id), true);
    assert.deepEqual(workbook.SheetNames, file.source === 'qianchuan' ? ['千川素材', '千川低展现', '千川低消耗'] : ['自营视频']);
  }
  assert.equal(scopes.size, 0);
});
