import React, { useCallback, useEffect, useRef, useState } from 'react';
import { detectMarker } from './domain';
import { combineImports, syncImport, syncRequest, syncSourceLabel, type ImportedFile, type SyncFileSummary, type SyncSnapshot } from './sync';

const syncTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
const filePeriod = (file: SyncFileSummary) => `${file.startDate}_${file.endDate}`;
const periodLabel = (period: string) => period.replace('_', ' 至 ');

export function useSyncFiles() {
  const [items, setItems] = useState<SyncFileSummary[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const request = useRef(0);
  const clearing = useRef(false);
  const refresh = useCallback(async () => {
    if (clearing.current) return;
    const version = ++request.current;
    setLoading(true);
    try {
      const result = await syncRequest<{ files: SyncFileSummary[] }>('files');
      if (version === request.current) { setItems(result.files); setError(''); }
    } catch (cause) {
      if (version === request.current) setError(cause instanceof Error ? cause.message : '读取失败，请重试。');
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, []);
  const clear = useCallback(async () => {
    if (clearing.current) return;
    clearing.current = true;
    request.current += 1;
    setLoading(true);
    try {
      const { token } = await syncRequest<{ token: string }>('connection');
      await syncRequest<{ cleared: number }>('files', {
        method: 'DELETE', headers: { 'X-Video-Collection-Token': token },
      });
      setItems([]);
      setError('');
    } finally {
      clearing.current = false;
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 10000);
    const focus = () => { void refresh(); };
    window.addEventListener('focus', focus);
    return () => { request.current++; window.clearInterval(timer); window.removeEventListener('focus', focus); };
  }, [refresh]);
  return { items, error, loading, refresh, clear };
}

export function SyncFiles({ remote, uploads, onImport, onBusy }: {
  remote: ReturnType<typeof useSyncFiles>;
  uploads: ImportedFile[];
  onImport: (files: ImportedFile[]) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [selection, setSelection] = useState({ period: '', defaultSelected: true, overrides: {} as Record<string, boolean> });
  const selectAll = useRef<HTMLInputElement>(null);
  const [confirmedPeriod, setConfirmedPeriod] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const uploadedSources = uploads.flatMap(file => file.sources);
  const currentPeriod = uploadedSources.find(source => source.period)?.period;
  const periods = [...new Set(remote.items.map(filePeriod))].sort((a, b) => b.slice(-10).localeCompare(a.slice(-10)) || b.localeCompare(a));
  const period = periods.find(item => item === selection.period)
    ?? periods.find(item => item === currentPeriod) ?? periods[0] ?? '';
  const files = remote.items.filter(file => filePeriod(file) === period);
  const activeSelection = selection.period === period ? selection : { period, defaultSelected: true, overrides: {} };
  const isSelected = (file: SyncFileSummary) => activeSelection.overrides[file.id] ?? activeSelection.defaultSelected;
  const selectedFiles = files.filter(isSelected);
  const allSelected = files.length > 0 && selectedFiles.length === files.length;
  const periodConflict = !!period && uploadedSources.some(source => source.period && source.period !== period);
  const needsConfirmation = selectedFiles.length > 0 && !periodConflict && uploadedSources.some(source => !source.period);
  const confirmed = !!period && confirmedPeriod === period;
  const canImport = !busy && !remote.error && selectedFiles.length > 0 && !periodConflict && (!needsConfirmation || confirmed);
  const message = remote.error || error;
  useEffect(() => {
    if (period !== selection.period) {
      setSelection({ period, defaultSelected: true, overrides: {} });
      setConfirmedPeriod('');
      setError('');
    }
  }, [period, selection.period]);
  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = selectedFiles.length > 0 && !allSelected;
  }, [selectedFiles.length, allSelected]);

  function changeSelection(next: typeof selection) {
    setSelection(next);
    setConfirmedPeriod('');
    setError('');
  }

  async function addFiles() {
    if (!canImport) return;
    setBusy(true); onBusy(true); setError('');
    try {
      const incoming = await Promise.all(selectedFiles.map(async item => {
        const data = await syncRequest<{ file: SyncFileSummary; snapshots: SyncSnapshot[] }>(`files/${encodeURIComponent(item.id)}`);
        return syncImport(data.file, data.snapshots, detectMarker);
      }));
      const next = combineImports(uploads, incoming, confirmed);
      if (active.current) onImport(next);
    } catch (cause) {
      if (active.current) setError(cause instanceof Error ? cause.message : '加入计算失败，请重试。');
    } finally {
      if (active.current) setBusy(false);
      onBusy(false);
    }
  }

  return <>
    <div className="sync-controls">
      <div className="sync-toolbar">
        {period && <div className="sync-period">
          {periods.length > 1 ? <>
            <label htmlFor="sync-period">统计期间</label>
            <select id="sync-period" value={period} disabled={busy} onChange={event => changeSelection({ period: event.target.value, defaultSelected: true, overrides: {} })}>
              {periods.map(item => <option key={item} value={item}>{periodLabel(item)}</option>)}
            </select>
          </> : <><span>统计期间</span><strong>{periodLabel(period)}</strong></>}
        </div>}
        <button className="button ghost" disabled={remote.loading || busy} onClick={() => void remote.refresh()}>{remote.loading ? '正在刷新…' : '刷新'}</button>
      </div>
      {files.length > 0 && <label className="sync-select-all">
        <input ref={selectAll} type="checkbox" checked={allSelected} disabled={busy} onChange={event => changeSelection({ period, defaultSelected: event.target.checked, overrides: {} })}/>
        <span>全选</span>
      </label>}
    </div>
    <div className="modal-body sync-body">
      {!files.length && !remote.error && <div className="sync-empty" role="status">
        <p>{remote.loading ? '正在读取文件…' : '还没有采集文件'}</p>
        {!remote.loading && <span>在“数据采集”中选择平台和日期，完成后文件会出现在这里。</span>}
      </div>}
      {files.length > 0 && <ul className="sync-file-list" aria-label="本期间的同步文件">{files.map(file => {
        const upload = uploads.find(item => item.id === `sync:${file.id}`);
        const shopName = (file.accountName || file.shopName || '店铺未识别').replaceAll('\u00b7', ' ');
        const fileName = file.name.replaceAll('\u00b7', ' ');
        const source = syncSourceLabel(file.source);
        return <li key={file.id} className={isSelected(file) ? 'is-selected' : ''}>
          <label className="sync-file-choice">
            <input type="checkbox" checked={isSelected(file)} disabled={busy} onChange={event => changeSelection({ ...activeSelection, overrides: { ...activeSelection.overrides, [file.id]: event.target.checked } })}/>
            <span className="sync-file-info">
              <span className="sync-file-heading">
                <span className="sync-file-name" title={fileName}>{shopName}</span>
                <span className="sync-source" data-source={file.source}>{source}</span>
                {upload && <small>{upload.revision === file.revision ? '已加入' : '可更新'}</small>}
              </span>
              <span className="sync-file-meta">
                <span>{file.rowCount.toLocaleString('zh-CN')} 条明细</span>
                <time dateTime={file.receivedAt}>保存于 {syncTime.format(new Date(file.receivedAt))}</time>
              </span>
            </span>
          </label>
          <a className="button ghost sync-download" href={`/api/sync/files/${encodeURIComponent(file.id)}/download`} download={file.name} aria-label={`下载 ${fileName}`}>下载</a>
        </li>;
      })}</ul>}
    </div>
    <div className="sync-footer">
      {message && <p className="error-message" role="alert">{message.replaceAll('\u00b7', ' ')}</p>}
      {periodConflict && currentPeriod && <p className="notice info" role="status">当前计算的统计期间为 {periodLabel(currentPeriod)}。要加入本期间的文件，请先清空当前计算，可在“上传文件”中操作。</p>}
      {needsConfirmation && <label className="period-confirm">
        <input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmedPeriod(event.target.checked ? period : '')}/>
        <span>本地文件也属于 {periodLabel(period)}</span>
      </label>}
      <div className="modal-footer">
        <span role="status">已选 <strong>{selectedFiles.length}</strong> / {files.length} 个文件</span>
        <button className="button primary" disabled={!canImport} onClick={() => void addFiles()}>{busy ? '正在读取…' : '加入计算'}</button>
      </div>
    </div>
  </>;
}
