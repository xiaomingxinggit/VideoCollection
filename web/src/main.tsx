import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { buildSpendBands, compute, DEFAULT_EDITOR_MAPPINGS, DEFAULT_SPEND_THRESHOLDS, getEditorMapping, SPEND_BANDS, IMPRESSION_BANDS, type Platform } from './domain';
import { calculationSources, combineImports, type ImportedFile } from './sync';
import { SyncFiles, useSyncFiles } from './SyncFiles';
import { CollectionPanel } from './CollectionPanel';
import { CalculatorSettings } from './CalculatorSettings';
import { loadCalculatorConfig, type CalculatorConfig } from './calculatorConfig';
import { mountGlass } from './glass';
import { useTheme } from './theme';
import './styles.css';

const number = (value: number) => value.toLocaleString('zh-CN', { maximumFractionDigits: 0 });
const money = (value: number) => value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const platformName = (platform: Platform) => platform === 'qianchuan' ? '千川' : '抖店';
const displayText = (value: string) => value.replace(/\u00b7/g, ' ');
const defaultCalculatorConfig: CalculatorConfig = {
  editorMappings: DEFAULT_EDITOR_MAPPINGS,
  spendTargets: SPEND_BANDS.map(band => band.target),
  spendThresholds: [...DEFAULT_SPEND_THRESHOLDS],
};
const modalLabels = { collect: '数据采集', upload: '上传文件', rules: '计算规则', sync: '文件列表', clear: '清除缓存', settings: '配置中心' };

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    chart: <><path d="M4 20V10m8 10V4m8 16v-7"/></>,
    upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/></>,
    file: <><path d="M14 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9zM14 3v6h6M8 13h8m-8 4h6"/></>,
    layers: <><path d="m12 3 10 5-10 5L2 8zM3 12l9 5 9-5M3 16l9 5 9-5"/></>,
    rules: <><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    moon: <path d="M20.8 13.2A9 9 0 0 1 10.8 3.1 9 9 0 1 0 20.8 13.2Z"/>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>,
    close: <path d="m6 6 12 12M6 18 18 6"/>,
    shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="m8 12 3 3 5-6"/></>,
    eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    video: <><rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h18m-5 5h5"/></>,
    trash: <><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6m4-6v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></>,
    folder: <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></>
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.file}</svg>;
}

function App() {
  const { theme, toggleTheme } = useTheme();
  const [config, setConfig] = useState(() => loadCalculatorConfig(defaultCalculatorConfig));
  const [uploads, setUploads] = useState<ImportedFile[]>([]);
  const files = useMemo(() => calculationSources(uploads), [uploads]);
  const remote = useSyncFiles();
  const [metric, setMetric] = useState<'spend' | 'impressions'>('spend');
  const [search, setSearch] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailFilter, setDetailFilter] = useState<'all' | 'mapped' | 'unmapped'>('all');
  const [selectedMarker, setSelectedMarker] = useState<string | null>(null);
  const [modal, setModal] = useState<keyof typeof modalLabels | null>(null);
  const [busy, setBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [clearError, setClearError] = useState('');
  const [localPeriodConfirmed, setLocalPeriodConfirmed] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);
  const detailSearch = useRef<HTMLInputElement>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const importLock = useRef(false);
  const dragDepth = useRef(0);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const cancelClearButton = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const result = useMemo(() => compute(files, {
    editorMappings: config.editorMappings,
    spendThresholds: config.spendThresholds,
  }), [files, config.editorMappings, config.spendThresholds]);
  const editorFor = (marker: string) => getEditorMapping(marker, config.editorMappings);
  const groupLabel = (marker: string) => marker === '未分类' ? '未识别颜文字' : displayText(editorFor(marker)?.markers.join(' / ') || '按姓名');
  const groups = result.groups;
  const videos = result.videos.filter(video => {
    const editor = editorFor(video.marker);
    if (selectedMarker !== null && video.marker !== selectedMarker) return false;
    if (detailFilter === 'mapped' && !editor) return false;
    if (detailFilter === 'unmapped' && editor) return false;
    const marker = editor ? editor.markers[0] ?? '' : video.marker;
    return displayText(`${video.title} ${editor?.name ?? '未映射'} ${marker}`).toLowerCase().includes(displayText(search.trim()).toLowerCase());
  });
  const spendBands = useMemo(
    () => buildSpendBands(config.spendThresholds ?? DEFAULT_SPEND_THRESHOLDS, config.spendTargets),
    [config.spendThresholds, config.spendTargets],
  );
  const bands = metric === 'spend' ? spendBands : IMPRESSION_BANDS;
  const activeTotals = { bandCounts: metric === 'spend' ? result.totals.spendBands : result.totals.impressionBands };
  const periods = [...new Set(files.map(file => file.period).filter(Boolean))];
  const period = periods.length === 1 ? periods[0]?.replace('_', ' 至 ') : '';
  const hasSyncFiles = uploads.some(file => file.id.startsWith('sync:'));
  const hasBothPlatforms = files.some(file => file.platform === 'qianchuan') && files.some(file => file.platform === 'douyin');

  useEffect(() => mountGlass(), []);
  useEffect(() => {
    const node = dialog.current;
    if (modal && node && !node.open) {
      node.showModal();
      if (modal === 'upload') chooseButton.current?.focus({ preventScroll: true });
      if (modal === 'clear') cancelClearButton.current?.focus({ preventScroll: true });
      if (modal === 'settings') node.querySelector<HTMLButtonElement>('[data-settings-start]')?.focus({ preventScroll: true });
    }
    if (!modal && node?.open) node.close();
    dragDepth.current = 0;
    setDragActive(false);
    setLocalPeriodConfirmed(false);
  }, [modal]);
  useEffect(() => {
    const node = detailDialog.current;
    if (detailOpen && node && !node.open) {
      node.showModal();
      detailSearch.current?.focus({ preventScroll: true });
    }
    if (!detailOpen && node?.open) {
      node.close();
      detailTrigger.current?.focus({ preventScroll: true });
    }
  }, [detailOpen]);
  useEffect(() => {
    if (!detailOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [detailOpen]);
  useEffect(() => setPage(0), [search, files, detailFilter, selectedMarker]);

  function openDetails(marker: string | null, trigger: HTMLButtonElement | null) {
    detailTrigger.current = trigger;
    setSelectedMarker(marker);
    setDetailFilter('all');
    setSearch('');
    setPage(0);
    setDetailOpen(true);
  }

  async function importFiles(list: FileList | File[]) {
    const selected = Array.from(list);
    if (!selected.length || importLock.current || syncBusy) return;
    if (hasSyncFiles && !localPeriodConfirmed) {
      setErrors(['请先确认本地文件与当前计算的统计期间一致。']);
      return;
    }
    importLock.current = true;
    setBusy(true);
    setErrors([]);
    setStatus('正在读取文件…');
    const accepted: ImportedFile[] = [];
    const rejected: string[] = [];
    let batchPeriod = files.find(file => file.period)?.period;
    for (const file of selected) {
      try {
        if (!/\.xlsx$/i.test(file.name)) throw new Error('请选择 .xlsx 文件');
        if (file.size > 30 * 1024 * 1024) throw new Error('文件超过 30 MB，请分批导出后导入');
        const buffer = await file.arrayBuffer();
        const digest = await crypto.subtle.digest('SHA-256', buffer);
        const id = Array.from(new Uint8Array(digest), item => item.toString(16).padStart(2, '0')).join('');
        if ([...uploads, ...accepted].some(item => item.id === id)) throw new Error('文件内容已导入，请勿重复导入');
        const { parseUpload, syncedWorkbook } = await import('./workbook');
        const parsed = parseUpload(buffer, file.name);
        const synced = syncedWorkbook(buffer, parsed);
        if (synced && [...uploads, ...accepted].some(item => item.id === synced.id && item.revision === synced.revision)) throw new Error('这份同步文件已加入计算，请勿重复导入');
        if (synced && !hasSyncFiles && [...uploads, ...accepted].some(item => item.sources.some(source => !source.period))) throw new Error('请先清空无统计期间的本地文件，或从“文件列表”入口确认期间后加入。');
        const filePeriod = synced?.sources[0]?.period || (parsed.exportedAt ? undefined : file.name.match(/\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}/)?.[0]);
        if (batchPeriod && filePeriod && filePeriod !== batchPeriod) throw new Error('统计期间与当前批次不同，请先清空已有文件');
        const entry = synced || {
          id, name: file.name, sourceLabel: parsed.sourceLabel, shopName: parsed.shopName, exportedAt: parsed.exportedAt,
          sources: parsed.sheets.map(sheet => ({ ...sheet, id: `${id}:${sheet.platform}`, name: file.name, period: filePeriod }))
        };
        if ([...uploads, ...accepted, entry].some(item => item.id.startsWith('sync:'))) combineImports([...uploads, ...accepted], [entry], localPeriodConfirmed);
        accepted.push(entry);
        if (filePeriod) batchPeriod = filePeriod;
      } catch (error) {
        rejected.push(`${file.name}：${error instanceof Error ? error.message : '无法读取，请确认文件未损坏'}`);
      }
    }
    if (accepted.length) {
      setUploads([...uploads, ...accepted].some(item => item.id.startsWith('sync:')) ? combineImports(uploads, accepted, localPeriodConfirmed) : [...uploads, ...accepted]);
    }
    setErrors(rejected);
    setStatus(`已导入 ${accepted.length} 个文件${rejected.length ? `，${rejected.length} 个文件未导入` : '，统计已更新'}`);
    setBusy(false);
    importLock.current = false;
    if (fileInput.current) fileInput.current.value = '';
    if (accepted.length > 0 && rejected.length === 0) {
      setModal(current => current === 'upload' ? null : current);
    }
  }

  function reset() {
    setUploads([]); setSearch(''); setErrors([]); setStatus('已清空导入文件');
  }

  async function clearCache() {
    if (busy || syncBusy || clearingCache || importLock.current) return;
    setClearingCache(true);
    setClearError('');
    try {
      await remote.clear();
      setUploads([]);
      setSearch('');
      setErrors([]);
      setPage(0);
      setStatus('缓存已清除，计算结果已重置');
      setModal(null);
    } catch (cause) {
      setClearError(cause instanceof Error ? cause.message : '清除缓存失败，请重试。');
    } finally {
      setClearingCache(false);
    }
  }

  return <div className="app-shell">
    <header className="topbar glass glass-text" data-refract>
      <div className="brand-group">
        <h1 className="page-title">视频条数计算</h1>
        {uploads.length > 0 && <span className="status-pill">已导入 {uploads.length} 个文件 {hasBothPlatforms ? '千川与抖店已合并' : `仅${platformName(files[0].platform)}数据`}</span>}
      </div>
      <div className="toolbar-actions">
        <button className="icon-button theme-toggle" aria-label="夜间模式" title={theme === 'dark' ? '切换为日间模式' : '切换为夜间模式'} aria-pressed={theme === 'dark'} onClick={toggleTheme}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18}/></button>
        <button className="icon-button destructive" aria-label="清除缓存" title="清除缓存" disabled={busy || syncBusy || clearingCache} onClick={() => { setClearError(''); setModal('clear'); }}><Icon name="trash" size={18}/></button>
        <button className="icon-button" aria-label="配置中心" title="配置中心" aria-haspopup="dialog" onClick={() => setModal('settings')}><Icon name="settings" size={18}/></button>
        <button className="icon-button has-badge" aria-label="文件列表" title={remote.items.length > 0 ? `文件列表 (${remote.items.length})` : '文件列表'} disabled={busy || syncBusy} onClick={() => { setModal('sync'); void remote.refresh(); }}><Icon name="folder" size={18}/>{remote.items.length > 0 && <span className="icon-badge">{remote.items.length}</span>}</button>
        <span className="divider-v" aria-hidden="true"/>
        <button className="button secondary" onClick={() => setModal('rules')}>计算规则</button>
        <button className="button secondary" aria-label="数据采集" aria-haspopup="dialog" onClick={() => setModal('collect')}><Icon name="video" size={17}/>数据采集</button>
        <button className="button primary" disabled={syncBusy} onClick={() => setModal('upload')}><Icon name="upload" size={17}/>上传文件</button>
      </div>
    </header>
    <main className="workspace">
      <section className="results panel" aria-labelledby="summary-title">
        <div className="card-header">
          <div className="card-title-row"><h2 id="summary-title">计算结果</h2>{period && <span className="date-chip">{period}</span>}</div>
          <div className="header-controls">
            <div className="segmented" aria-label="统计指标"><button className={metric === 'spend' ? 'selected' : ''} aria-pressed={metric === 'spend'} onClick={() => setMetric('spend')}>消耗条数</button><button className={metric === 'impressions' ? 'selected' : ''} aria-pressed={metric === 'impressions'} onClick={() => setMetric('impressions')}>展现条数</button></div>
            <button className="button secondary detail-trigger" aria-haspopup="dialog" onClick={event => openDetails(null, event.currentTarget)}>合并明细<span className="badge">{number(result.videos.length)}</span></button>
          </div>
        </div>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="梯度汇总表">
          <table className="summary-table">
            <thead><tr><th scope="col">拍剪 / 颜文字</th>{bands.map(band => <th key={band.min} scope="col">{band.label}<small>目标 {band.target} 条</small></th>)}<th scope="col">入档合计</th></tr></thead>
            <tbody>
              {!groups.length && <tr className="empty-table"><td colSpan={8}>{files.length ? '暂无参与计算的视频' : '添加文件后显示计算结果'}</td></tr>}
              {groups.map(group => {
                const counts = metric === 'spend' ? group.spendBands : group.impressionBands;
                const editor = editorFor(group.marker);
                const name = displayText(editor?.name ?? '未映射');
                return <tr key={group.marker} className={`${editor ? '' : 'is-unmapped'} ${detailOpen && selectedMarker === group.marker ? 'is-selected' : ''}`} onClick={event => openDetails(group.marker, event.currentTarget.querySelector('button'))}>
                  <th scope="row"><button className="person-cell" aria-label={`查看${name} ${groupLabel(group.marker)}的明细`} aria-haspopup="dialog"><span className="person-name">{name}</span><span className="kaomoji-tag">{groupLabel(group.marker)}</span></button></th>
                  {counts.map((count, band) => <td key={band} className="count-cell"><span className={`count-main ${count >= bands[band].target ? 'achieved' : ''} ${count === 0 ? 'is-zero' : ''}`}>{count >= bands[band].target && <Icon name="check" size={13}/>} {number(count)}</span></td>)}
                  <td className="sum-number">{number(counts.reduce((sum, count) => sum + count, 0))}</td>
                </tr>;
              })}
            </tbody>
            {files.length > 0 && <tfoot><tr className="total-row"><th scope="row">合计</th>{activeTotals.bandCounts.map((count, index) => <td key={index}>{number(count)}</td>)}<td>{number(activeTotals.bandCounts.reduce((sum, count) => sum + count, 0))}</td></tr></tfoot>}
          </table>
        </div>
        {files.length > 0 && <div className="table-foot"><span><span className="legend-check"><Icon name="check" size={13}/></span>达到该档目标条数</span><span>低于{metric === 'spend' ? ` ${number(spendBands[0].min)} 元` : ' 2 万次'}未入档：{number(groups.reduce((sum, group) => sum + (metric === 'spend' ? group.belowSpend : group.belowImpressions), 0))} 条</span></div>}
      </section>
      <span className="sr-only" role="status" aria-live="polite">{displayText(status)}</span>
    </main>
    <dialog className="detail-drawer" ref={detailDialog} aria-labelledby="detail-title" onCancel={event => { event.preventDefault(); setDetailOpen(false); }} onClose={() => setDetailOpen(false)} onClick={event => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) setDetailOpen(false); } }}>
      <div className="drawer-header"><div className="drawer-heading"><h2 id="detail-title">合并明细</h2><span className="drawer-count" role="status">{number(videos.length)} 条</span></div><button className="icon-button" aria-label="关闭合并明细" onClick={() => setDetailOpen(false)}><Icon name="close"/></button></div>
      <div className="detail-controls">
        <label className="search-field"><Icon name="search" size={18}/><input ref={detailSearch} aria-label="搜索视频、拍剪或颜文字" placeholder="搜索视频、拍剪或颜文字" value={search} onChange={event => setSearch(event.target.value)}/></label>
        <div className="filter-chips" aria-label="明细分类">
          {(['all', 'mapped', 'unmapped'] as const).map(filter => <button key={filter} className={`chip ${detailFilter === filter && selectedMarker === null ? 'is-active' : ''}`} aria-pressed={detailFilter === filter && selectedMarker === null} onClick={() => { setDetailFilter(filter); setSelectedMarker(null); }}>{filter === 'all' ? '全部' : filter === 'mapped' ? '已归属' : '未映射'}</button>)}
          {selectedMarker !== null && <button className="chip is-active selection-chip" aria-label="清除拍剪筛选" onClick={() => setSelectedMarker(null)}>{displayText(editorFor(selectedMarker)?.name ?? '未映射')} {groupLabel(selectedMarker)}<Icon name="close" size={12}/></button>}
        </div>
      </div>
      <p className="detail-summary">{number(result.rawRowCount)} 行明细{result.excludedRowCount > 0 && `，排除 ${number(result.excludedRowCount)} 行后`}合并为 {number(result.videos.length)} 条视频</p>
      <div className="detail-list">
        {videos.slice(page * 8, page * 8 + 8).map(video => {
          const band = metric === 'spend' ? video.spendBand : video.impressionBand;
          return <article className="detail-item" key={video.title}>
            <div className="detail-item-top"><h3 className="detail-title" title={displayText(video.title)}>{displayText(video.title)}</h3><span className="detail-tier">{band < 0 ? '未入档' : `${bands[band].label}${metric === 'spend' ? ' 元' : ' 次'}`}</span></div>
            <div className="detail-meta"><span className="detail-person">{displayText(editorFor(video.marker)?.name ?? '未映射')}<span className="kaomoji-tag">{groupLabel(video.marker)}</span></span><strong className="detail-value">{metric === 'spend' ? `消耗 ¥${money(video.spend)}` : `展现 ${number(video.impressions)}`}</strong></div>
            <details className="detail-provenance"><summary>数据来源</summary><div className="provenance-content">
              <p>{displayText(video.title)}</p>
              <dl className="provenance-grid">
                <div><dt>千川消耗（元）</dt><dd>{money(video.spend)}</dd></div>
                <div><dt>千川展现合计</dt><dd>{video.qianchuanRows ? number(video.qianchuanImpressions) : '—'}</dd></div>
                <div><dt>抖店观看最高值</dt><dd>{video.douyinRows ? number(video.douyinImpressions) : '—'}</dd></div>
                <div><dt>最终展现</dt><dd>{number(video.impressions)}</dd></div>
                <div><dt>展现采用来源</dt><dd>{!video.qianchuanRows ? '抖店' : !video.douyinRows ? '千川' : video.exposureSource === 'equal' ? '两者相同' : platformName(video.exposureSource)}</dd></div>
              </dl>
              <p>千川 {number(video.qianchuanRows)} 行 / 抖店 {number(video.douyinRows)} 行</p>
              {video.sourceIds.map(id => <p key={id}>{displayText(files.find(file => file.id === id)?.name || '未知来源')}</p>)}
            </div></details>
          </article>;
        })}
        {!videos.length && <p className="no-results">{files.length ? '没有找到匹配的视频，请调整搜索或分类。' : '导入后可查看每条视频的合并结果。'}</p>}
      </div>
      <div className="drawer-footer"><span>共 {number(videos.length)} 条{videos.length > 0 ? `，显示 ${page * 8 + 1}–${Math.min(page * 8 + 8, videos.length)} 条` : ''}</span><div className="pagination"><button className="button ghost" disabled={page === 0} onClick={() => { setPage(page - 1); detailDialog.current?.querySelector('.detail-list')?.scrollTo(0, 0); }}>上一页</button><button className="button ghost" disabled={(page + 1) * 8 >= videos.length} onClick={() => { setPage(page + 1); detailDialog.current?.querySelector('.detail-list')?.scrollTo(0, 0); }}>下一页</button></div></div>
    </dialog>
    <dialog className={`modal glass glass-text ${modal && modal !== 'rules' ? `${modal}-dialog` : ''}`} data-refract ref={dialog} onCancel={event => { if (clearingCache) event.preventDefault(); else setModal(null); }} onClose={() => setModal(null)} aria-labelledby="modal-title" aria-describedby={modal === 'sync' ? 'sync-dialog-description' : undefined}>
      <div className="modal-header">
        <div>
          <h2 id="modal-title">{modalLabels[modal ?? 'rules']}</h2>
          {modal === 'sync' && <p id="sync-dialog-description">选择同一统计期间的同步文件。</p>}
        </div>
        <button className="icon-button" aria-label="关闭弹层" disabled={clearingCache} onClick={() => setModal(null)}><Icon name="close"/></button>
      </div>
      {modal === 'collect' ? <CollectionPanel onFiles={() => { setModal('sync'); void remote.refresh(); }}/> :
        modal === 'settings' ? <CalculatorSettings config={config} defaults={defaultCalculatorConfig} onCancel={() => setModal(null)} onSave={next => {
        setConfig(next);
        setStatus('配置已保存，统计结果已更新');
        setModal(null);
      }}/> : <div className="modal-body" hidden={modal === 'sync'}>{modal === 'upload' ? <>
        {hasSyncFiles && <label className="period-confirm"><input type="checkbox" checked={localPeriodConfirmed} disabled={busy} onChange={event => setLocalPeriodConfirmed(event.target.checked)}/><span>本地文件统计期间为 {period}</span></label>}
        <div className={`upload-dropzone ${dragActive ? 'is-dragging' : ''}`} onDragEnter={event => { event.preventDefault(); dragDepth.current += 1; setDragActive(true); }} onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragActive(false); }} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); dragDepth.current = 0; setDragActive(false); void importFiles(event.dataTransfer.files); }}>
          <Icon name="upload" size={34}/>
          <h3>{dragActive ? '松开以导入' : '拖拽文件到这里'}</h3>
          <button ref={chooseButton} className="button primary" disabled={busy || (hasSyncFiles && !localPeriodConfirmed)} onClick={() => fileInput.current?.click()}>{busy ? '正在读取…' : '选择文件…'}</button>
          <input hidden ref={fileInput} type="file" accept=".xlsx" multiple disabled={busy} aria-label="Excel 文件" onChange={event => { if (event.target.files) void importFiles(event.target.files); }}/>
        </div>
        {errors.length > 0 && <div className="error-message" role="alert">{errors.map(error => <p key={error}>{displayText(error)}</p>)}</div>}
        {!!uploads.length && <><div className="file-list-header"><h3>已导入 {uploads.length} 个文件</h3><button className="button ghost destructive" disabled={busy} onClick={reset}>清空</button></div><div className="file-list" aria-label="已上传文件">{uploads.map(upload => <div className="file-row" key={upload.id}><Icon name="file"/><div className="file-info"><p className="file-name" title={displayText(upload.name)}>{displayText(upload.name)}</p><p className="file-meta">{displayText(upload.sourceLabel)} / {upload.sources.reduce((sum, source) => sum + source.rows.length, 0)} 条明细</p></div><button className="icon-button" disabled={busy} aria-label={`移除 ${displayText(upload.name)}`} onClick={() => { setUploads(uploads.filter(item => item.id !== upload.id)); setStatus('文件已移除，结果已更新'); }}><Icon name="close" size={16}/></button></div>)}</div></>}
      </> : modal === 'clear' ? <>
        <p>将清除全部采集文件、任务进度和当前导入数据，并重置计算结果。</p>
        <p>原始 Excel、已下载文件和 Chrome 连接设置会保留。</p>
        {clearError && <div className="error-message" role="alert">{displayText(clearError)}</div>}
      </> : <div className="rule-cards">
        <section className="rule-card">
          <div className="rule-card-head">
            <span className="rule-index">1</span>
            <h3>归属与过滤</h3>
          </div>
          <ul className="rule-points">
            <li>优先匹配标题中的<strong>颜文字</strong>，未命中时再按<strong>完整姓名</strong>兜底；同一拍剪的变体自动合并。</li>
            <li>未命中或同时命中多人时记为<strong>「未映射」</strong>，不计入达标统计。</li>
            <li>标题含 <code className="rule-code">๑&gt;ᴗO๑</code> 或 <code className="rule-code">⁃ ⩊ ⁃</code>（含空格变体）时不参与计算。</li>
          </ul>
        </section>

        <section className="rule-card">
          <div className="rule-card-head">
            <span className="rule-index">2</span>
            <h3>跨平台合并口径</h3>
          </div>
          <ul className="rule-points">
            <li>同统计期间内，标题去除首尾空白后<strong>完全一致</strong>的视频合并为一条（保留话题与标点）。</li>
            <li>千川同标题<strong>消耗、展现分别求和</strong>（含推商品与推直播间明细）；多文件共享同一来源只算一次。</li>
            <li>最终展现取较大值：<code className="rule-code">max(千川展现合计, 抖店最高观看)</code>，抖店不相加、独有视频照常计入。</li>
          </ul>
        </section>

        <section className="rule-card">
          <div className="rule-card-head">
            <span className="rule-index">3</span>
            <h3>入档与目标统计</h3>
          </div>
          <ul className="rule-points">
            <li>消耗 <strong>≥ {number(spendBands[0].min)} 元</strong>、展现 <strong>≥ 2 万次</strong> 起入档，区间左闭右开（含下限、不含上限），每条视频只计一档。</li>
            <li>低于最低档的视频单独计入「未入档」；文件列表支持同账户同期间覆盖更新。</li>
            <li>文件名中的时间仅为导出时间，不作为统计期间；消耗门槛与目标条数可在<strong>配置中心</strong>调整。</li>
          </ul>
        </section>
      </div>}</div>}
      {modal === 'sync' && <SyncFiles remote={remote} uploads={uploads} onBusy={setSyncBusy} onImport={next => { setUploads(next); setStatus('同步文件已加入，计算结果已更新'); setModal(null); }}/>}
      {modal === 'clear' && <div className="modal-footer"><button ref={cancelClearButton} className="button ghost" disabled={clearingCache} onClick={() => setModal(null)}>取消</button><button className="button danger" disabled={clearingCache} onClick={() => void clearCache()}>{clearingCache ? '正在清除…' : '确认清除'}</button></div>}
      {modal === 'rules' && <div className="modal-footer"><button className="button primary" onClick={() => setModal(null)}>知道了</button></div>}
    </dialog>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App/>);
