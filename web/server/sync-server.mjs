import { createServer } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const maxBodyBytes = 30 * 1024 * 1024;
const sourceLabels = { qianchuan: '千川', compass: '抖店' };
const sourceNames = Object.keys(sourceLabels);
const qianchuanSheets = [
  ['千川素材', undefined],
  ['千川低展现', 'lowImpressions'],
  ['千川低消耗', 'lowSpend'],
];
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value;
const validKey = (value) => typeof value === 'string' && /^v1:[a-z0-9]{1,64}$/.test(value);
const validText = (value, max = 10000) => typeof value === 'string' && value.length <= max;
const validCount = (value) => Number.isSafeInteger(value) && value >= 0;

export function normalizePayload(value) {
  if (value?.schemaVersion !== 1 || !Array.isArray(value.snapshots)
    || value.snapshots.length < 1 || value.snapshots.length > 2) {
    throw fail('同步数据格式无效，请更新油猴脚本后重试。');
  }
  const sources = value.snapshots.length === 1 ? [value.snapshots[0]?.source] : sourceNames;
  const snapshots = sources.map((source) => {
    const matching = value.snapshots.filter((item) => item?.source === source);
    const item = matching[0];
    if (!sourceNames.includes(source) || matching.length !== 1 || item.schemaVersion !== 1 || item.complete !== true
      || !validKey(item.scope) || !validDate(item.startDate) || !validDate(item.endDate)
      || item.startDate > item.endDate || typeof item.collectedAt !== 'string'
      || !Number.isFinite(Date.parse(item.collectedAt)) || !validCount(item.scanned)
      || !Array.isArray(item.rows) || item.rows.length > 100000) {
      throw fail('采集数据不完整或统计期间无效，请重新采集。');
    }
    let shop = null;
    if (item.shop != null) {
      if (!validKey(item.shop.key) || !validText(item.shop.name, 256)) throw fail('店铺信息无效，请重新采集。');
      shop = { key: item.shop.key, name: item.shop.name.trim() };
    }
    const rows = item.rows.map((row) => {
      if (!row || !validText(row.title) || !row.title.trim()) throw fail('视频标题无效，请重新采集。');
      if (source === 'qianchuan') {
        if (!validText(row.promotionType, 128) || !validText(row.materialId, 256)
          || !Number.isFinite(row.spendYuan) || row.spendYuan < 0 || !validCount(row.impressions)) {
          throw fail('千川消耗或展现数据无效，请重新采集。');
        }
        if (!qianchuanSheets.some(([, bucket]) => bucket === row.bucket)) {
          throw fail('千川素材分组无效，请重新采集。');
        }
        return {
          promotionType: row.promotionType, materialId: row.materialId,
          title: row.title, spendYuan: row.spendYuan, impressions: row.impressions,
          ...(row.bucket ? { bucket: row.bucket } : {}),
        };
      }
      if (!validCount(row.watchCount)) throw fail('抖店观看次数无效，请重新采集。');
      return { title: row.title, watchCount: row.watchCount };
    });
    return {
      schemaVersion: 1, source, complete: true, scope: item.scope, shop,
      startDate: item.startDate, endDate: item.endDate,
      collectedAt: new Date(item.collectedAt).toISOString(), scanned: item.scanned, rows,
    };
  });
  if (snapshots.length === 1) return snapshots;
  const [qianchuan, compass] = snapshots;
  if (qianchuan.startDate !== compass.startDate || qianchuan.endDate !== compass.endDate) {
    throw fail('两个平台的统计期间不同，请使用相同日期重新采集。');
  }
  if (qianchuan.shop && compass.shop && qianchuan.shop.key !== compass.shop.key) {
    throw fail('两个平台的店铺不同，请切换到同一店铺后重新采集。');
  }
  if (Math.abs(Date.parse(qianchuan.collectedAt) - Date.parse(compass.collectedAt)) > 86400000) {
    throw fail('两个平台的采集时间相隔超过 24 小时，请重新采集。');
  }
  return snapshots;
}

function fileName(shopName, receivedAt, source) {
  const safeName = Array.from(shopName.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '_'))
    .slice(0, 80).join('').replace(/[. ]+$/g, '') || '店铺未识别';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', hourCycle: 'h23', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(receivedAt));
  const date = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const label = sourceLabels[source] ?? '抖店+千川';
  return `${safeName}-${label}-${date.year}-${date.month}-${date.day}_${date.hour}-${date.minute}-${date.second}.xlsx`;
}

async function workbookBytes({ file, snapshots }) {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  workbook.Custprops = {
    VideoCollectionSync: JSON.stringify({
      schemaVersion: 1,
      file,
      sources: snapshots.map(({ source, scope, startDate, endDate, collectedAt }) => ({ source, scope, startDate, endDate, collectedAt })),
    }).replace(/[\u007f-\uffff]/g, (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`),
  };
  const appendSheet = (name, cells, widths) => {
    const sheet = XLSX.utils.aoa_to_sheet(cells);
    sheet['!cols'] = widths.map((wch) => ({ wch }));
    sheet['!autofilter'] = { ref: sheet['!ref'] };
    XLSX.utils.book_append_sheet(workbook, sheet, name);
  };
  for (const snapshot of snapshots) {
    if (snapshot.source === 'qianchuan') {
      for (const [name, bucket] of qianchuanSheets) {
        const rows = snapshot.rows.filter((row) => row.bucket === bucket);
        appendSheet(name, [
          ['推广类型', '素材 ID', '素材名称', '消耗（元）', '展现（次）'],
          ...rows.map((row) => [row.promotionType, row.materialId, row.title, row.spendYuan, row.impressions]),
        ], [12, 22, 48, 16, 16]);
      }
    } else {
      appendSheet('自营视频', [['标题', '观看次数'], ...snapshot.rows.map((row) => [row.title, row.watchCount])], [58, 18]);
    }
  }
  return XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer', compression: true });
}

async function readJson(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] || '')) {
    throw fail('同步请求需要 JSON 数据。', 415);
  }
  let bytes = 0;
  const chunks = [];
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > maxBodyBytes) throw fail('同步数据超过 30 MB，请缩小采集期间。', 413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw fail('同步数据不是有效的 JSON。'); }
}

export async function createSyncServer({
  dataDir = process.env.VIDEO_COLLECTION_DATA_DIR ? resolve(process.env.VIDEO_COLLECTION_DATA_DIR) : join(webRoot, '.sync-data'),
  distDir = join(webRoot, 'dist'),
} = {}) {
  await mkdir(dataDir, { recursive: true });
  const records = new Map();
  for (const name of await readdir(dataDir)) {
    if (!/^[a-f0-9]{64}\.json$/.test(name)) continue;
    const record = JSON.parse(await readFile(join(dataDir, name), 'utf8'));
    if (record.file?.id !== name.slice(0, -5)) throw new Error('同步存储损坏，请检查本地数据目录。');
    record.snapshots = normalizePayload({ schemaVersion: 1, snapshots: record.snapshots });
    records.set(record.file.id, record);
  }
  const token = randomBytes(32).toString('hex');
  let writes = Promise.resolve();
  const json = (response, status, value) => {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(value));
  };
  async function store(snapshots) {
    const id = hash(snapshots.map(({ source, scope, startDate, endDate }) => ({ source, scope, startDate, endDate })));
    const revision = hash(snapshots);
    const previous = records.get(id);
    if (previous?.file.revision === revision) return previous;
    if (previous && snapshots.some((item, index) => Date.parse(item.collectedAt) < Date.parse(previous.snapshots[index].collectedAt))) {
      throw fail('已有更新的采集结果，请重新采集后同步。', 409);
    }
    const [first, second] = snapshots;
    const source = second ? undefined : first.source;
    let shopName = first.shop?.name;
    if (second) {
      shopName = first.shop?.key && first.shop.key === second.shop?.key
        ? first.shop.name || second.shop.name : '';
    }
    shopName ||= '店铺未识别';
    const receivedAt = new Date().toISOString();
    const file = {
      id, name: fileName(shopName, receivedAt, source), shopName, startDate: first.startDate,
      endDate: first.endDate, receivedAt, rowCount: snapshots.reduce((sum, item) => sum + item.rows.length, 0), revision,
    };
    if (source) file.source = source;
    const record = { file, snapshots };
    const target = join(dataDir, `${id}.json`);
    const temporary = join(dataDir, `${id}.tmp`);
    await writeFile(temporary, JSON.stringify(record), { mode: 0o600 });
    await rename(temporary, target);
    records.set(id, record);
    return record;
  }
  async function clearRecords() {
    let cleared = 0;
    for (const id of records.keys()) {
      try { await unlink(join(dataDir, `${id}.json`)); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      records.delete(id);
      cleared += 1;
    }
    return cleared;
  }
  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      const port = server.address()?.port;
      if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(request.headers.host)) throw fail('不允许的访问地址。', 403);
      const origin = request.headers.origin;
      const trustedOrigins = ['https://qianchuan.jinritemai.com', 'https://compass.jinritemai.com'];
      const localOrigins = [port, 5173, 5174, 4173].flatMap((value) => [`http://127.0.0.1:${value}`, `http://localhost:${value}`]);
      if (origin && ![...trustedOrigins, ...localOrigins].includes(origin)) throw fail('不允许的请求来源。', 403);
      const url = new URL(request.url, `http://127.0.0.1:${port}`);
      const path = url.pathname;
      if (request.method === 'GET' && path === '/api/sync/connection') return json(response, 200, { token });
      if (['POST', 'DELETE'].includes(request.method) && path === '/api/sync/files') {
        const supplied = request.headers['x-video-collection-token'];
        if (typeof supplied !== 'string' || !/^[a-f0-9]{64}$/.test(supplied)
          || !timingSafeEqual(Buffer.from(supplied), Buffer.from(token))) throw fail('同步连接已失效，请重试。', 401);
        if (request.method === 'DELETE') {
          if (origin && !localOrigins.includes(origin)) throw fail('不允许的请求来源。', 403);
          const pending = writes.then(clearRecords);
          writes = pending.catch(() => {});
          return json(response, 200, { cleared: await pending });
        }
        if (Number(request.headers['content-length']) > maxBodyBytes) throw fail('同步数据超过 30 MB，请缩小采集期间。', 413);
        const snapshots = normalizePayload(await readJson(request));
        const pending = writes.then(() => store(snapshots));
        writes = pending.catch(() => {});
        const record = await pending;
        return json(response, 200, { file: record.file });
      }
      if (request.method === 'GET' && path === '/api/sync/files') {
        return json(response, 200, { files: [...records.values()].map(({ file }) => file)
          .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt) || a.id.localeCompare(b.id)) });
      }
      const detail = /^\/api\/sync\/files\/([a-f0-9]{64})(\/download)?$/.exec(path);
      if (request.method === 'GET' && detail) {
        const record = records.get(detail[1]);
        if (!record) throw fail('同步文件不存在，请刷新列表。', 404);
        if (!detail[2]) return json(response, 200, record);
        const bytes = await workbookBytes(record);
        response.writeHead(200, {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="video-collection.xlsx"; filename*=UTF-8''${encodeURIComponent(record.file.name)}`,
        });
        return response.end(bytes);
      }
      if (path.startsWith('/api/')) throw fail('接口不存在。', 404);
      if (request.method !== 'GET' && request.method !== 'HEAD') throw fail('不支持此请求。', 405);
      const relative = decodeURIComponent(path).replace(/^\/+/, '') || 'index.html';
      const filePath = resolve(distDir, relative);
      if (!filePath.startsWith(`${resolve(distDir)}${sep}`)) throw fail('访问路径无效。', 400);
      let bytes;
      try {
        if (!(await stat(filePath)).isFile()) throw new Error();
        bytes = await readFile(filePath);
      } catch { throw fail('页面尚未构建，请先运行 npm run build。', 404); }
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
      response.writeHead(200, { 'Content-Type': types[extname(filePath)] || 'application/octet-stream' });
      return response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch (error) {
      json(response, error.status || 500, { error: error.status ? error.message : '本地同步服务处理失败，请重试。' });
    }
  });
  server.requestTimeout = 30000;
  server.headersTimeout = 10000;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const server = await createSyncServer();
  server.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? '同步服务端口 4177 已被占用。' : '同步服务启动失败。');
    process.exitCode = 1;
  });
  server.listen(4177, '127.0.0.1', () => console.log('同步服务 http://127.0.0.1:4177'));
}
