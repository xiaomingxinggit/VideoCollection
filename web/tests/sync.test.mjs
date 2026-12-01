import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { compute, detectMarker, parseUpload } from '../src/domain.ts';
import { calculationSources, combineImports, syncImport, syncedWorkbook } from '../src/sync.ts';

function record(id = 'pair1', scope = 'v1:account1', cost = 1500, day = '2026-12-01T08:00:00Z') {
  const file = { id, name: '测试店铺-抖店+千川-2026-12-01_16-00-00.xlsx', shopName: '测试店铺', startDate: '2026-11-01', endDate: '2026-11-30', receivedAt: day, rowCount: 2, revision: `${cost}` };
  const snapshots = [
    { source: 'qianchuan', scope, startDate: file.startDate, endDate: file.endDate, collectedAt: day, rows: [{ title: '视频 ww', promotionType: '推商品', materialId: '001', spendYuan: cost, impressions: 25000 }] },
    { source: 'compass', scope: 'v1:shop1', startDate: file.startDate, endDate: file.endDate, collectedAt: day, rows: [{ title: '视频 ww', watchCount: 40000 }] },
  ];
  return syncImport(file, snapshots, detectMarker);
}

test('re-import replaces a synced record and repeated shared sources never double count', () => {
  const first = record();
  const updated = record('pair1', 'v1:account1', 1800, '2026-12-01T09:00:00Z');
  const next = combineImports([first], [updated]);
  assert.equal(next.length, 1);
  assert.equal(combineImports([], [first, updated]).length, 1);
  assert.equal(compute(calculationSources(next), { douyinDuplicate: 'max' }).videos[0].spend, 1800);
  const overlap = record('pair2', 'v1:account1');
  const sources = calculationSources([updated, overlap]);
  assert.equal(sources.length, 2);
  assert.equal(compute(sources, { douyinDuplicate: 'max' }).videos[0].spend, 1800);
});

test('distinct ad accounts add costs while their shared shop exposure stays max', () => {
  const sources = calculationSources(combineImports([record()], [record('pair2', 'v1:account2', 2500)]));
  assert.equal(sources.length, 3);
  const result = compute(sources, { douyinDuplicate: 'max' });
  assert.equal(result.videos.length, 1);
  assert.equal(result.videos[0].spend, 4000);
  assert.equal(result.videos[0].impressions, 50000);
  assert.equal(result.rawRowCount, 3);
});

test('different periods are blocked even across shops and after confirmation', () => {
  const other = record('pair2');
  other.sources.forEach(source => { source.period = '2026-10-01_2026-10-31'; });
  assert.throws(() => combineImports([record()], [other]), /统计期间不同/);
  assert.throws(() => combineImports([record()], [other], true), /统计期间不同/);
});

test('unknown local file periods require explicit confirmation when mixed with sync', () => {
  const local = record('local');
  local.id = 'local-content-hash';
  local.sources.forEach(source => { source.period = undefined; source.id = `local:${source.platform}`; });
  assert.throws(() => combineImports([local], [record()]), /请确认本地文件/);
  const next = combineImports([local], [record()], true);
  assert.ok(next.flatMap(file => file.sources).every(source => source.period === '2026-11-01_2026-11-30'));
  assert.equal(local.sources[0].period, undefined);
});

test('empty complete snapshots contribute zero without breaking the calculation', () => {
  const empty = record();
  empty.sources.forEach(source => { source.rows = []; });
  assert.equal(compute(calculationSources([empty]), { douyinDuplicate: 'max' }).rawRowCount, 0);
});

test('downloaded sync workbooks retain their source identities when uploaded again', () => {
  const id = 'a'.repeat(64);
  const original = record(id);
  const file = { id, name: original.name, shopName: original.shopName, revision: original.revision, startDate: '2026-11-01', endDate: '2026-11-30', receivedAt: '2026-12-01T08:00:00Z' };
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['推广类型', '素材 ID', '素材名称', '消耗（元）', '展现（次）'], ['推商品', '001', '视频 ww', 1500, 25000]]), '千川素材');
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['标题', '观看次数'], ['视频 ww', 40000]]), '自营视频');
  book.Custprops = { VideoCollectionSync: JSON.stringify({ schemaVersion: 1, file, sources: [
    { source: 'qianchuan', scope: 'v1:account1', startDate: file.startDate, endDate: file.endDate, collectedAt: file.receivedAt },
    { source: 'compass', scope: 'v1:shop1', startDate: file.startDate, endDate: file.endDate, collectedAt: file.receivedAt },
  ] }) };
  const buffer = XLSX.write(book, { type: 'array', bookType: 'xlsx' });
  const imported = syncedWorkbook(buffer, parseUpload(buffer, file.name));
  assert.equal(imported.id, original.id);
  assert.deepEqual(imported.sources.map(source => source.id), original.sources.map(source => source.id));
  const result = compute(calculationSources(combineImports([original], [imported])), { douyinDuplicate: 'max' });
  assert.equal(result.videos[0].spend, 1500);
  assert.equal(result.videos[0].impressions, 40000);
});
