import * as XLSX from 'xlsx';
import type { ParsedUpload, SourceFile } from './domain';

const syncSourceNames = { qianchuan: '千川', compass: '抖店' };
type SyncSource = keyof typeof syncSourceNames;

export interface SyncFileSummary {
  id: string;
  name: string;
  shopName: string;
  startDate: string;
  endDate: string;
  receivedAt: string;
  rowCount: number;
  revision: string;
  source?: SyncSource;
}

export interface SyncSnapshot {
  source: SyncSource;
  scope: string;
  startDate: string;
  endDate: string;
  collectedAt: string;
  rows: {
    title: string;
    promotionType?: string;
    materialId?: string;
    spendYuan?: number;
    impressions?: number;
    watchCount?: number;
    bucket?: 'lowImpressions' | 'lowSpend';
  }[];
}

export interface ImportedFile {
  id: string;
  name: string;
  sourceLabel: string;
  shopName?: string;
  exportedAt?: string;
  revision?: string;
  sources: (SourceFile & { collectedAt?: string; receivedAt?: string })[];
}

export function syncSourceLabel(source?: SyncSource): string {
  return source === undefined ? '抖店 + 千川' : syncSourceNames[source];
}

export function syncImport(file: SyncFileSummary, snapshots: SyncSnapshot[], marker: (title: string) => string): ImportedFile {
  return {
    id: `sync:${file.id}`, name: file.name, shopName: file.shopName,
    sourceLabel: `油猴同步 ${syncSourceLabel(file.source)}`, revision: file.revision,
    sources: snapshots.map(snapshot => ({
      id: `sync:${snapshot.source}:${snapshot.scope}:${snapshot.startDate}_${snapshot.endDate}`,
      name: file.name,
      platform: snapshot.source === 'qianchuan' ? 'qianchuan' : 'douyin',
      sheetName: snapshot.source === 'qianchuan' ? '千川素材' : '自营视频',
      ignoredSheets: [], period: `${snapshot.startDate}_${snapshot.endDate}`,
      collectedAt: snapshot.collectedAt, receivedAt: file.receivedAt,
      rows: snapshot.rows.map((row, index) => ({
        title: row.title.trim(), marker: marker(row.title.trim()),
        spend: snapshot.source === 'qianchuan' ? row.spendYuan! : 0,
        impressions: snapshot.source === 'qianchuan' ? row.impressions! : row.watchCount!,
        sourceRow: index + 2,
        ...(snapshot.source === 'qianchuan' ? { materialId: row.materialId, promotionType: row.promotionType } : {})
      }))
    }))
  };
}

export function calculationSources(uploads: ImportedFile[]): SourceFile[] {
  const sources = new Map<string, ImportedFile['sources'][number]>();
  for (const source of uploads.flatMap(upload => upload.sources)) {
    const previous = sources.get(source.id);
    if (!previous || `${source.collectedAt ?? ''}|${source.receivedAt ?? ''}` >= `${previous.collectedAt ?? ''}|${previous.receivedAt ?? ''}`) {
      sources.set(source.id, source);
    }
  }
  return [...sources.values()];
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
  const expectedSources: SyncSource[] = file?.source === undefined ? ['qianchuan', 'compass'] : [file.source];
  const parsedSources = parsed.sheets.map(sheet => sheet.platform === 'qianchuan' ? 'qianchuan' : 'compass');
  if (metadata?.schemaVersion !== 1 || !file || !/^[a-f0-9]{64}$/.test(file.id)
    || typeof file.revision !== 'string' || !Number.isFinite(Date.parse(file.receivedAt))
    || !Array.isArray(sources) || sources.length !== expectedSources.length || parsedSources.length !== expectedSources.length
    || !expectedSources.every(source => parsedSources.includes(source) && sources.filter(item => item?.source === source).length === 1)) {
    throw new Error('同步文件的来源信息不完整，请重新下载。');
  }
  const result: ImportedFile = {
    id: `sync:${file.id}`, revision: file.revision, name: file.name, shopName: file.shopName,
    sourceLabel: `油猴同步 ${syncSourceLabel(file.source)}`, sources: [],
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

export function combineImports(current: ImportedFile[], incoming: ImportedFile[], confirmUnknownPeriod = false): ImportedFile[] {
  const additions = new Map(incoming.map(file => [file.id, file]));
  const next = [...current.filter(file => !additions.has(file.id)), ...additions.values()];
  const sources = next.flatMap(file => file.sources);
  const periods = [...new Set(sources.map(source => source.period).filter(Boolean))];
  if (periods.length > 1) throw new Error('统计期间不同，请先清空当前文件，再选择同一期间的数据。');
  if (periods.length && sources.some(source => !source.period)) {
    if (!confirmUnknownPeriod) throw new Error('请确认本地文件与同步文件的统计期间一致。');
    return next.map(file => ({ ...file, sources: file.sources.map(source => ({ ...source, period: source.period || periods[0] })) }));
  }
  return next;
}

export async function syncRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/sync/${path}`, { ...options, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  } catch {
    throw new Error('无法连接同步服务，请启动本地后端后重试。');
  }
  let data;
  try { data = await response.json(); }
  catch { throw new Error('同步服务未就绪，请启动本地后端后重试。'); }
  if (!response.ok) throw new Error(data.error || '同步操作失败，请重试。');
  return data as T;
}
