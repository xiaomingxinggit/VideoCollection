import * as XLSX from 'xlsx';

export type Platform = 'qianchuan' | 'douyin';
export type DuplicateMode = 'max' | 'sum';

export interface EditorMapping {
  id: string;
  name: string;
  markers: readonly string[];
  titleNames: readonly string[];
}

export const DEFAULT_EDITOR_MAPPINGS: readonly EditorMapping[] = [
  { id: 'ww', name: '彦如', markers: ['ww'], titleNames: ['龚彦如', '龚彦茹'] },
  { id: '++ / ＋＋', name: '佳佳', markers: ['++', '＋＋'], titleNames: ['胡佳'] },
  { id: '^w^', name: '宛亭', markers: ['^w^'], titleNames: ['吴宛亭'] },
  { id: '⸝⸝\'ᜊ\'⸝⸝', name: '思旋', markers: ['⸝⸝\'ᜊ\'⸝⸝'], titleNames: ['曹思旋'] },
  { id: '<3 / < 3', name: '小妤', markers: ['<3', '< 3', '＜3'], titleNames: [] },
  { id: '^^', name: '欣宇', markers: ['^^'], titleNames: ['黄欣宇'] },
  { id: '0v0', name: '小孔', markers: ['0v0', 'kk'], titleNames: ['孔燕娟'] },
  { id: ':)', name: '甜甜', markers: [':)'], titleNames: [] },
];
const excludedMarkers = [
  { marker: '⁃ ⩊ ⁃', pattern: /⁃\s*⩊\s*⁃/ },
  { marker: '๑>ᴗO๑', pattern: /๑>ᴗO๑/ },
];
const fixedMarkers = [...excludedMarkers.map(({ marker }) => marker), '未分类'];
export const MARKERS = [...DEFAULT_EDITOR_MAPPINGS.map(({ id }) => id), ...fixedMarkers];

export function normalizeEditorMarker(value: string): string {
  const marker = value.trim();
  return /^[<＜]\s*3$/.test(marker) ? `${marker[0]}3` : marker;
}

function titleHasMarker(title: string, value: string): boolean {
  const marker = normalizeEditorMarker(value);
  if (marker === '<3') return /<\s*3/.test(title);
  if (marker === '＜3') return /＜\s*3/.test(title);
  return Boolean(marker) && title.includes(marker);
}

export function getEditorMapping(marker: string, mappings = DEFAULT_EDITOR_MAPPINGS): EditorMapping | undefined {
  return mappings.find(mapping => mapping.id === marker);
}

export function detectMarker(title: string, mappings = DEFAULT_EDITOR_MAPPINGS): string {
  const markerMatches = [
    ...mappings.flatMap(({ id, markers }) => markers.some(marker => titleHasMarker(title, marker)) ? [id] : []),
    ...excludedMarkers.flatMap(({ marker, pattern }) => pattern.test(title) ? [marker] : []),
  ];
  if (markerMatches.length) return markerMatches.length === 1 ? markerMatches[0] : '未分类';

  const nameMatches = mappings.filter(({ titleNames }) => titleNames.some(name => name && title.includes(name)));
  return nameMatches.length === 1 ? nameMatches[0].id : '未分类';
}

export interface Band {
  label: string;
  min: number;
  max: number;
  target: number;
}

export const DEFAULT_SPEND_THRESHOLDS: readonly number[] = [1000, 2000, 5000, 10000, 20000, 50000];

export function formatSpendThreshold(value: number): string {
  if (value >= 10000) {
    const wan = Number((value / 10000).toFixed(2));
    return `${wan}万`;
  }
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 0 });
}

export function buildSpendBands(
  thresholds: readonly number[] = DEFAULT_SPEND_THRESHOLDS,
  targets: readonly number[] = [7, 5, 3, 2, 2, 1],
): Band[] {
  return thresholds.map((min, index) => {
    const max = index < thresholds.length - 1 ? thresholds[index + 1] : Infinity;
    const label = index < thresholds.length - 1
      ? `${formatSpendThreshold(min)}–${formatSpendThreshold(max)}`
      : `${formatSpendThreshold(min)}及以上`;
    return { label, min, max, target: targets[index] ?? 0 };
  });
}

export const SPEND_BANDS: Band[] = buildSpendBands();

export const IMPRESSION_BANDS: Band[] = [
  { label: '2万–3.5万', min: 20000, max: 35000, target: 7 },
  { label: '3.5万–10万', min: 35000, max: 100000, target: 6 },
  { label: '10万–50万', min: 100000, max: 500000, target: 3 },
  { label: '50万–100万', min: 500000, max: 1000000, target: 1 },
  { label: '100万–300万', min: 1000000, max: 3000000, target: 1 },
  { label: '300万及以上', min: 3000000, max: Infinity, target: 1 },
];

export interface DataRow {
  title: string;
  marker: string;
  spend: number;
  impressions: number;
  sourceRow: number;
  materialId?: string;
  promotionType?: string;
}

export interface ParsedWorkbook {
  platform: Platform;
  rows: DataRow[];
  sheetName: string;
  ignoredSheets: string[];
}

export interface ParsedUpload {
  sheets: ParsedWorkbook[];
  shopName?: string;
  exportedAt?: string;
  sourceLabel: string;
}

export interface SourceFile extends ParsedWorkbook {
  id: string;
  name: string;
  period?: string;
}

function readNumber(value: unknown, field: string, row: number, integer: boolean): number {
  const text = typeof value === 'string' ? value.trim() : '';
  const numericText = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/;
  const number = typeof value === 'number' ? value : numericText.test(text) ? Number(text.replaceAll(',', '')) : NaN;
  if (!Number.isFinite(number) || number < 0 || (integer && !Number.isSafeInteger(number))) {
    throw new Error(`第 ${row} 行的「${field}」不是有效的${integer ? '非负整数' : '非负数'}，请检查原文件。`);
  }
  return number;
}

const requiredFields: Record<Platform, string[]> = {
  qianchuan: ['素材名称', '消耗（元）', '展现（次）'],
  douyin: ['标题', '观看次数'],
};
const platformLabels: Record<Platform, string> = { qianchuan: '千川', douyin: '抖店' };
const qianchuanSupplementalSheets = new Set(['千川低展现', '千川低消耗']);

interface DetailSheet {
  sheetName: string;
  platform: Platform;
  cells: unknown[][];
  headers: string[];
}

function parseDetailRows({ platform, cells, headers }: DetailSheet): DataRow[] {
  for (const field of requiredFields[platform]) {
    if (headers.filter((header) => header === field).length > 1) {
      throw new Error(`明细表有重复的「${field}」列，请保留正确的一列后上传。`);
    }
  }
  const get = (row: unknown[], field: string) => row[headers.indexOf(field)];
  const rows: DataRow[] = [];
  cells.slice(1).forEach((row, index) => {
    if (row.every((value) => value === null || value === undefined || String(value).trim() === '')) return;
    const sourceRow = index + 2;
    const titleValue = get(row, platform === 'qianchuan' ? '素材名称' : '标题');
    const title = typeof titleValue === 'string' ? titleValue.trim() : '';
    if (!title) throw new Error(`第 ${sourceRow} 行缺少有效标题，请检查原文件。`);
    rows.push({
      title,
      marker: detectMarker(title),
      spend: platform === 'qianchuan' ? readNumber(get(row, '消耗（元）'), '消耗（元）', sourceRow, false) : 0,
      impressions: platform === 'qianchuan'
        ? readNumber(get(row, '展现（次）'), '展现（次）', sourceRow, true)
        : readNumber(get(row, '观看次数'), '观看次数', sourceRow, true),
      sourceRow,
      ...(platform === 'qianchuan' ? {
        materialId: String(get(row, '素材 ID') ?? ''),
        promotionType: String(get(row, '推广类型') ?? ''),
      } : {}),
    });
  });
  return rows;
}

function parseDetailSheets(buffer: ArrayBuffer, allowEmptySyncSheet = false): ParsedWorkbook[] {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array' });
  } catch {
    throw new Error('无法读取这个 Excel 文件，请重新导出后上传。');
  }
  const candidates: DetailSheet[] = [];
  for (const sheetName of workbook.SheetNames) {
    const cells = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], { header: 1, defval: null, blankrows: true });
    const headers = (cells[0] ?? []).map((value) => String(value ?? '').trim());
    const platforms = (['qianchuan', 'douyin'] as const).filter((platform) => requiredFields[platform].every((field) => headers.includes(field)));
    if (platforms.length > 1) throw new Error(`工作表「${sheetName}」混有两个平台的字段，请分别保留两张原始明细表。`);
    if (qianchuanSupplementalSheets.has(sheetName) && !platforms.includes('qianchuan')) {
      const missing = requiredFields.qianchuan.filter(field => !headers.includes(field));
      throw new Error(`未找到完整明细表：工作表「${sheetName}」缺少「${missing.join('、')}」，请重新导出。`);
    }
    if (platforms.length === 1) candidates.push({ sheetName, platform: platforms[0], cells, headers });
    else {
      for (const platform of ['qianchuan', 'douyin'] as const) {
        const originalSheetName = platform === 'qianchuan' ? '千川素材' : '自营视频';
        if (headers.includes(requiredFields[platform][0]) || sheetName === originalSheetName) {
          const missing = requiredFields[platform].filter((field) => !headers.includes(field));
          throw new Error(`未找到完整明细表：工作表「${sheetName}」缺少「${missing.join('、')}」，请重新导出。`);
        }
      }
    }
  }
  if (candidates.length === 0) {
    throw new Error('未找到完整明细表。千川需要「素材名称、消耗（元）、展现（次）」；抖店需要「标题、观看次数」。');
  }
  const primarySheets = candidates.filter(({ sheetName }) => !qianchuanSupplementalSheets.has(sheetName));
  const supplementalSheets = candidates.filter(({ sheetName }) => qianchuanSupplementalSheets.has(sheetName));
  if (supplementalSheets.length && !primarySheets.some(sheet => sheet.platform === 'qianchuan' && sheet.sheetName === '千川素材')) {
    throw new Error('千川低展现或低消耗明细需要与「千川素材」工作表一起导入。');
  }
  for (const platform of ['qianchuan', 'douyin'] as const) {
    if (primarySheets.filter((sheet) => sheet.platform === platform).length > 1) {
      throw new Error(`文件中有多张${platformLabels[platform]}明细表，请每个平台只保留一张原始明细表，避免重复统计。`);
    }
  }
  const ignoredSheets = workbook.SheetNames.filter((name) => !candidates.some((sheet) => sheet.sheetName === name));
  const allowEmpty = primarySheets.length === 2
    || (allowEmptySyncSheet && Object.hasOwn(workbook.Custprops ?? {}, 'VideoCollectionSync'));
  return primarySheets.map((sheet) => {
    const detailSheets = sheet.platform === 'qianchuan' ? [sheet, ...supplementalSheets] : [sheet];
    const rows = detailSheets.flatMap(parseDetailRows);
    if (!rows.length && !allowEmpty) throw new Error('明细表没有可计算的数据行，请上传包含视频明细的文件。');
    return { platform: sheet.platform, rows, sheetName: sheet.sheetName, ignoredSheets };
  });
}

export function parseWorkbook(buffer: ArrayBuffer): ParsedWorkbook {
  const sheets = parseDetailSheets(buffer);
  if (sheets.length > 1) {
    throw new Error('文件中有多张明细表，请使用统一上传入口导入。');
  }
  return sheets[0];
}

export function parseUpload(buffer: ArrayBuffer, fileName: string): ParsedUpload {
  // Match from the right: shop names may themselves contain hyphens or sources.
  const named = /^(.+)-(抖店\+千川|千川|抖店)-(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})\.xlsx$/i.exec(fileName.trim());
  let metadata: Pick<ParsedUpload, 'shopName' | 'exportedAt'> = {};
  if (named) {
    const [, shopName, , date, hour, minute, second] = named;
    if (new Date(`${date}T00:00:00Z`).toJSON()?.slice(0, 10) !== date || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) {
      throw new Error('文件名中的下载时间无效，请检查文件名或重新导出。');
    }
    metadata = { shopName: shopName.trim(), exportedAt: `${date}T${hour}:${minute}:${second}+08:00` };
  }
  const sheets = parseDetailSheets(buffer, true);
  const sourceLabel = sheets.length === 2 ? '抖店+千川' : platformLabels[sheets[0].platform];
  if (named && named[2] !== sourceLabel) {
    const expected = named[2];
    const detail = expected === '抖店+千川'
      ? `缺少${sourceLabel === '千川' ? '抖店' : '千川'}明细表`
      : `实际包含${sourceLabel}明细`;
    throw new Error(`文件名标注「${expected}」，但${detail}；请检查文件名和原始明细表。`);
  }
  return { sheets, ...metadata, sourceLabel };
}

export interface MergedVideo {
  title: string;
  marker: string;
  spend: number;
  qianchuanImpressions: number;
  douyinImpressions: number;
  impressions: number;
  sourceIds: string[];
  qianchuanRows: number;
  douyinRows: number;
  exposureSource: Platform | 'equal';
  spendBand: number;
  impressionBand: number;
}

export interface GroupSummary {
  marker: string;
  videoCount: number;
  spend: number;
  impressions: number;
  spendBands: number[];
  impressionBands: number[];
  belowSpend: number;
  belowImpressions: number;
  upgradedCount: number;
}

export interface ComputationResult {
  videos: MergedVideo[];
  groups: GroupSummary[];
  totals: GroupSummary;
  rawRowCount: number;
  excludedRowCount: number;
  matchedCount: number;
  douyinOnlyCount: number;
  qianchuanOnlyCount: number;
  upgradedCount: number;
}

function emptySummary(marker: string): GroupSummary {
  return { marker, videoCount: 0, spend: 0, impressions: 0, spendBands: Array(6).fill(0), impressionBands: Array(6).fill(0), belowSpend: 0, belowImpressions: 0, upgradedCount: 0 };
}

function addMoney(left: number, right: number): number {
  return (Math.round(left * 100) + Math.round(right * 100)) / 100;
}

function addVideo(summary: GroupSummary, video: MergedVideo): void {
  summary.videoCount += 1;
  summary.spend = addMoney(summary.spend, video.spend);
  summary.impressions += video.impressions;
  if (video.spendBand < 0) summary.belowSpend += 1;
  else summary.spendBands[video.spendBand] += 1;
  if (video.impressionBand < 0) summary.belowImpressions += 1;
  else summary.impressionBands[video.impressionBand] += 1;
  if (video.qianchuanRows && video.douyinImpressions > video.qianchuanImpressions) summary.upgradedCount += 1;
}

export function compute(
  files: SourceFile[],
  {
    douyinDuplicate = 'max',
    editorMappings = DEFAULT_EDITOR_MAPPINGS,
    spendThresholds,
  }: { douyinDuplicate?: DuplicateMode; editorMappings?: readonly EditorMapping[]; spendThresholds?: readonly number[] } = {},
): ComputationResult {
  const spendBands = spendThresholds ? buildSpendBands(spendThresholds) : SPEND_BANDS;
  const byTitle = new Map<string, MergedVideo>();
  let excludedRowCount = 0;
  for (const file of files) {
    for (const row of file.rows) {
      const title = row.title.trim();
      if (excludedMarkers.some(({ pattern }) => pattern.test(title))) {
        excludedRowCount += 1;
        continue;
      }
      let video = byTitle.get(title);
      if (!video) {
        video = {
          title, marker: detectMarker(title, editorMappings), spend: 0, qianchuanImpressions: 0, douyinImpressions: 0,
          impressions: 0, sourceIds: [], qianchuanRows: 0, douyinRows: 0, exposureSource: 'equal', spendBand: -1, impressionBand: -1,
        };
        byTitle.set(title, video);
      }
      if (!video.sourceIds.includes(file.id)) video.sourceIds.push(file.id);
      if (file.platform === 'qianchuan') {
        video.spend = addMoney(video.spend, row.spend);
        video.qianchuanImpressions += row.impressions;
        video.qianchuanRows += 1;
      } else {
        video.douyinImpressions = douyinDuplicate === 'sum'
          ? video.douyinImpressions + row.impressions
          : Math.max(video.douyinImpressions, row.impressions);
        video.douyinRows += 1;
      }
    }
  }
  const videos = [...byTitle.values()];
  const groups = new Map<string, GroupSummary>();
  const totals = emptySummary('合计');
  for (const video of videos) {
    video.impressions = Math.max(video.qianchuanImpressions, video.douyinImpressions);
    video.exposureSource = video.qianchuanImpressions === video.douyinImpressions ? 'equal'
      : video.qianchuanImpressions > video.douyinImpressions ? 'qianchuan' : 'douyin';
    video.spendBand = spendBands.findIndex((band) => video.spend >= band.min && video.spend < band.max);
    video.impressionBand = IMPRESSION_BANDS.findIndex((band) => video.impressions >= band.min && video.impressions < band.max);
    if (!groups.has(video.marker)) groups.set(video.marker, emptySummary(video.marker));
    addVideo(groups.get(video.marker)!, video);
    addVideo(totals, video);
  }
  return {
    videos,
    groups: [...editorMappings.map(({ id }) => id), ...fixedMarkers].flatMap((marker) => groups.has(marker) ? [groups.get(marker)!] : []),
    totals,
    rawRowCount: files.reduce((sum, file) => sum + file.rows.length, 0),
    excludedRowCount,
    matchedCount: videos.filter((video) => video.qianchuanRows > 0 && video.douyinRows > 0).length,
    douyinOnlyCount: videos.filter((video) => video.qianchuanRows === 0).length,
    qianchuanOnlyCount: videos.filter((video) => video.douyinRows === 0).length,
    upgradedCount: totals.upgradedCount,
  };
}
