import assert from 'node:assert/strict';
import test from 'node:test';
import { collectReport, readTemplate } from '../server/collector/reports.mjs';

const period = { startDate: '2026-11-01', endDate: '2026-11-25' };
const identity = { shopId: 'shop-a', shopName: '测试店铺', accountId: 'advertiser-a' };
const materialUrl = 'https://qianchuan.jinritemai.com/ad/api/data/v1/common/statQuery?aavid=advertiser-a';
const videoUrl = 'https://compass.jinritemai.com/compass_api/shop/video/overview/video_list'
  + '?page_no=7&page_size=3&date_type=21&begin_date=2026/11/18+00:00:00&end_date=2026/11/24+00:00:00'
  + '&account_type=1&author_id=author-a&range_type=0&sort_field=pay_amt&is_asc=true&extra=keep';

function materialRequest(mode) {
  return {
    method: 'POST', url: materialUrl, accountId: identity.accountId,
    headers: { 'Content-Type': 'application/json', cookie: 'unused', host: 'unused' },
    body: {
      DataSetKey: 'roi2_video_material_analysis', reqFrom: 'roi2_material_list',
      StartTime: '2026-11-20 00:00:00', EndTime: '2026-11-22 23:59:59',
      PageParams: { Offset: 20, Limit: 20, extra: 'keep' }, Metrics: ['like_count'],
      Filters: { Conditions: [
        { Field: 'advertiser_id', Values: ['advertiser-a'] },
        { Field: 'marketing_goal', Values: [mode] },
        { Field: 'material_type', Values: ['3'] },
      ] },
    },
  };
}

function materials(rows, total = rows.length) {
  return { status: 200, json: { status_code: 0, data: { StatsData: { TotalCount: String(total), Rows: rows } } } };
}

function material(id, spend, impressions) {
  return {
    Dimensions: { material_id: { Value: id }, material_name_v2: { Value: '素材 ' + id } },
    Metrics: {
      stat_cost_for_roi2: { Value: spend },
      live_show_count_for_roi2_v2: { Value: impressions },
      product_show_count_for_roi2: { Value: impressions },
    },
  };
}

function qianchuan(request) {
  return {
    source: 'qianchuan', identity, period, request,
    templates: ['1', '2'].map((mode) => readTemplate('qianchuan', materialRequest(mode))),
  };
}

function videos(pageNo, values, total = values.length) {
  const table = {
    page_result: { page_no: pageNo, page_size: '3', total },
    data: values.map(([id, count]) => ({
      cell_info: {
        video: { video: { video_id: id, video_title: ' ' + id + ' ' } },
        watch_cnt: { index_values: { value: { value: count } } },
      },
    })),
  };
  return { status: 200, json: { st: 0, data: {
    module_data: { core_data_0: { compass_general_table_value: table } },
  } } };
}

function compass(request) {
  return {
    source: 'compass', identity: { shopId: identity.shopId, shopName: identity.shopName }, period, request,
    templates: [readTemplate('compass', { method: 'GET', url: videoUrl })],
  };
}

test('only exact list endpoints, unambiguous filters and the verified advertiser are eligible', () => {
  const raw = materialRequest('2');
  assert.equal(readTemplate('qianchuan', { ...raw, body: JSON.stringify(raw.body) }).mode, '2');
  for (const patch of [
    { method: 'GET' }, { body: 'invalid' }, { url: materialUrl + '&aavid=other' },
    { url: materialUrl.replace('advertiser-a', 'other') }, { url: materialUrl + '&reqFrom=summary' },
    { url: materialUrl.replace('https://', 'https://user@') },
    { body: { ...raw.body, DataSetKey: 'other' } }, { body: { ...raw.body, aavid: 'other' } },
    { body: { ...raw.body, Filters: { Conditions: raw.body.Filters.Conditions.concat(raw.body.Filters.Conditions[1]) } } },
    { body: { ...raw.body, Filters: { Conditions: [
      { Field: 'advertiser_id', Values: ['other'] }, ...raw.body.Filters.Conditions.slice(1),
    ] } } },
    materialRequest('3'),
  ]) assert.equal(readTemplate('qianchuan', { ...raw, ...patch }), null);
  for (const url of [
    'invalid', videoUrl.replace('https:', 'http:'), videoUrl.replace('video_list', 'other'),
    videoUrl.replace('page_size=3', 'page_size=0'), videoUrl + '&shop_id=other',
    videoUrl.replace('2026/11/18', '2026/11/31'),
  ]) assert.equal(readTemplate('compass', { url, method: 'GET', accountId: 'shop-a' }), null);
});

test('both promotion types request the full period, include required metrics and preserve other fields', async () => {
  const queries = [];
  const messages = [];
  const options = qianchuan(async (request) => {
    assert.equal(request.method, 'POST');
    assert.equal(request.url, materialUrl);
    assert.deepEqual(request.headers, { 'content-type': 'application/json' });
    queries.push(JSON.parse(request.body));
    return materials([]);
  });
  const result = await collectReport({ ...options, onProgress: (message) => messages.push(message) });
  assert.equal(queries.length, 2);
  for (const [idx, metric] of ['live_show_count_for_roi2_v2', 'product_show_count_for_roi2'].entries()) {
    const query = queries[idx];
    assert.deepEqual(query.OrderBy, [{ Field: metric, Type: 2 }]);
    assert.deepEqual(new Set(query.Metrics), new Set([metric, 'stat_cost_for_roi2', 'like_count']));
    assert.equal(query.StartTime, '2026-11-01 00:00:00');
    assert.equal(query.EndTime, '2026-11-25 23:59:59');
    assert.deepEqual(query.PageParams, { Offset: 0, Limit: 100, extra: 'keep' });
    assert.deepEqual(query.Filters, materialRequest(idx ? '1' : '2').body.Filters);
  }
  assert.deepEqual(result.rows, []);
  assert.equal(result.scope, 'v1:1iqaqu6');
  assert.deepEqual(result.shop, { key: 'v1:1tp7k97', name: '测试店铺' });
  assert.ok(messages.length && messages.every((message) => typeof message === 'string'));
  assert.doesNotMatch(JSON.stringify({ result, messages }), /advertiser-a|shop-a|unused|https:/);
});

test('Qianchuan scans later pages, deduplicates per goal and keeps the three distinct threshold buckets', async () => {
  const first = [
    material('zero-spend', 0, 21000), material('later-qualified', 950, 20500),
    material('low-spend', 999.99, 20001), material('both-boundaries', 1000, 20000),
    material('impression-boundary', 999.99, 20000), material('spend-boundary', 1000, 19999),
    material('low-impressions', 1000.01, 19999), material('both-low', 999.99, 19999),
    ...Array.from({ length: 92 }, (_, index) => material('excluded' + index, 1, 1)),
  ];
  const second = [
    material('later-qualified', 1010, 20000), material('low-spend', 1800, 1000),
    material('late-low-impressions', 2400, 0), material('bad-impressions', 2600, -1),
    material('bad-spend', -1, 38000), material('non-integer-impressions', 2600, 999.5),
  ];
  const product = material('low-spend', 1400, 30000);
  delete product.Metrics.live_show_count_for_roi2_v2;
  const result = await collectReport(qianchuan(async ({ body }) => {
    const query = JSON.parse(body);
    if (query.OrderBy[0].Field === 'product_show_count_for_roi2') return materials([product]);
    assert.ok([0, 100].includes(query.PageParams.Offset));
    return materials(query.PageParams.Offset ? second : first, 106);
  }));
  assert.equal(result.scanned, 107);
  assert.deepEqual(result.rows.map(({ materialId, promotionType, bucket }) => [materialId, promotionType, bucket]), [
    ['both-boundaries', '推直播间', undefined],
    ['later-qualified', '推直播间', undefined],
    ['low-impressions', '推直播间', 'lowImpressions'],
    ['late-low-impressions', '推直播间', 'lowImpressions'],
    ['zero-spend', '推直播间', 'lowSpend'],
    ['low-spend', '推直播间', 'lowSpend'],
    ['low-spend', '推商品', undefined],
  ]);
  assert.equal(result.rows[2].spendYuan, 1000.01);
  assert.equal(result.rows[3].impressions, 0);
});

test('missing or conflicting templates, wrong advertiser, missing metrics and incomplete pages block archival', async () => {
  const options = qianchuan(() => assert.fail('invalid template requested'));
  for (const templates of [[], [options.templates[0]], [...options.templates, options.templates[0]]]) {
    await assert.rejects(collectReport({ ...options, templates }), /模板|请求/);
  }
  await assert.rejects(collectReport({ ...options, identity: { ...identity, accountId: 'other' } }), /账户|模板/);
  const other = material('one', 1000, 20000);
  other.Dimensions.advertiser_id = { Value: 'other' };
  const missing = material('two', 1000, 20000);
  delete missing.Metrics.stat_cost_for_roi2;
  const wrongOffset = materials([]);
  wrongOffset.json.data.StatsData.PageParams = { Offset: 100 };
  for (const response of [materials([other]), materials([missing]), materials([], 1), wrongOffset]) {
    await assert.rejects(collectReport(qianchuan(async () => response)), /账户|指标|分页/);
  }
});

test('Compass preserves the remaining query and only stops at 20,000 on a descending scan', async () => {
  const result = await collectReport(compass(async ({ url, method, body }) => {
    assert.equal(method, 'GET');
    assert.equal(body, undefined);
    assert.deepEqual(Object.fromEntries(new URL(url).searchParams), {
      begin_date: '2026/11/01 00:00:00', end_date: '2026/11/25 00:00:00', page_no: '1', page_size: '3',
      date_type: '4', range_type: '0', account_type: '1', author_id: 'author-a',
      sort_field: 'watch_cnt', is_asc: 'false', extra: 'keep',
    });
    return videos(1, [['达标', '20001'], ['边界', 20000], ['低于', 19999]], 50);
  }));
  assert.deepEqual(result, {
    schemaVersion: 1, source: 'compass', complete: true, scope: 'v1:mc5mn9',
    shop: { key: 'v1:1tp7k97', name: '测试店铺' }, ...period,
    scanned: 3, collectedAt: result.collectedAt, rows: [{ title: '达标', watchCount: 20001 }],
  });
  assert.ok(Number.isFinite(Date.parse(result.collectedAt)));
});

test('Compass rechecks the shop after observing an early list and before issuing any replay', async () => {
  const templateFor = (shopId) => readTemplate('compass', { method: 'GET', url: videoUrl + '&shop_id=' + shopId });
  const options = compass(async () => videos(1, []));
  const result = await collectReport({ ...options, templates: [templateFor('shop-a')] });
  assert.equal(result.scanned, 0);
  await assert.rejects(collectReport({
    ...options, templates: [templateFor('other')], request: () => assert.fail('wrong shop requested'),
  }), /账户|店铺/);
  assert.equal(templateFor('shop-a&shop_id=other'), null);
});

test('timeouts, missing watch counts and mismatched response identities prevent a complete report', async () => {
  const wrongShop = videos(1, []);
  wrongShop.json.data.shop_id = 'other';
  const wrongAdvertiser = materials([]);
  wrongAdvertiser.json.data.advertiser_id = 'other';
  await assert.rejects(collectReport(compass(async () => wrongShop)), /店铺/);
  await assert.rejects(collectReport(qianchuan(async () => wrongAdvertiser)), /账户/);
  await assert.rejects(collectReport(compass(async () => videos(1, [['缺少指标', null]]))), /观看次数/);
  await assert.rejects(collectReport(compass(async () => ({ status: 0, timedOut: true }))), /超时/);
});

test('Compass keeps the page preset for matching dates and scans through out-of-order rows', async () => {
  const options = compass(async ({ url }) => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('date_type'), '21');
    return params.get('page_no') === '1'
      ? videos(1, [['一', 30000], ['二', 19000], ['三', 25000]], 5)
      : videos(2, [['三', 25000], ['四', 31000]], 5);
  });
  const result = await collectReport({ ...options, period: { startDate: '2026-11-18', endDate: '2026-11-24' } });
  assert.equal(result.scanned, 5);
  assert.deepEqual(result.rows, [
    { title: '四', watchCount: 31000 }, { title: '一', watchCount: 30000 }, { title: '三', watchCount: 25000 },
  ]);
});

test('Compass rejects inconsistent and repeated pages and never displays raw API fields', async () => {
  for (const response of [
    videos(2, []), videos(1, [['一', 3]], 8), { status: 429 }, { status: 401 }, { status: 200, json: { st: 'private' } },
  ]) {
    await assert.rejects(collectReport(compass(async () => response)), (error) => {
      assert.doesNotMatch(error.message, /private|https:/);
      return /分页|页码|限流|登录|请求|数据/.test(error.message);
    });
  }
  const rows = [['一', 30000], ['二', 30000], ['三', 30000]];
  for (const total of [6, 7]) {
    await assert.rejects(collectReport(compass(async ({ url }) => new URL(url).searchParams.get('page_no') === '1'
      ? videos(1, rows, 6) : videos(2, rows, total))), /重复|总量/);
  }
});

test('a stopped report cannot emit a completed snapshot when the last response arrives late', async () => {
  const controller = new AbortController();
  const options = compass(async () => {
    controller.abort();
    return videos(1, []);
  });
  await assert.rejects(collectReport({ ...options, signal: controller.signal }), { name: 'AbortError' });
});
