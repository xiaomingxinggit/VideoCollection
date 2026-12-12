import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import { compute, DEFAULT_EDITOR_MAPPINGS, detectMarker, getEditorMapping, IMPRESSION_BANDS, SPEND_BANDS } from '../src/domain.ts';
import { parseUpload, parseWorkbook } from '../src/workbook.ts';

function workbook(sheets) {
  const book = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), name);
  return XLSX.write(book, { type: 'array', bookType: 'xlsx' });
}

const qcHeaders = ['推广类型', '素材 ID', '素材名称', '消耗（元）', '展现（次）'];
const dyHeaders = ['标题', '观看次数'];
const row = (title, spend, impressions) => ({ title, marker: detectMarker(title), spend, impressions, sourceRow: 2 });
const file = (id, platform, rows) => ({ id, name: `${id}.xlsx`, platform, rows, sheetName: '明细', ignoredSheets: [] });

test('recognizes existing markers and groups equivalent spellings under canonical labels', () => {
  const cases = [
    ['ww', 'ww'], ['++', '++ / ＋＋'], ['＋＋', '++ / ＋＋'], ['^w^', '^w^'],
    ["⸝⸝'ᜊ'⸝⸝", "⸝⸝'ᜊ'⸝⸝"], ['<3', '<3 / < 3'], ['< 3', '<3 / < 3'],
    ['＜3', '<3 / < 3'], ['＜ 3', '<3 / < 3'], ['<3 ＜ 3', '<3 / < 3'],
    ['^^', '^^'], ['⁃ ⩊ ⁃', '⁃ ⩊ ⁃'], ['⁃⩊⁃', '⁃ ⩊ ⁃'], ['๑>ᴗO๑', '๑>ᴗO๑'],
    ['0v0', '0v0'], ['kk', '0v0'], ['0v0 kk', '0v0'], [':)', ':)'],
  ];
  for (const [spelling, marker] of cases) {
    assert.equal(detectMarker(`示例视频 ${spelling} #话题`), marker, spelling);
  }
});

test('uses confirmed full names only as a fallback for titles without recognized markers', () => {
  const cases = [
    ['龚彦如', 'ww'], ['龚彦茹', 'ww'], ['龚彦如 龚彦茹', 'ww'], ['胡佳', '++ / ＋＋'],
    ['吴宛亭', '^w^'], ['曹思旋', "⸝⸝'ᜊ'⸝⸝"], ['黄欣宇', '^^'], ['孔燕娟', '0v0'],
    ['kk 胡佳', '0v0'], ['＜3 吴宛亭', '<3 / < 3'],
    ['ww ++ 胡佳', '未分类'], ['0v0 :)', '未分类'], ['吴宛亭 胡佳', '未分类'],
    ['没有记号', '未分类'], ['tt', '未分类'], ['王玲', '未分类'],
  ];
  for (const [title, marker] of cases) {
    assert.equal(detectMarker(`示例 ${title}.mp4`), marker, title);
  }
});

test('uses configured aliases literally and keeps owner conflicts unclassified', () => {
  const mappings = [
    { id: 'editor-1', name: '甲剪辑', markers: ['v.1', '< 3'], titleNames: ['张三', '小张'] },
    { id: 'editor-2', name: '乙剪辑', markers: ['[乙]'], titleNames: ['李四'] },
  ];
  const cases = [
    ['v.1 <  3', 'editor-1'], ['<3', 'editor-1'], ['＜3', '未分类'], ['vX1', '未分类'],
    ['张三 小张', 'editor-1'], ['李四', 'editor-2'], ['v.1 李四', 'editor-1'],
    ['小张 李四', '未分类'], ['v.1 [乙] 李四', '未分类'], ['⁃⩊⁃', '⁃ ⩊ ⁃'],
  ];
  for (const [title, marker] of cases) {
    assert.equal(detectMarker(`示例 ${title}`, mappings), marker, title);
  }
});

test('re-evaluates imported titles using active mappings and stable editor IDs', () => {
  const parsed = parseWorkbook(workbook({
    千川素材: [
      qcHeaders,
      ['推商品', '001', '示例 kk', 1500, 25000],
      ['推商品', '002', '示例 0v0', 1600, 26000],
      ['推直播间', '003', '示例 张三', 1800, 30000],
      ['推直播间', '004', '排除 ๑>ᴗO๑ kk', 2000, 31000],
    ],
  }));
  const files = [{ ...parsed, id: 'qc', name: '千川.xlsx' }];
  const original = structuredClone(files);
  assert.deepEqual(compute(files).groups.map(({ marker }) => marker), ['0v0', '未分类']);

  const editorMappings = DEFAULT_EDITOR_MAPPINGS.map(mapping => mapping.id === '0v0'
    ? { ...mapping, name: '新显示名称', markers: ['0v0'] }
    : mapping);
  editorMappings.push({ id: 'editor-1', name: '新增拍剪', markers: ['kk'], titleNames: ['张三'] });
  const result = compute(files, { editorMappings });
  assert.deepEqual(result.groups.map(({ marker, videoCount, spend }) => [marker, videoCount, spend]), [
    ['0v0', 1, 1600], ['editor-1', 2, 3300],
  ]);
  assert.equal(getEditorMapping('0v0', editorMappings)?.name, '新显示名称');
  assert.equal(getEditorMapping('0v0')?.name, '小孔');
  assert.equal(result.excludedRowCount, 1);
  assert.deepEqual(files, original);
});

test('groups marker variants and full names by editor while merging only identical titles', () => {
  const result = compute([
    file('qc-a', 'qianchuan', [row('鞋款 kk', 1000, 20000), row('鞋款 0v0', 2000, 30000), row('鞋款 <3', 5000, 20000)]),
    file('qc-b', 'qianchuan', [row('鞋款 kk', 3000, 10000), row('鞋款 孔燕娟', 1500, 20000), row('鞋款 ＜3', 3000, 20000)]),
  ]);
  assert.deepEqual(result.videos.map(({ title, spend }) => [title, spend]), [
    ['鞋款 kk', 4000], ['鞋款 0v0', 2000], ['鞋款 <3', 5000], ['鞋款 孔燕娟', 1500], ['鞋款 ＜3', 3000],
  ]);
  assert.deepEqual(result.groups.map(({ marker, videoCount, spend }) => [marker, videoCount, spend]), [
    ['<3 / < 3', 2, 8000], ['0v0', 3, 7500],
  ]);
});

test('excludes blocked titles from both platforms while counting new markers and preserving source data', () => {
  const excludedTitles = ['排除 ๑>ᴗO๑', '排除 ⁃ ⩊ ⁃', '排除 ⁃⩊⁃', '排除 ⁃  ⩊   ⁃ 胡佳', '混合 ww ๑>ᴗO๑', '混合 :) ⁃ ⩊ ⁃'];
  const files = [
    file('qc', 'qianchuan', [...excludedTitles.map(title => row(title, 50000, 3000000)), row('正常 0v0', 1000, 20000), row('正常 ww', 2000, 35000)]),
    file('dy', 'douyin', [...excludedTitles.map(title => row(title, 0, 4000000)), row('正常 0v0', 0, 40000), row('正常 :)', 0, 100000), row('未识别标题', 0, 20000)]),
  ];
  const original = structuredClone(files);
  const result = compute(files);
  assert.equal(result.rawRowCount, 17);
  assert.equal(result.excludedRowCount, 12);
  assert.deepEqual(result.videos.map(video => video.title), ['正常 0v0', '正常 ww', '正常 :)', '未识别标题']);
  assert.deepEqual(result.groups.map(group => group.marker), ['ww', '0v0', ':)', '未分类']);
  assert.equal(result.totals.videoCount, 4);
  assert.equal(result.totals.spend, 3000);
  assert.equal(result.totals.impressions, 195000);
  assert.deepEqual(result.totals.spendBands, [1, 1, 0, 0, 0, 0]);
  assert.deepEqual(result.totals.impressionBands, [1, 2, 1, 0, 0, 0]);
  assert.equal(result.totals.belowSpend, 2);
  assert.equal(result.matchedCount, 1);
  assert.equal(result.douyinOnlyCount, 2);
  assert.equal(result.qianchuanOnlyCount, 1);
  assert.equal(result.upgradedCount, 1);
  assert.deepEqual(files, original);
});

test('returns empty statistics when all imported titles are excluded', () => {
  const result = compute([
    file('qc', 'qianchuan', [row('排除 ๑>ᴗO๑', 1000, 20000)]),
    file('dy', 'douyin', [row('排除 ⁃ ⩊ ⁃', 0, 35000)]),
  ]);
  assert.deepEqual(result, { ...compute([]), rawRowCount: 2, excludedRowCount: 2 });
});

test('parses only the raw data sheet, preserving source rows and optional provenance', () => {
  const parsed = parseWorkbook(workbook({
    千川素材: [qcHeaders, ['推商品', '00012', '  示例 ww #话题  ', 1000.25, 20000], [], ['推直播间', '00012', '示例 ww #话题', '2,000.50', '35,000']],
    千川分组汇总: [['颜文字记号', '消耗（元）', '展现（次）'], ['ww', 3000.75, 55000]],
  }));
  assert.equal(parsed.platform, 'qianchuan');
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].title, '示例 ww #话题');
  assert.equal(parsed.rows[0].materialId, '00012');
  assert.equal(parsed.rows[1].sourceRow, 4);
  assert.equal(parsed.rows[1].spend, 2000.5);
  assert.equal(parsed.rows[1].impressions, 35000);
  assert.deepEqual(parsed.ignoredSheets, ['千川分组汇总']);
  const douyin = parseWorkbook(workbook({ 自营视频: [dyHeaders, ['示例 ww', 0]] }));
  assert.equal(douyin.platform, 'douyin');
  assert.equal(douyin.rows[0].spend, 0);
  assert.equal(douyin.rows[0].impressions, 0);
});

test('combines supplemental Qianchuan sheets into one input for both tiers', () => {
  const parsed = parseWorkbook(workbook({
    千川素材: [qcHeaders],
    千川低展现: [qcHeaders, ['推商品', '001', '低展现 ww', 1800, 15000], ['推商品', '002', '同标题 ww', 2400, 12000]],
    千川低消耗: [qcHeaders, ['推直播间', '003', '低消耗 ww', 500, 42000], ['推直播间', '002', '同标题 ww', 650, 25000]],
    千川分组汇总: [['颜文字记号', '消耗（元）', '展现（次）'], ['ww', 5350, 94000]],
  }));
  assert.equal(parsed.platform, 'qianchuan');
  assert.equal(parsed.sheetName, '千川素材');
  assert.deepEqual(parsed.ignoredSheets, ['千川分组汇总']);
  assert.deepEqual(parsed.rows.map(({ promotionType, materialId, title, spend, impressions }) => [promotionType, materialId, title, spend, impressions]), [
    ['推商品', '001', '低展现 ww', 1800, 15000],
    ['推商品', '002', '同标题 ww', 2400, 12000],
    ['推直播间', '003', '低消耗 ww', 500, 42000],
    ['推直播间', '002', '同标题 ww', 650, 25000],
  ]);

  const result = compute([{ ...parsed, id: 'qc', name: '千川.xlsx' }]);
  const merged = result.videos.find(video => video.title === '同标题 ww');
  assert.equal(result.rawRowCount, 4);
  assert.equal(result.totals.videoCount, 3);
  assert.equal(result.totals.spend, 5350);
  assert.equal(result.totals.impressions, 94000);
  assert.equal(merged.spend, 3050);
  assert.equal(merged.impressions, 37000);
  assert.deepEqual(result.totals.spendBands, [1, 1, 0, 0, 0, 0]);
  assert.deepEqual(result.totals.impressionBands, [0, 2, 0, 0, 0, 0]);
  assert.equal(result.totals.belowSpend, 1);
  assert.equal(result.totals.belowImpressions, 1);
});

test('requires the main Qianchuan sheet and valid columns when supplemental sheets are present', () => {
  const lowImpressions = [qcHeaders, ['推商品', '001', '低展现 ww', 1800, 15000]];
  assert.throws(() => parseWorkbook(workbook({ 千川低展现: lowImpressions })), /千川素材/);
  assert.throws(() => parseWorkbook(workbook({
    千川素材: [qcHeaders],
    千川低展现: lowImpressions,
    千川低消耗: [['素材名称', '消耗（元）']],
  })), /缺少「展现（次）」/);
  assert.throws(() => parseWorkbook(workbook({
    千川素材: [qcHeaders], 千川低展现: [qcHeaders], 千川低消耗: [qcHeaders],
  })), /没有可计算的数据行/);
});

test('rejects missing fields, missing titles, invalid numbers, empty or ambiguous workbooks', () => {
  assert.throws(() => parseWorkbook(workbook({ 明细: [['素材名称', '展现（次）'], ['示例', 30000]] })), /未找到完整明细表/);
  for (const value of [null, '', '未知', -1, Infinity, true, '1,2']) {
    assert.throws(() => parseWorkbook(workbook({ 明细: [dyHeaders, ['示例', value]] })), /非负整数/);
  }
  assert.throws(() => parseWorkbook(workbook({ 明细: [dyHeaders, ['示例', 2.5]] })), /非负整数/);
  assert.throws(() => parseWorkbook(workbook({ 明细: [dyHeaders, ['', 30000]] })), /缺少有效标题/);
  assert.throws(() => parseWorkbook(workbook({ 明细: [dyHeaders] })), /没有可计算的数据行/);
  assert.throws(() => parseWorkbook(workbook({ 千川: [qcHeaders, ['', '', '示例', 1000, 30000]], 抖店: [dyHeaders, ['示例', 30000]] })), /多张明细表/);
});

test('identifies source and hyphenated shop names from the right of the new filename', () => {
  const qianchuan = workbook({ 千川素材: [qcHeaders, ['推商品', '0001', '示例 ww', 1500, 20000]] });
  const parsed = parseUpload(qianchuan, '示例-千川-旗舰店-千川-2026-12-02_09-08-07.xlsx');
  assert.equal(parsed.sourceLabel, '千川');
  assert.equal(parsed.shopName, '示例-千川-旗舰店');
  assert.equal(parsed.exportedAt, '2026-12-02T09:08:07+08:00');
  assert.equal(parsed.sheets[0].platform, 'qianchuan');
  assert.equal(parsed.sheets[0].rows.length, 1);
  const douyin = parseUpload(workbook({ 自营视频: [dyHeaders, ['示例 ww', 40000]] }), '示例店-抖店-2026-12-02_10-09-08.xlsx');
  assert.equal(douyin.sourceLabel, '抖店');
  assert.equal(douyin.sheets[0].platform, 'douyin');
});

test('accepts a combined export with Qianchuan supplements and ignores old summaries', () => {
  const parsed = parseUpload(workbook({
    千川素材: [qcHeaders, ['推商品', '0001', '示例 ww', 1500, 20000]],
    千川低展现: [qcHeaders],
    千川低消耗: [qcHeaders, ['推商品', '0002', '低消耗 ww', 350, 21000]],
    自营视频: [dyHeaders, ['示例 ww', 40000]],
    千川分组汇总: [['颜文字记号', '消耗（元）', '展现（次）'], ['ww', 1500, 20000]],
  }), '示例-品牌店-抖店+千川-2026-12-02_11-00-00.xlsx');
  assert.equal(parsed.sourceLabel, '抖店+千川');
  assert.equal(parsed.shopName, '示例-品牌店');
  assert.deepEqual(parsed.sheets.map((sheet) => sheet.platform), ['qianchuan', 'douyin']);
  assert.deepEqual(parsed.sheets.map((sheet) => sheet.ignoredSheets), [['千川分组汇总'], ['千川分组汇总']]);
  const result = compute(parsed.sheets.map((sheet) => ({ ...sheet, id: sheet.platform, name: '合并文件.xlsx' })));
  assert.equal(result.totals.videoCount, 2);
  assert.equal(result.totals.spend, 1850);
  assert.equal(result.totals.impressions, 61000);
});

test('accepts empty completed platforms in combined exports while keeping single-platform validation', () => {
  const cases = [
    { qc: [], dy: [['示例 ww', 40000]], rows: 1, spend: 0, impressions: 40000 },
    { qc: [['推商品', '0001', '示例 ww', 1500, 20000]], dy: [], rows: 1, spend: 1500, impressions: 20000 },
    { qc: [], dy: [], rows: 0, spend: 0, impressions: 0 },
  ];
  for (const example of cases) {
    const parsed = parseUpload(workbook({
      千川素材: [qcHeaders, ...example.qc],
      自营视频: [dyHeaders, ...example.dy],
    }), '测试店铺-抖店+千川-2026-12-02_10-00-00.xlsx');
    assert.equal(parsed.sheets.length, 2);
    const result = compute(parsed.sheets.map(sheet => ({ ...sheet, id: sheet.platform, name: '合并文件.xlsx' })));
    assert.equal(result.rawRowCount, example.rows);
    assert.equal(result.totals.spend, example.spend);
    assert.equal(result.totals.impressions, example.impressions);
  }
  for (const [sheetName, headers] of [['千川素材', qcHeaders], ['自营视频', dyHeaders]]) {
    assert.throws(() => parseUpload(workbook({ [sheetName]: [headers] }), '单平台.xlsx'), /没有可计算的数据行/);
  }
  assert.throws(() => parseUpload(workbook({ 千川素材: [qcHeaders], 自营视频: [['标题']] }), '合并文件.xlsx'), /缺少「观看次数」/);
});

test('validates filename claims against actual fields and rejects missing or duplicated platforms', () => {
  const qianchuan = [qcHeaders, ['推商品', '0001', '示例 ww', 1500, 20000]];
  const douyin = [dyHeaders, ['示例 ww', 40000]];
  assert.throws(() => parseUpload(workbook({ 千川素材: douyin }), '示例店-千川-2026-12-02_11-00-00.xlsx'), /文件名标注「千川」.*实际包含抖店/);
  assert.throws(() => parseUpload(workbook({ 自营视频: qianchuan }), '示例店-抖店-2026-12-02_11-00-00.xlsx'), /文件名标注「抖店」.*实际包含千川/);
  assert.throws(() => parseUpload(workbook({ 千川素材: qianchuan }), '示例店-抖店+千川-2026-12-02_11-00-00.xlsx'), /缺少抖店明细表/);
  assert.throws(() => parseUpload(workbook({ 自营视频: douyin }), '示例店-抖店+千川-2026-12-02_11-00-00.xlsx'), /缺少千川明细表/);
  assert.throws(() => parseUpload(workbook({ 千川素材: qianchuan, 自营视频: douyin }), '示例店-千川-2026-12-02_11-00-00.xlsx'), /实际包含抖店\+千川/);
  assert.throws(() => parseUpload(workbook({ 千川素材: qianchuan, 千川副本: qianchuan }), '任意文件.xlsx'), /多张千川明细表/);
  assert.throws(() => parseUpload(workbook({ 自营视频: douyin, 抖店副本: douyin }), '任意文件.xlsx'), /多张抖店明细表/);
  assert.throws(() => parseUpload(workbook({ 千川素材: qianchuan, 自营视频: [['标题'], ['示例 ww']] }), '示例店-抖店+千川-2026-12-02_11-00-00.xlsx'), /缺少「观看次数」/);
  assert.throws(() => parseUpload(workbook({ 混合表: [['素材名称', '消耗（元）', '展现（次）', '标题', '观看次数'], ['示例 ww', 1500, 20000, '示例 ww', 40000]] }), '任意文件.xlsx'), /混有两个平台的字段/);
});

test('falls back to actual columns for legacy and unknown names without inventing metadata', () => {
  const buffer = workbook({ 改过名字的明细: [dyHeaders, ['示例 ww', 40000]], 旧汇总: [['颜文字记号', '观看次数合计'], ['ww', 40000]] });
  for (const name of ['compass-self-video-2026-11-01_2026-11-30.xlsx', '任意名字.xlsx']) {
    const parsed = parseUpload(buffer, name);
    assert.equal(parsed.sourceLabel, '抖店');
    assert.equal(parsed.shopName, undefined);
    assert.equal(parsed.exportedAt, undefined);
    assert.deepEqual(parsed.sheets[0].ignoredSheets, ['旧汇总']);
    assert.deepEqual(parsed.sheets[0], parseWorkbook(buffer));
  }
  const combined = parseUpload(workbook({ 千川素材: [qcHeaders, ['', '0001', '示例 ww', 1000, 20000]], 自营视频: [dyHeaders, ['示例 ww', 40000]] }), '旧版合并导出.xlsx');
  assert.equal(combined.sourceLabel, '抖店+千川');
  assert.equal(combined.sheets.length, 2);
});

test('treats download timestamps as metadata, never as collection periods', () => {
  const qianchuan = parseUpload(workbook({ 千川素材: [qcHeaders, ['', '0001', '同期视频 ww', 1000, 20000]] }), '示例店-千川-2026-12-02_10-00-00.xlsx');
  const douyin = parseUpload(workbook({ 自营视频: [dyHeaders, ['同期视频 ww', 40000]] }), '示例店-抖店-2026-12-03_08-30-00.xlsx');
  assert.notEqual(qianchuan.exportedAt, douyin.exportedAt);
  for (const parsed of [qianchuan, douyin]) {
    assert.equal(Object.hasOwn(parsed, 'period'), false);
    assert.equal(Object.hasOwn(parsed.sheets[0], 'period'), false);
  }
  const result = compute([qianchuan, douyin].flatMap((parsed) => parsed.sheets.map((sheet) => ({ ...sheet, id: sheet.platform, name: parsed.sourceLabel }))));
  assert.equal(result.totals.videoCount, 1);
  assert.equal(result.totals.impressions, 40000);
  const data = workbook({ 自营视频: [dyHeaders, ['示例 ww', 40000]] });
  for (const timestamp of ['2026-02-30_10-00-00', '2026-12-02_24-00-00', '2026-12-02_10-60-00', '2026-12-02_10-00-60']) {
    assert.throws(() => parseUpload(data, `示例店-抖店-${timestamp}.xlsx`), /下载时间无效/);
  }
});

test('merges across accounts, includes Douyin-only titles, and takes the larger platform exposure', () => {
  const files = [
    file('qc-a', 'qianchuan', [row(' 示例 ww ', 1000.1, 20000)]),
    file('qc-b', 'qianchuan', [row('示例 ww', 2000.2, 30000), row('千川独有 ^^', 5000, 100000)]),
    file('dy-a', 'douyin', [row('示例 ww', 0, 40000), row('抖店独有 ++', 0, 35000)]),
    file('dy-b', 'douyin', [row('示例 ww', 0, 60000)]),
  ];
  const result = compute(files, { douyinDuplicate: 'max' });
  const merged = result.videos.find((video) => video.title === '示例 ww');
  assert.equal(merged.spend, 3000.3);
  assert.equal(merged.qianchuanImpressions, 50000);
  assert.equal(merged.douyinImpressions, 60000);
  assert.equal(merged.impressions, 60000);
  assert.equal(merged.exposureSource, 'douyin');
  assert.deepEqual(merged.sourceIds, ['qc-a', 'qc-b', 'dy-a', 'dy-b']);
  assert.equal(result.rawRowCount, 6);
  assert.equal(result.totals.videoCount, 3);
  assert.equal(result.totals.spend, 8000.3);
  assert.equal(result.totals.impressions, 195000);
  assert.equal(result.matchedCount, 1);
  assert.equal(result.douyinOnlyCount, 1);
  assert.equal(result.qianchuanOnlyCount, 1);
  assert.equal(result.upgradedCount, 1);
  assert.equal(result.totals.belowSpend, 1);
  assert.equal(compute(files, { douyinDuplicate: 'sum' }).videos[0].impressions, 100000);
});

test('does not remove hashtags, punctuation, internal spaces or numeric title distinctions', () => {
  const titles = ['视频 ww #话题', '视频 ww #其他', '视频  ww #话题', '视频 ww #话题1', '视频 ww #话题！'];
  const result = compute([file('qc', 'qianchuan', titles.map((title) => row(title, 1000, 20000)))], { douyinDuplicate: 'max' });
  assert.equal(result.totals.videoCount, titles.length);
  assert.equal(result.totals.spend, 5000);
});

test('assigns every threshold to exactly one left-closed band and separates below-threshold rows', () => {
  const spendValues = [999.99, ...SPEND_BANDS.map((band) => band.min)];
  const impressionValues = [19999, ...IMPRESSION_BANDS.map((band) => band.min)];
  const result = compute([file('qc', 'qianchuan', spendValues.map((spend, index) => row(`测试${index} ww`, spend, impressionValues[index])))], { douyinDuplicate: 'max' });
  assert.deepEqual(result.totals.spendBands, [1, 1, 1, 1, 1, 1]);
  assert.deepEqual(result.totals.impressionBands, [1, 1, 1, 1, 1, 1]);
  assert.equal(result.totals.belowSpend, 1);
  assert.equal(result.totals.belowImpressions, 1);
  assert.equal(result.groups[0].videoCount, 7);
  assert.deepEqual(SPEND_BANDS.map((band) => band.target), [7, 5, 3, 2, 2, 1]);
  assert.deepEqual(IMPRESSION_BANDS.map((band) => band.target), [7, 6, 3, 1, 1, 1]);
});

test('retains larger Qianchuan exposure and produces a valid empty result', () => {
  const files = [file('qc', 'qianchuan', [row('无记号', 1000, 80000)]), file('dy', 'douyin', [row('无记号', 0, 50000)])];
  const result = compute(files, { douyinDuplicate: 'max' });
  assert.equal(result.videos[0].impressions, 80000);
  assert.equal(result.videos[0].exposureSource, 'qianchuan');
  assert.equal(result.groups[0].marker, '未分类');
  assert.equal(result.upgradedCount, 0);
  assert.equal(compute([], { douyinDuplicate: 'max' }).totals.videoCount, 0);
});

test('computes spend bands using custom spendThresholds', () => {
  const files = [file('qc', 'qianchuan', [row('a ww', 499, 20000), row('b ww', 500, 20000), row('c ww', 1500, 20000)])];
  const result = compute(files, { spendThresholds: [500, 1500, 4000, 8000, 15000, 30000] });
  assert.equal(result.totals.belowSpend, 1);
  assert.deepEqual(result.totals.spendBands, [1, 1, 0, 0, 0, 0]);
});
