import * as XLSX from 'xlsx';
import { detectMarker, type DataRow, type ParsedUpload, type ParsedWorkbook, type Platform } from './domain.ts';
import { syncSourceLabel, type ImportedFile, type SyncFileSummary, type SyncSnapshot } from './sync.ts';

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

export function syncedWorkbook(buffer: ArrayBuffer, parsed: ParsedUpload): ImportedFile | null {
  const properties = XLSX.read(buffer, { type: 'array', bookProps: true }).Custprops as Record<string, unknown> | undefined;
  const value = properties?.VideoCollectionSync;
  if (value === undefined) return null;
  let metadata;
  try { metadata = JSON.parse(String(value)); }
  catch { throw new Error('同步文件的来源信息损坏，请重新下载。'); }
  const file = metadata?.file as SyncFileSummary;
  const sources = metadata?.sources as Omit<SyncSnapshot, 'rows'>[];
  const expectedSources: SyncSnapshot['source'][] = file?.source === undefined ? ['qianchuan', 'compass'] : [file.source];
  const parsedSources = parsed.sheets.map(sheet => sheet.platform === 'qianchuan' ? 'qianchuan' : 'compass');
  if (metadata?.schemaVersion !== 1 || !file || !/^[a-f0-9]{64}$/.test(file.id)
    || typeof file.revision !== 'string' || !Number.isFinite(Date.parse(file.receivedAt))
    || !Array.isArray(sources) || sources.length !== expectedSources.length || parsedSources.length !== expectedSources.length
    || !expectedSources.every(source => parsedSources.includes(source) && sources.filter(item => item?.source === source).length === 1)) {
    throw new Error('同步文件的来源信息不完整，请重新下载。');
  }
  const result: ImportedFile = {
    id: `sync:${file.id}`, revision: file.revision, name: file.name, shopName: file.shopName,
    sourceLabel: `本地采集 ${syncSourceLabel(file.source)}`, sources: [],
  };
  result.sources = parsed.sheets.map(sheet => {
    const source = sources.find(item => item.source === (sheet.platform === 'qianchuan' ? 'qianchuan' : 'compass'))!;
    if (!/^v1:[a-z0-9]+$/.test(source.scope) || !Number.isFinite(Date.parse(source.collectedAt))
      || ![source.startDate, source.endDate].every(date => /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T00:00:00Z`).toJSON()?.slice(0, 10) === date)
      || source.startDate > source.endDate || source.startDate !== file.startDate || source.endDate !== file.endDate) {
      throw new Error('同步文件的统计期间或来源信息无效，请重新下载。');
    }
    return { ...sheet, id: `sync:${source.source}:${source.scope}:${source.startDate}_${source.endDate}`, name: file.name, period: `${source.startDate}_${source.endDate}`, collectedAt: source.collectedAt, receivedAt: file.receivedAt };
  });
  return result;
}
