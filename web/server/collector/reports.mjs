import { setTimeout as delay } from 'node:timers/promises';
import { CollectorError } from './errors.mjs';

const modes = [
  { code: '2', label: '推直播间', metric: 'live_show_count_for_roi2_v2' },
  { code: '1', label: '推商品', metric: 'product_show_count_for_roi2' },
];
const spendMetric = 'stat_cost_for_roi2';
const materialLimit = 100;
const allowedHeaders = ['content-type', 'accept', 'x-requested-with', 'x-csrftoken', 'x-csrf-token'];

// Preserve the identity keys of existing archives and previously downloaded workbooks.
function fingerprint(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return 'v1:' + (hash >>> 0).toString(36);
}

function count(value) {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

function dateOnly(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !value.startsWith('0000') && new Date(value + 'T00:00:00Z').toJSON()?.slice(0, 10) === value;
}

function compassDate(value) {
  const date = value?.replaceAll('/', '-').replace(/ 00:00:00$/, '');
  return dateOnly(date) && value.endsWith(' 00:00:00') ? date : null;
}

function singleFilter(conditions, field) {
  const filters = conditions.filter((item) => item?.Field === field);
  if (!filters.length) return undefined;
  const values = filters[0].Values;
  return filters.length === 1 && Array.isArray(values) && values.length === 1 ? String(values[0]) : null;
}

function matchesId(params, key, id) {
  const values = params.getAll(key);
  // Compass may issue its first list request before identity verification completes.
  // collectReport parses the template again with the verified shop ID before replay.
  return !values.length || (values.length === 1 && (!id || values[0] === id));
}

// A template is scoped to one verified page visit. Never serialize it into a job or result.
export function readTemplate(source, { method, url, body, headers = {}, accountId } = {}) {
  if (!URL.canParse(url)) return null;
  const target = new URL(url);
  if (target.username || target.password) return null;
  const params = target.searchParams;
  const safeHeaders = Object.fromEntries(Object.entries(headers)
    .map(([key, value]) => [key.toLowerCase(), value]).filter(([key]) => allowedHeaders.includes(key)));
  const template = { source, method, url: target.href, headers: safeHeaders };
  if (source === 'compass') {
    if (method !== 'GET' || target.origin !== 'https://compass.jinritemai.com'
      || target.pathname !== '/compass_api/shop/video/overview/video_list'
      || !matchesId(params, 'shop_id', accountId) || !matchesId(params, 'account_id', accountId)) return null;
    const pageSize = count(params.get('page_size'));
    const startDate = compassDate(params.get('begin_date'));
    const endDate = compassDate(params.get('end_date'));
    if (!count(params.get('page_no')) || !pageSize || !startDate || !endDate || startDate > endDate) return null;
    return { ...template, pageSize, startDate, endDate };
  }
  if (source !== 'qianchuan' || method !== 'POST' || target.origin !== 'https://qianchuan.jinritemai.com'
    || target.pathname !== '/ad/api/data/v1/common/statQuery' || !accountId
    || !params.has('aavid') || !matchesId(params, 'aavid', accountId)
    || !matchesId(params, 'advertiser_id', accountId) || !matchesId(params, 'reqFrom', 'roi2_material_list')) return null;
  let query;
  try { query = typeof body === 'string' ? JSON.parse(body) : body; } catch { return null; }
  const conditions = query?.Filters?.Conditions;
  const dateTime = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
  if (query?.DataSetKey !== 'roi2_video_material_analysis'
    || (query.reqFrom ?? params.get('reqFrom')) !== 'roi2_material_list'
    || [query.aavid, query.advertiser_id].some((id) => id != null && String(id) !== accountId)
    || !dateTime.test(query.StartTime) || !dateTime.test(query.EndTime)
    || count(query.PageParams?.Offset) === null || !count(query.PageParams?.Limit)
    || !Array.isArray(conditions) || singleFilter(conditions, 'material_type') !== '3') return null;
  const advertiser = singleFilter(conditions, 'advertiser_id');
  const mode = singleFilter(conditions, 'marketing_goal');
  if ((advertiser !== undefined && advertiser !== accountId) || !modes.some((item) => item.code === mode)) return null;
  return { ...template, body: query, mode };
}

async function queryPage({ request, signal, source, identity }, payload) {
  signal?.throwIfAborted();
  const result = await request(payload);
  signal?.throwIfAborted();
  if (result?.timedOut) throw new CollectorError('列表请求超时，请稍后继续。');
  if (result?.status === 429) throw new CollectorError('接口限流，请稍后继续。');
  if ([401, 403].includes(result?.status)) throw new CollectorError('请确认登录状态和数据访问权限后继续。');
  const code = source === 'qianchuan' ? result?.json?.status_code : result?.json?.st;
  if (!(result?.status >= 200 && result.status < 300) || String(code) !== '0') {
    throw new CollectorError('列表请求失败，请在浏览器确认登录和验证提示后继续。');
  }
  const data = result.json.data;
  if (source === 'qianchuan' && [data?.advertiser_id, data?.aavid]
    .some((id) => id != null && String(id) !== identity.accountId)) throw new CollectorError('素材所属账户已变化。');
  if (source === 'compass' && [data?.shop_id, data?.account_id]
    .some((id) => id != null && String(id) !== identity.shopId)) throw new CollectorError('自营视频所属店铺已变化。');
  return data;
}

function checkPage(state, rows, total, limit, ids) {
  if (state.total !== undefined && state.total !== total) throw new CollectorError('分页期间总量发生变化，请重新采集。');
  if (total === null || !Array.isArray(rows) || rows.length !== Math.min(limit, total - state.scanned)) {
    throw new CollectorError('接口未返回完整分页，请重新采集。');
  }
  if (rows.length && ids.every(Boolean)) {
    const key = JSON.stringify([...ids].sort());
    if (state.pages.has(key)) throw new CollectorError('接口返回重复页，请重新采集。');
    state.pages.add(key);
  }
  state.total = total;
  state.scanned += rows.length;
}

function checkOffset(data, offset) {
  const stats = data?.StatsData;
  for (const meta of [stats, stats?.PageParams, stats?.pagination, data?.PageParams, data?.pagination]) {
    if (!meta) continue;
    const start = meta.Offset ?? meta.offset;
    const limit = meta.Limit ?? meta.limit ?? meta.PageSize ?? meta.pageSize;
    const page = meta.Page ?? meta.page;
    if ((start != null && count(start) !== offset) || (limit != null && count(limit) !== materialLimit)
      || (page != null && count(page) !== offset / materialLimit + 1)) {
      throw new CollectorError('素材分页与请求不符，请重新采集。');
    }
  }
}

async function collectMaterials(options, mode, template) {
  const { identity, period, signal, onProgress } = options;
  const { url, headers, body } = template;
  const metrics = Array.isArray(body.Metrics) ? body.Metrics : [];
  const query = {
    ...body,
    StartTime: period.startDate + ' 00:00:00', EndTime: period.endDate + ' 23:59:59',
    Metrics: [...new Set([...metrics, spendMetric, mode.metric])],
    OrderBy: [{ Field: mode.metric, Type: 2 }],
  };
  const state = { scanned: 0, pages: new Set() };
  const main = new Map();
  const lowImpressions = new Map();
  const lowSpend = new Map();
  do {
    const offset = state.scanned;
    const PageParams = { ...body.PageParams, Offset: offset, Limit: materialLimit };
    const data = await queryPage(options, { method: 'POST', url, headers, body: JSON.stringify({ ...query, PageParams }) });
    checkOffset(data, offset);
    const stats = data?.StatsData;
    const total = count(stats?.TotalCount);
    const rows = total === 0 && stats?.Rows == null ? [] : stats?.Rows;
    const ids = Array.isArray(rows) ? rows.map((row) => String(row?.Dimensions?.material_id?.Value ?? '')) : [];
    checkPage(state, rows, total, materialLimit, ids);
    for (const [index, row] of rows.entries()) {
      const owner = row?.Dimensions?.advertiser_id?.Value;
      if (owner != null && String(owner) !== identity.accountId) throw new CollectorError('素材所属账户已变化。');
      const impressions = row?.Metrics?.[mode.metric]?.Value;
      const spend = row?.Metrics?.[spendMetric]?.Value;
      if (impressions == null || spend == null) throw new CollectorError('素材响应缺少消耗或展现指标。');
      if (!Number.isSafeInteger(impressions) || impressions < 0 || !Number.isFinite(spend) || spend < 0) continue;
      let bucket;
      if (spend >= 1000 && impressions >= 20000) bucket = undefined;
      else if (spend > 1000 && impressions < 20000) bucket = 'lowImpressions';
      else if (spend < 1000 && impressions > 20000) bucket = 'lowSpend';
      else continue;
      const materialId = ids[index];
      const key = materialId || (offset + index);
      if (main.has(key) || (bucket && (lowImpressions.has(key) || lowSpend.has(key)))) continue;
      const item = {
        promotionType: mode.label, materialId, title: row.Dimensions?.material_name_v2?.Value || materialId || '未命名素材',
        spendYuan: Math.round(spend * 100) / 100, impressions, ...(bucket && { bucket }),
      };
      if (!bucket) {
        lowImpressions.delete(key);
        lowSpend.delete(key);
        main.set(key, item);
      } else (bucket === 'lowImpressions' ? lowImpressions : lowSpend).set(key, item);
    }
    onProgress?.(mode.label + ' 已扫描 ' + state.scanned + '/' + total);
    // Late low-impression rows may still qualify by spend.
    if (state.scanned < total) await delay(300, undefined, { signal });
  } while (state.scanned < state.total);
  return { scanned: state.scanned, rows: [...main.values(), ...lowImpressions.values(), ...lowSpend.values()] };
}

async function collectVideos(options, template, shopKey) {
  const { period, onProgress, signal } = options;
  const { headers, pageSize } = template;
  const target = new URL(template.url);
  const params = target.searchParams;
  const scope = [shopKey, params.get('account_type') || 'default', params.get('author_id') || 'default'].join(':');
  params.set('begin_date', period.startDate.replaceAll('-', '/') + ' 00:00:00');
  params.set('end_date', period.endDate.replaceAll('-', '/') + ' 00:00:00');
  if (period.startDate !== template.startDate || period.endDate !== template.endDate) params.set('date_type', '4');
  params.set('sort_field', 'watch_cnt');
  params.set('is_asc', 'false');
  const state = { scanned: 0, pages: new Set() };
  const matches = new Map();
  let descending = true;
  let previous = Infinity;
  for (let pageNo = 1; ; pageNo++) {
    if (pageNo > 500) throw new CollectorError('已达到 500 页上限，请缩小日期范围。');
    params.set('page_no', String(pageNo));
    const data = await queryPage(options, { method: 'GET', url: target.href, headers });
    const table = data?.module_data?.core_data_0?.compass_general_table_value;
    const page = table?.page_result;
    if (count(page?.page_no) !== pageNo || count(page?.page_size) !== pageSize) {
      throw new CollectorError('视频列表的页码或每页条数与请求不符。');
    }
    const rows = table.data;
    const videos = Array.isArray(rows) ? rows.map((row) => row?.cell_info?.video?.video) : [];
    const ids = videos.map((video) => String(video?.video_id ?? ''));
    checkPage(state, rows, count(page.total), pageSize, ids);
    for (const [index, row] of rows.entries()) {
      const value = row?.cell_info?.watch_cnt?.index_values?.value?.value;
      if (value == null) throw new CollectorError('自营视频响应缺少观看次数指标。');
      const watchCount = count(value);
      if (watchCount === null || watchCount > previous) descending = false;
      if (watchCount === null) continue;
      previous = watchCount;
      if (watchCount <= 20000) continue;
      const key = ids[index] || (state.scanned - rows.length + index);
      const title = videos[index]?.video_title;
      if (!matches.has(key)) matches.set(key, {
        title: typeof title === 'string' && title.trim() ? title.trim() : '未命名视频', watchCount,
      });
    }
    onProgress?.('自营视频 已扫描 ' + state.scanned + '/' + state.total);
    if (state.scanned === state.total || (descending && previous <= 20000)) break;
    await delay(300, undefined, { signal });
  }
  const rows = [...matches.values()].sort((a, b) => b.watchCount - a.watchCount || a.title.localeCompare(b.title, 'zh-CN'));
  return { scope, scanned: state.scanned, rows };
}

export async function collectReport(options) {
  const { source, period, identity, templates, signal } = options;
  signal?.throwIfAborted();
  if (!dateOnly(period?.startDate) || !dateOnly(period.endDate) || period.startDate > period.endDate) {
    throw new CollectorError('统计期间无效，请检查起止日期。');
  }
  if (!identity?.shopId || !identity.shopName?.trim() || (source === 'qianchuan' && !identity.accountId)
    || (source === 'compass' && identity.accountId && identity.accountId !== identity.shopId)) {
    throw new CollectorError('无法确认采集账户和店铺。');
  }
  const shop = { key: fingerprint('shop:' + identity.shopId), name: identity.shopName.trim() };
  const accountId = source === 'qianchuan' ? identity.accountId : identity.shopId;
  const checked = templates.map((item) => readTemplate(source, { ...item, accountId }));
  let report;
  if (source === 'qianchuan' && checked.length === 2 && modes.every((mode) => checked.some((item) => item?.mode === mode.code))) {
    report = { scope: accountId, scanned: 0, rows: [] };
    for (const mode of modes) {
      const result = await collectMaterials(options, mode, checked.find((item) => item.mode === mode.code));
      report.scanned += result.scanned;
      report.rows = report.rows.concat(result.rows);
    }
  } else if (source === 'compass' && checked.length === 1 && checked[0]) {
    report = await collectVideos(options, checked[0], shop.key);
  } else throw new CollectorError('未取得当前账户完整的列表请求模板，请重新采集。');
  signal?.throwIfAborted();
  return {
    schemaVersion: 1, source, complete: true, shop, scope: fingerprint(report.scope),
    startDate: period.startDate, endDate: period.endDate, collectedAt: new Date().toISOString(),
    scanned: report.scanned, rows: report.rows,
  };
}
