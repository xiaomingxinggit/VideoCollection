import React, { useCallback, useEffect, useRef, useState } from 'react';
import { detectMarker } from './domain';
import { combineImports, syncImport, syncRequest, syncSourceLabel, type ImportedFile, type SyncFileSummary, type SyncSnapshot } from './sync';

export function useSyncFiles() {
  const [items, setItems] = useState<SyncFileSummary[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const request = useRef(0);
  const refresh = useCallback(async () => {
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
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 10000);
    const focus = () => { void refresh(); };
    window.addEventListener('focus', focus);
    return () => { request.current++; window.clearInterval(timer); window.removeEventListener('focus', focus); };
  }, [refresh]);
  return { items, error, loading, refresh };
}

export function SyncFiles({ remote, uploads, onImport, onBusy }: {
  remote: ReturnType<typeof useSyncFiles>;
  uploads: ImportedFile[];
  onImport: (files: ImportedFile[]) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [defaultSelected, setDefaultSelected] = useState(true);
  const [selection, setSelection] = useState<Record<string, boolean>>({});
  const selectAll = useRef<HTMLInputElement>(null);
  const [confirmedPeriod, setConfirmedPeriod] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const files = remote.items;
  const hasUnknownPeriod = uploads.some(file => file.sources.some(source => !source.period));
  const isImported = (file: SyncFileSummary) => uploads.some(upload => upload.id === `sync:${file.id}` && upload.revision === file.revision);
  const isSelected = (file: SyncFileSummary) => selection[file.id] ?? defaultSelected;
  const selectedFiles = files.filter(isSelected);
  const allSelected = files.length > 0 && selectedFiles.length === files.length;
  const selectedPeriods = [...new Set(selectedFiles.map(file => `${file.startDate}_${file.endDate}`))];
  const activePeriod = selectedPeriods.length === 1 ? selectedPeriods[0] : '';
  const confirmed = !!activePeriod && confirmedPeriod === activePeriod;
  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = selectedFiles.length > 0 && !allSelected;
  }, [selectedFiles.length, allSelected]);

  async function addFiles() {
    if (busy || !selectedFiles.length) return;
    if (selectedPeriods.length > 1) {
      setError('所选文件的统计期间不同，请取消勾选其他期间的文件。');
      return;
    }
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
    <div className="modal-body sync-body">
      <div className="sync-toolbar">
        <label className="sync-select-all"><input ref={selectAll} type="checkbox" checked={allSelected} disabled={busy || !files.length} onChange={event => { setDefaultSelected(event.target.checked); setSelection({}); setConfirmedPeriod(''); setError(''); }}/><span>全选</span></label>
        <button className="button ghost" disabled={remote.loading || busy} onClick={() => void remote.refresh()}>{remote.loading ? '正在刷新…' : '刷新'}</button>
      </div>
      {(remote.error || error) && <p className="error-message" role="alert">{remote.error || error}</p>}
      {!remote.items.length && !remote.error && <div className="sync-empty"><p>{remote.loading ? '正在读取文件…' : '还没有文件'}</p>{!remote.loading && <span>采集完成后，在油猴面板点击“同步”。</span>}</div>}
      <ul className="sync-file-list" aria-label="文件列表">{files.map(file => {
        const imported = isImported(file);
        const updated = !imported && uploads.some(upload => upload.id === `sync:${file.id}`);
        return <li key={file.id} className={isSelected(file) ? 'is-selected' : ''}>
          <label className="sync-file-choice"><input type="checkbox" checked={isSelected(file)} disabled={busy} onChange={event => { const checked = event.target.checked; setSelection(current => ({ ...current, [file.id]: checked })); setConfirmedPeriod(''); setError(''); }}/><span className="sync-file-info"><span className="sync-file-name" title={file.name}>{file.shopName || '店铺未识别'}{imported && <small>已加入</small>}{updated && <small>可更新</small>}</span><span className="sync-file-meta">{file.startDate} 至 {file.endDate}</span><span className="sync-file-meta">{syncSourceLabel(file.source)} {file.rowCount.toLocaleString('zh-CN')} 条明细</span><time className="sync-file-meta" dateTime={file.receivedAt}>同步于 {new Date(file.receivedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })}</time></span></label>
          <a className="button ghost sync-download" href={`/api/sync/files/${encodeURIComponent(file.id)}/download`} download={file.name} aria-label={`下载 ${file.name}`}>下载</a>
        </li>;
      })}</ul>
      {hasUnknownPeriod && activePeriod && <label className="period-confirm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmedPeriod(event.target.checked ? activePeriod : '')}/><span>确认已上传的本地文件也属于 {activePeriod.replace('_', ' 至 ')}</span></label>}
    </div>
    <div className="modal-footer"><span role="status">已选 {selectedFiles.length} 个文件</span><button className="button primary" disabled={busy || !!remote.error || !selectedFiles.length || (hasUnknownPeriod && !!activePeriod && !confirmed)} onClick={() => void addFiles()}>{busy ? '正在读取…' : '加入计算'}</button></div>
  </>;
}
