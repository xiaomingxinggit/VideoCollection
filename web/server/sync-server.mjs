import { createCollector } from './collector/tasks.mjs';
import { BrowserSettings } from './collector/settings.mjs';
import { connect } from './collector/connection.mjs';
import { collectTarget } from './collector/platforms.mjs';
import { CollectorError } from './collector/errors.mjs';
import { createServer } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const maxBodyBytes = 8192;
const sourceLabels = { qianchuan: '千川', compass: '抖店' };
const sourceNames = Object.keys(sourceLabels);
const qianchuanSheets = [
  ['千川素材', undefined],
  ['千川低展现', 'lowImpressions'],
  ['千川低消耗', 'lowSpend'],
];
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail = (message, status) => new CollectorError(message, status);
const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value;
const validKey = (value) => typeof value === 'string' && /^v1:[a-z0-9]{1,64}$/.test(value);
const validText = (value, max = 10000) => typeof value === 'string' && value.length <= max;
const validCount = (value) => Number.isSafeInteger(value) && value >= 0;

export function normalizePayload(value) {
  if (value?.schemaVersion !== 1 || !Array.isArray(value.snapshots)
    || value.snapshots.length < 1 || value.snapshots.length > 2) {
    throw fail('采集数据格式无效，请重新采集。');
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
    throw fail('采集请求需要 JSON 数据。', 415);
  }
  let bytes = 0;
  const chunks = [];
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > maxBodyBytes) throw fail('请求内容过大。', 413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw fail('请求内容不是有效的 JSON。'); }
}

export async function openArchive(dataDir) {
  await mkdir(dataDir, { recursive: true });
  const records = new Map();
  for (const name of await readdir(dataDir)) {
    if (!/^[a-f0-9]{64}\.json$/.test(name)) continue;
    const record = JSON.parse(await readFile(join(dataDir, name), 'utf8'));
    if (record.file?.id !== name.slice(0, -5)) throw new Error('同步存储损坏，请检查本地数据目录。');
    record.snapshots = normalizePayload({ schemaVersion: 1, snapshots: record.snapshots });
    records.set(record.file.id, record);
  }
  let writes = Promise.resolve();
  async function store(snapshots, signal, accountName) {
    signal?.throwIfAborted();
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
    if (source && validText(accountName, 256) && accountName) file.accountName = accountName;
    const record = { file, snapshots };
    const target = join(dataDir, `${id}.json`);
    const temporary = join(dataDir, `${id}.tmp`);
    try {
      await writeFile(temporary, JSON.stringify(record), { mode: 0o600, signal });
      signal?.throwIfAborted();
      await rename(temporary, target);
    } catch (error) {
      await unlink(temporary).catch(() => {});
      throw error;
    }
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
  function enqueue(action) {
    const pending = writes.then(action);
    writes = pending.catch(() => {});
    return pending;
  }
  return {
    records,
    save: (payload, signal, accountName) => enqueue(() => store(normalizePayload(payload), signal, accountName)),
    clear: () => enqueue(clearRecords),
  };
}

export async function createSyncServer({
  dataDir = process.env.VIDEO_COLLECTION_DATA_DIR ? resolve(process.env.VIDEO_COLLECTION_DATA_DIR) : join(webRoot, '.sync-data'),
  distDir = join(webRoot, 'dist'),
  collectorOptions = {},
  archive,
} = {}) {
  await mkdir(dataDir, { recursive: true });
  // The home page can render while the first file-list request restores history.
  // Share one restore across readers and writers, and allow retry after a repair.
  function getArchive() {
    archive ??= openArchive(dataDir).catch(() => {
      archive = undefined;
      throw fail('读取本地归档失败，请检查数据目录和归档文件后重试。', 500);
    });
    return archive;
  }
  const collector = await createCollector({
    dataDir, settings: new BrowserSettings(join(dataDir, 'settings')), connect, collectTarget,
    ...collectorOptions, save: async (...args) => (await getArchive()).save(...args),
  });
  const token = randomBytes(32).toString('hex');
  const json = (response, status, value) => {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(value));
  };
  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      const port = server.address()?.port;
      if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(request.headers.host)) throw fail('不允许的访问地址。', 403);
      const origin = request.headers.origin;
      const localOrigins = [port, 5173, 5174, 4173].flatMap((value) => [`http://127.0.0.1:${value}`, `http://localhost:${value}`]);
      if (origin && !localOrigins.includes(origin)) throw fail('不允许的请求来源。', 403);
      const url = new URL(request.url, `http://127.0.0.1:${port}`);
      const path = url.pathname;
      if (request.method === 'GET' && path === '/api/sync/connection') return json(response, 200, { token });
      if (request.method === 'GET' && path === '/api/collection') return json(response, 200, await collector.view());
      const batch = /^\/api\/collection\/(all|qianchuan|compass)\/([a-f0-9-]+)\/download$/.exec(path);
      if (request.method === 'GET' && batch) {
        const job = (await collector.view()).jobs[batch[1]];
        if (!job || job.id !== batch[2] || !job.completed.length) throw fail('任务已变化，请刷新后再下载。', 404);
        const { records } = await getArchive();
        const items = job.completed.map(item => {
          const record = records.get(item.fileId);
          if (record?.file.revision !== item.revision) throw fail('文件已更新，请从文件列表下载。', 409);
          return record;
        });
        const entries = {};
        for (const [index, record] of items.entries()) {
          entries[(index + 1) + '-' + record.file.name] = await workbookBytes(record);
        }
        const { zipSync } = await import('fflate');
        response.writeHead(200, {
          'Content-Type': 'application/zip',
          'Content-Disposition': 'attachment; filename="' + job.source + '-' + job.period.startDate + '_' + job.period.endDate + '.zip"',
        });
        return response.end(zipSync(entries, { level: 0 }));
      }
      const command = /^\/api\/collection\/(settings|test|start|pause|resume|reset)$/.exec(path);
      if ((request.method === 'POST' && command) || (request.method === 'DELETE' && path === '/api/sync/files')) {
        const supplied = request.headers['x-video-collection-token'];
        if (typeof supplied !== 'string' || !/^[a-f0-9]{64}$/.test(supplied)
          || !timingSafeEqual(Buffer.from(supplied), Buffer.from(token))) throw fail('同步连接已失效，请重试。', 401);
        if (request.method === 'DELETE') {
          const { clear } = await getArchive();
          return json(response, 200, { cleared: await collector.clear(clear) });
        }
        if (Number(request.headers['content-length']) > maxBodyBytes) throw fail('请求内容过大。', 413);
        const body = await readJson(request);
        if (['start', 'resume', 'reset'].includes(command[1])) await getArchive();
        return json(response, 200, await collector.command(command[1], body));
      }
      if (request.method === 'GET' && path === '/api/sync/files') {
        const { records } = await getArchive();
        return json(response, 200, { files: [...records.values()].map(({ file }) => file)
          .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt) || a.id.localeCompare(b.id)) });
      }
      const detail = /^\/api\/sync\/files\/([a-f0-9]{64})(\/download)?$/.exec(path);
      if (request.method === 'GET' && detail) {
        const { records } = await getArchive();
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
      const known = error instanceof CollectorError;
      json(response, known ? error.status : 500, { error: known ? error.message : '本地服务处理失败，请重试。' });
    }
  });
  server.closeCollector = collector.close;
  server.once('close', () => { void collector.close(); });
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
  const close = async () => { await server.closeCollector(); server.close(); };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  server.listen(4177, '127.0.0.1', () => console.log('同步服务 http://127.0.0.1:4177'));
}
