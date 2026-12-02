import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { compute, parseUpload, SPEND_BANDS, IMPRESSION_BANDS, type Platform } from './domain';
import { calculationSources, combineImports, syncedWorkbook, type ImportedFile } from './sync';
import { SyncFiles, useSyncFiles } from './SyncFiles';
import { mountGlass } from './glass';
import { useTheme } from './theme';
import './styles.css';

const number = (value: number) => value.toLocaleString('zh-CN', { maximumFractionDigits: 0 });
const money = (value: number) => value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const platformName = (platform: Platform) => platform === 'qianchuan' ? '千川' : '抖店';
const editorNames: Record<string, string> = {
  '^w^': '宛亭',
  '++ / ＋＋': '佳佳',
  ww: '彦如',
  "⸝⸝'ᜊ'⸝⸝": '思旋',
  '0v0': '小孔',
  '^^': '欣宇',
  ':)': '甜甜',
  '<3 / < 3': '小妤',
};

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
    close: <path d="m6 6 12 12M6 18 18 6"/>,
    shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="m8 12 3 3 5-6"/></>,
    eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    video: <><rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h18m-5 5h5"/></>
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.file}</svg>;
}

function App() {
  const { theme, toggleTheme } = useTheme();
  const [uploads, setUploads] = useState<ImportedFile[]>([]);
  const files = useMemo(() => calculationSources(uploads), [uploads]);
  const remote = useSyncFiles();
  const [metric, setMetric] = useState<'spend' | 'impressions'>('spend');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'upload' | 'rules' | 'sync' | 'clear' | null>(null);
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
  const importLock = useRef(false);
  const dragDepth = useRef(0);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const cancelClearButton = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const result = useMemo(() => compute(files, { douyinDuplicate: 'max' }), [files]);
  const groups = result.groups;
  const videos = result.videos.filter(video => video.title.toLowerCase().includes(search.toLowerCase()));
  const bands = metric === 'spend' ? SPEND_BANDS : IMPRESSION_BANDS;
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
    }
    if (!modal && node?.open) node.close();
    dragDepth.current = 0;
    setDragActive(false);
    setLocalPeriodConfirmed(false);
  }, [modal]);
  useEffect(() => setPage(0), [search, files]);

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

  const groupLabel = (value: string) => value === '未分类' ? '未识别颜文字' : value;
  return <div className="app-shell">
    <main className="workspace">
      <header className="page-heading"><h1 className="page-title">视频条数计算</h1><div className="heading-actions"><button className="button secondary theme-toggle" aria-pressed={theme === 'dark'} onClick={toggleTheme}><Icon name="moon" size={17}/>夜间模式</button><button className="button ghost destructive" disabled={busy || syncBusy || clearingCache} onClick={() => { setClearError(''); setModal('clear'); }}>清除缓存</button><button className="button ghost" onClick={() => setModal('rules')}>计算规则</button><button className="button ghost" disabled={busy || syncBusy} onClick={() => { setModal('sync'); void remote.refresh(); }}>文件列表{remote.items.length > 0 && <span className="badge">{remote.items.length}</span>}</button><button className="button primary" disabled={syncBusy} onClick={() => setModal('upload')}><Icon name="upload" size={17}/>上传文件</button></div></header>
      {uploads.length > 0 && <p className="summary-status">已导入 {uploads.length} 个文件{hasBothPlatforms ? '，千川与抖店已合并' : `，当前仅有${platformName(files[0].platform)}数据`}</p>}
      <section className="results" aria-labelledby="summary-title">
        <div className="filter-bar glass glass-text" data-refract><div className="result-heading"><h2 id="summary-title">计算结果</h2><span className="period-label">{period}</span></div><div className="segmented" aria-label="统计指标"><button className={metric === 'spend' ? 'selected' : ''} aria-pressed={metric === 'spend'} onClick={() => setMetric('spend')}>消耗条数</button><button className={metric === 'impressions' ? 'selected' : ''} aria-pressed={metric === 'impressions'} onClick={() => setMetric('impressions')}>展现条数</button></div></div>
        <div className="panel"><div className="table-scroll" tabIndex={0} role="region" aria-label="梯度汇总表"><table className="summary-table"><thead><tr><th scope="col">拍剪人名</th><th scope="col" className="marker-cell">颜文字分类</th>{bands.map(band => <th key={band.min} scope="col">{band.label}<small>目标 {band.target} 条</small></th>)}<th scope="col">入档合计</th></tr></thead><tbody>{!files.length && <tr className="empty-table"><td colSpan={9}>添加文件后显示计算结果</td></tr>}{groups.map(group => {
          const counts = metric === 'spend' ? group.spendBands : group.impressionBands;
          return <tr key={group.marker}><th scope="row"><span className="group-name">{editorNames[group.marker] ?? '未映射'}</span></th><td className="marker-cell"><span className="group-cell"><span className="group-name">{groupLabel(group.marker)}</span></span></td>{counts.map((count, band) => <td key={band} className="count-cell"><span className={`count-main ${count >= bands[band].target ? 'achieved' : ''}`}>{count >= bands[band].target && <Icon name="check" size={13}/>} {count}</span></td>)}<td className="sum-number">{number(counts.reduce((sum, count) => sum + count, 0))}</td></tr>;
        })}</tbody>{files.length > 0 && <tfoot><tr className="total-row"><th scope="row" colSpan={2}>合计</th>{activeTotals.bandCounts.map((count, index) => <td key={index}>{number(count)}</td>)}<td>{number(activeTotals.bandCounts.reduce((sum, count) => sum + count, 0))}</td></tr></tfoot>}</table></div>{files.length > 0 && <div className="table-foot"><span><span className="legend-check"><Icon name="check" size={13}/></span>达到该档目标条数</span><span>低于{metric === 'spend' ? ' 1,000 元' : ' 2 万次'}未入档：{number(groups.reduce((sum, group) => sum + (metric === 'spend' ? group.belowSpend : group.belowImpressions), 0))} 条</span></div>}</div>
      </section>
      {files.length > 0 && <details className="disclosure"><summary>查看合并明细 <span>{result.videos.length} 条视频</span></summary><section className="panel" id="details"><div className="detail-toolbar"><span>{result.rawRowCount} 行明细{result.excludedRowCount > 0 && `，排除 ${result.excludedRowCount} 行后`}合并为 {result.videos.length} 条视频</span><label className="search-field"><Icon name="search" size={18}/><input aria-label="搜索视频标题" placeholder="搜索视频标题" value={search} onChange={event => setSearch(event.target.value)}/></label></div><div className="table-scroll" tabIndex={0} role="region" aria-label="合并视频明细表"><table className="detail-table"><thead><tr><th scope="col">视频标题 / 分类</th><th scope="col">千川消耗（元）</th><th scope="col">千川展现合计</th><th scope="col">抖店观看最高值</th><th scope="col">最终展现</th><th scope="col">采用来源</th></tr></thead><tbody>{videos.slice(page * 8, page * 8 + 8).map(video => <tr key={video.title}><td className="title-cell"><details><summary title={video.title}>{video.title}</summary><div className="video-provenance"><p>{video.title}</p><p>千川 {video.qianchuanRows} 行 / 抖店 {video.douyinRows} 行</p>{video.sourceIds.map(id => <p key={id}>{files.find(file => file.id === id)?.name}</p>)}</div></details><span className="source-chip">{groupLabel(video.marker)}</span></td><td>{money(video.spend)}</td><td>{video.qianchuanRows ? number(video.qianchuanImpressions) : '—'}</td><td>{video.douyinRows ? number(video.douyinImpressions) : '—'}</td><td className="final-value">{number(video.impressions)}</td><td><span className={`metric-pill ${video.douyinImpressions > video.qianchuanImpressions ? 'green' : 'muted'}`}>{!video.qianchuanRows ? '抖店' : !video.douyinRows ? '千川' : video.exposureSource === 'equal' ? '两者相同' : platformName(video.exposureSource)}</span></td></tr>)}</tbody></table></div>{!videos.length && <p className="no-results">{files.length ? '没有找到匹配的视频，请调整搜索或分类。' : '导入后可查看每条视频的合并结果。'}</p>}<div className="table-foot"><span>共 {number(videos.length)} 条{videos.length > 0 ? `，显示 ${page * 8 + 1}–${Math.min(page * 8 + 8, videos.length)} 条` : ''}</span><div className="pagination"><button className="button ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>上一页</button><button className="button ghost" disabled={(page + 1) * 8 >= videos.length} onClick={() => setPage(page + 1)}>下一页</button></div></div></section></details>}
      <span className="sr-only" role="status" aria-live="polite">{status}</span>
    </main>
    <dialog className={`modal glass glass-text ${modal === 'upload' ? 'upload-dialog' : modal === 'sync' ? 'sync-dialog' : modal === 'clear' ? 'clear-dialog' : ''}`} data-refract ref={dialog} onCancel={event => { if (clearingCache) event.preventDefault(); else setModal(null); }} onClose={() => setModal(null)} aria-labelledby="modal-title" aria-describedby={modal === 'sync' ? 'sync-dialog-description' : undefined}>
      <div className="modal-header">
        <div>
          <h2 id="modal-title">{modal === 'upload' ? '上传文件' : modal === 'sync' ? '文件列表' : modal === 'clear' ? '清除缓存' : '计算规则'}</h2>
          {modal === 'sync' && <p id="sync-dialog-description">选择同一统计期间的同步文件。</p>}
        </div>
        <button className="icon-button" aria-label="关闭弹层" disabled={clearingCache} onClick={() => setModal(null)}><Icon name="close"/></button>
      </div>
      <div className="modal-body" hidden={modal === 'sync'}>{modal === 'upload' ? <>
        {hasSyncFiles && <label className="period-confirm"><input type="checkbox" checked={localPeriodConfirmed} disabled={busy} onChange={event => setLocalPeriodConfirmed(event.target.checked)}/><span>本地文件统计期间为 {period}</span></label>}
        <div className={`upload-dropzone ${dragActive ? 'is-dragging' : ''}`} onDragEnter={event => { event.preventDefault(); dragDepth.current += 1; setDragActive(true); }} onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragActive(false); }} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); dragDepth.current = 0; setDragActive(false); void importFiles(event.dataTransfer.files); }}>
          <Icon name="upload" size={34}/>
          <h3>{dragActive ? '松开以导入' : '拖拽文件到这里'}</h3>
          <button ref={chooseButton} className="button primary" disabled={busy || (hasSyncFiles && !localPeriodConfirmed)} onClick={() => fileInput.current?.click()}>{busy ? '正在读取…' : '选择文件…'}</button>
          <input hidden ref={fileInput} type="file" accept=".xlsx" multiple disabled={busy} aria-label="Excel 文件" onChange={event => { if (event.target.files) void importFiles(event.target.files); }}/>
        </div>
        {errors.length > 0 && <div className="error-message" role="alert">{errors.map(error => <p key={error}>{error}</p>)}</div>}
        {!!uploads.length && <><div className="file-list-header"><h3>已导入 {uploads.length} 个文件</h3><button className="button ghost destructive" disabled={busy} onClick={reset}>清空</button></div><div className="file-list" aria-label="已上传文件">{uploads.map(upload => <div className="file-row" key={upload.id}><Icon name="file"/><div className="file-info"><p className="file-name" title={upload.name}>{upload.name}</p><p className="file-meta">{upload.sourceLabel} / {upload.sources.reduce((sum, source) => sum + source.rows.length, 0)} 条明细</p></div><button className="icon-button" disabled={busy} aria-label={`移除 ${upload.name}`} onClick={() => { setUploads(uploads.filter(item => item.id !== upload.id)); setStatus('文件已移除，结果已更新'); }}><Icon name="close" size={16}/></button></div>)}</div></>}
      </> : modal === 'clear' ? <>
        <p>将清除全部同步文件和当前导入数据，并重置计算结果。</p>
        <p>原始 Excel 和油猴采集数据会保留，可以重新导入或同步。</p>
        {clearError && <div className="error-message" role="alert">{clearError}</div>}
      </> : <div className="rule-list">{[
        ['颜文字分类', '按标题中的颜文字分类，汇总表首列显示对应的拍剪人名，未配置姓名的分类显示“未映射”。未识别或命中多个记号的标题单列“未分类”。全角 ＋＋ 与 ++、< 3 与 <3 归为同类。标题含 ๑>ᴗO๑ 或 ⁃ ⩊ ⁃（含空格变体）时不参与计算。'],
        ['跨账户与店铺合并', '所有文件在同一统计期间内合并。视频标题去除首尾空白后完全一致才合并，保留标题中的话题、标点与颜文字。'],
        ['千川先叠加', '同标题视频的消耗、展现次数分别求和，包含推商品与推直播间的素材明细。'],
        ['展现取较大值', '最终展现 = 千川同标题展现合计与抖店同标题最高观看次数中的较大值。抖店数据不相加；抖店独有视频也计入展现统计。'],
        ['每档只计一次', '消耗从 1,000 元起、展现从 2 万次起入档。区间含下限、不含上限；低于最低档的视频单独计数。目标条数来自提供的考核截图，暂不计算分数。'],
        ['文件列表', '在油猴面板点击同步后，可从文件列表加入计算。记录按统计期间保存；同账户同期间的重复同步更新原数据，多文件共享的同一来源只计算一次。'],
        ['使用明细数据', '自动识别千川、抖店和合并导出文件，只读取明细表。文件名时间是导出时间，不作为统计期间。请使用同一期间的无重叠导出，勿同时导入同一数据的单平台文件与合并文件。']
      ].map(([title, content], index) => <div className="rule-row" key={title}><span className="rule-index">{index + 1}</span><div className="rule-content"><h3>{title}</h3><p>{content}</p></div></div>)}</div>}</div>
      {modal === 'sync' && <SyncFiles remote={remote} uploads={uploads} onBusy={setSyncBusy} onImport={next => { setUploads(next); setStatus('同步文件已加入，计算结果已更新'); setModal(null); }}/>}
      {modal === 'clear' && <div className="modal-footer"><button ref={cancelClearButton} className="button ghost" disabled={clearingCache} onClick={() => setModal(null)}>取消</button><button className="button danger" disabled={clearingCache} onClick={() => void clearCache()}>{clearingCache ? '正在清除…' : '确认清除'}</button></div>}
      {modal === 'rules' && <div className="modal-footer"><button className="button primary" onClick={() => setModal(null)}>知道了</button></div>}
    </dialog>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App/>);
