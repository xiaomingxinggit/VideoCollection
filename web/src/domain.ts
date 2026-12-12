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
