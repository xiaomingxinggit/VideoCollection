import React, { useEffect, useRef, useState } from 'react';
import { localRequest, syncRequest } from './sync';
import './collection.css';

const platforms = { all: '全部采集', qianchuan: '千川素材', compass: '罗盘自营视频' };
type Source = keyof typeof platforms;
type Platform = Exclude<Source, 'all'>;
type Period = { startDate: string; endDate: string };
type Job = {
  id: string;
  selection: string;
  phase: 'running' | 'paused' | 'complete';
  period: Period;
  message: string;
  completed: { source: Platform; name: string; fileId: string; rowCount: number }[];
};
type Status = {
  active: string | null;
  settings: { profile: string; hasToken: boolean };
  targets: Record<Platform, string[]>;
  jobs: Partial<Record<Source, Job>>;
};
type Action = 'settings' | 'test' | 'start' | 'pause' | 'resume' | 'reset';

function monthPeriod(previous = false): Period {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const { year, month, day } = Object.fromEntries(today.map(part => [part.type, Number(part.value)]));
  const endDate = new Date(Date.UTC(year, month - 1, previous ? 0 : day - 1)).toISOString().slice(0, 10);
  return { startDate: endDate.slice(0, 7) + '-01', endDate };
}

function useCollection() {
  const [state, setState] = useState<Status>();
  const [pending, setPending] = useState<Action>();
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const version = useRef(0);

  useEffect(() => {
    let timer: number;
    async function poll() {
      const id = ++version.current;
      let next: Status | undefined;
      try {
        next = await localRequest<Status>('collection');
        if (id === version.current) { setState(next); setOffline(false); }
      } catch {
        if (id === version.current) setOffline(true);
      }
      if (id === version.current) timer = window.setTimeout(poll, next?.active ? 850 : 4000);
    }
    if (!pending) void poll();
    return () => { version.current++; window.clearTimeout(timer); };
  }, [pending]);

  async function command(action: Action, payload: object = {}) {
    version.current++;
    setPending(action);
    setError('');
    try {
      const { token } = await syncRequest<{ token: string }>('connection');
      const next = await localRequest<Status>('collection/' + action, {
        method: 'POST', signal: AbortSignal.timeout(action === 'test' ? 90000 : 20000),
        headers: { 'Content-Type': 'application/json', 'X-Video-Collection-Token': token },
        body: JSON.stringify(payload),
      });
      setState(next);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败，请重试。');
      return false;
    } finally { setPending(undefined); }
  }

  return { state, command, pending, error, offline, setError };
}

export function ConnectionSettings() {
  const { state, pending, command, error, offline, setError } = useCollection();
  const [profileDraft, setProfileDraft] = useState<string>();
  const [token, setToken] = useState('');
  const [clearToken, setClearToken] = useState(false);
  const [feedback, setFeedback] = useState('');
  const problem = offline ? '本地服务未连接，正在重试…' : error;
  if (!state) return <div className="modal-body settings-body">
    {problem ? <p role="alert" className="error-message">{problem}</p> : <p role="status">正在读取连接设置…</p>}
  </div>;
  const { settings } = state;
  const profile = profileDraft ?? settings.profile;
  const busy = Boolean(offline || pending || state.active);
  const changed = profile !== settings.profile || Boolean(token.trim()) || clearToken;
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!changed || busy) return;
    setFeedback('');
    const key = token.trim();
    if (await command('settings', { profile: profile.trim(), ...(clearToken ? { clearToken } : key ? { token: key } : {}) })) {
      setToken('');
      setProfileDraft(undefined);
      setClearToken(false);
      setFeedback('连接设置已保存。');
    }
  }
  return <form className="settings-form" onSubmit={save} onChange={() => { setFeedback(''); setError(''); }}>
    <div className="modal-body settings-body">
      <div className="connection">
        <div className="collect-line">
          <strong>{settings.hasToken ? '自动配对' : '手动配对'}</strong>
          {!window.desktopTheme && <a href="https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm"
            target="_blank" rel="noopener noreferrer" title="在新标签页打开 Chrome 应用商店">
            安装 Playwright 扩展<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12 12 4M5 4h7v7"/></svg>
          </a>}
        </div>
        {!settings.hasToken && <p>登录抖店后，在 Playwright 扩展中允许连接。</p>}
        <label>Chrome 配置目录<input value={profile} onChange={event => setProfileDraft(event.target.value)} required placeholder="Default" disabled={busy}/></label>
        <label>扩展 Token（选填）<input type="password" autoComplete="new-password" value={token} placeholder={settings.hasToken ? '已加密保存，留空不变' : '粘贴扩展 Token 或完整配置行'} disabled={busy || clearToken} onChange={event => setToken(event.target.value)}/></label>
        <p>Token 仅在本机加密保存，用于自动配对。</p>
        {settings.hasToken && <label className="period-confirm"><input type="checkbox" disabled={busy} checked={clearToken} onChange={event => { setClearToken(event.target.checked); setToken(''); }}/>清除已保存的 Token</label>}
      </div>
      {problem && <p className="error-message" role="alert">{problem}</p>}
    </div>
    <div className="modal-footer settings-footer">
      <span role="status">{state.active ? '请等待当前操作完成' : changed ? '保存后生效' : feedback}</span>
      <div className="settings-actions">
        <button className="button secondary" type="button" disabled={busy || changed} onClick={async () => {
          setFeedback('');
          if (await command('test')) setFeedback('扩展连接成功。');
        }}>{pending === 'test' ? '等待扩展确认…' : '测试连接'}</button>
        <button className="button primary" type="submit" disabled={!changed || busy}>{pending === 'settings' ? '保存中…' : '保存设置'}</button>
      </div>
    </div>
  </form>;
}

function CollectionForm({ state, command, pending, offline, source, onFiles }: {
  state: Status;
  command: ReturnType<typeof useCollection>['command'];
  pending?: Action;
  offline: boolean;
  source: Source;
  onFiles: () => void;
}) {
  const job = state.jobs[source];
  const [selection, setSelection] = useState(job?.selection ?? 'all');
  const [period, setPeriod] = useState(() => job?.period ?? monthPeriod());
  const confirm = useRef<HTMLDialogElement>(null);
  const locked = job && job.phase !== 'complete';
  const busy = Boolean(pending || state.active || offline);
  const dates = locked ? job.period : period;
  const range = locked ? job.selection : selection;
  const invalid = !dates.startDate || !dates.endDate || dates.startDate > dates.endDate;
  const targets = source === 'all' ? [...state.targets.qianchuan, ...state.targets.compass] : state.targets[source];
  const completed = job?.completed.length ?? 0;
  const accountCount = state.targets.qianchuan.length;
  const shopCount = state.targets.compass.length;
  const total = job?.selection === 'all' ? targets.length : 1;
  const current = job?.selection === 'all' ? targets[job.completed.length] : job?.selection === 'current' ? '当前账户' : job?.selection;
  const control = { source, id: job?.id };
  const preset = (previous: boolean) => {
    const value = monthPeriod(previous);
    const unavailable = !previous && value.endDate === monthPeriod(true).endDate;
    const active = !unavailable && value.startDate === dates.startDate && value.endDate === dates.endDate;
    return <button className={active ? 'selected' : ''} aria-pressed={active} disabled={locked || busy || unavailable} onClick={() => setPeriod(value)}>{previous ? '上月' : '本月'}</button>;
  };

  return <>
    {source === 'all' ? <ol className="collection-stages" aria-label="采集顺序">
      <li aria-current={locked && completed < accountCount ? 'step' : undefined}>
        <span className="stage-index" aria-hidden="true">1</span>
        <strong>千川素材</strong>
        <span>{job && Math.min(completed, accountCount) + ' / '}{accountCount} 个账户</span>
      </li>
      <li aria-current={locked && completed >= accountCount ? 'step' : undefined}>
        <span className="stage-index" aria-hidden="true">2</span>
        <strong>罗盘自营视频</strong>
        <span>{job && Math.max(0, completed - accountCount) + ' / '}{shopCount} 家店铺</span>
      </li>
    </ol> : <label>采集范围
      <select disabled={locked || busy} value={range} onChange={event => setSelection(event.target.value)}>
        <option value="all">全部 {targets.length} {source === 'qianchuan' ? '个账户' : '家店铺'}</option>
        <option value="current">{source === 'qianchuan' ? '当前账户' : '当前店铺'}</option>
        {targets.map(name => <option key={name}>{name}</option>)}
      </select>
    </label>}
    <div className="collect-period">
      <div className="collect-line"><strong>统计期间</strong><span>北京时间</span>
        <div className="segmented" role="group" aria-label="日期预设">{preset(false)}{preset(true)}</div>
      </div>
      <div className="collect-grid">
        <label>开始日期<input disabled={locked || busy} type="date" required value={dates.startDate} onChange={event => setPeriod({ ...dates, startDate: event.target.value })}/></label>
        <label>结束日期<input disabled={locked || busy} type="date" required value={dates.endDate} onChange={event => setPeriod({ ...dates, endDate: event.target.value })}/></label>
      </div>
      {invalid && <p role="alert" className="error-message">请选择有效的起止日期，结束日期不能早于开始日期。</p>}
    </div>

    {job && <section className="collect-status" aria-label="任务进度">
      <div className="collect-line"><strong>{{ running: '采集中', paused: '已暂停', complete: '已完成' }[job.phase]} {job.completed.length}/{total}</strong>
        {locked && <span>{current}</span>}
        {job.completed.length > 0 && <a href={'/api/collection/' + source + '/' + job.id + '/download'} download>下载本批</a>}
      </div>
      <progress max={total} value={job.completed.length} aria-label="已完成账户数"/>
      <p role="status">{job.message}</p>
      {job.completed.length > 0 && <details><summary>已保存 {job.completed.length} 份文件</summary>
        {job.completed.map(item => <div className="collect-line" key={item.fileId}>
          <span>{source === 'all' && (item.source === 'qianchuan' ? '千川 ' : '罗盘 ')}{item.name}</span><a href={'/api/sync/files/' + item.fileId + '/download'} download>{item.rowCount} 条明细 下载</a>
        </div>)}
      </details>}
    </section>}
    {!job && source !== 'all' && <p className="collect-help">{source === 'qianchuan' ? '依次采集推直播间和推商品素材。' : '仅采集观看次数超过 2 万的自营视频。'}</p>}
    {state.active && state.active !== source && Object.hasOwn(platforms, state.active) && <p role="status">{platforms[state.active as Source]}正在采集，请切换平台查看进度。</p>}
    <div className="collect-line collect-actions">
      {job && <button className="button ghost destructive" disabled={busy} onClick={() => confirm.current?.showModal()}>重置任务</button>}
      <button className="button secondary" onClick={onFiles}>文件列表</button>
      {job?.phase === 'running'
        ? <button className="button primary" disabled={!!pending || offline || state.active !== source} onClick={() => void command('pause', control)}>暂停</button>
        : job?.phase === 'paused'
          ? <button className="button primary" disabled={busy} onClick={() => void command('resume', control)}>继续</button>
          : <button className="button primary" disabled={busy || invalid} onClick={() => void command('start', { source, selection, period })}>开始采集</button>}
    </div>
    <dialog className="collect-confirm" ref={confirm} aria-labelledby="reset-title" onCancel={event => event.stopPropagation()} onClose={event => event.stopPropagation()}>
      <h3 id="reset-title">重置{platforms[source]}任务？</h3><p>将清除本次进度和日期，已保存的文件仍可在文件列表中查看。</p>
      <div className="collect-line">
        <button className="button secondary" onClick={() => confirm.current?.close()}>取消</button>
        <button className="button danger" disabled={busy} onClick={async () => {
          confirm.current?.close();
          if (await command('reset', control)) { setPeriod(monthPeriod()); setSelection('all'); }
        }}>确认重置</button>
      </div>
    </dialog>
  </>;
}

export function CollectionPanel({ onFiles }: { onFiles: () => void }) {
  const { state, pending, command, error, offline, setError } = useCollection();
  const [picked, setPicked] = useState<Source>();
  const initial = useRef<Source | null>(null);
  if (state && !initial.current) {
    const sources = Object.keys(platforms) as Source[];
    initial.current = sources.find(key => key === state.active) ?? sources.find(key => state.jobs[key]?.phase === 'paused') ?? 'all';
  }
  const source = picked ?? initial.current ?? 'all';
  return <div className="modal-body collection-body">
    {state && <div className="segmented collect-platforms" role="group" aria-label="采集平台">
      {(Object.keys(platforms) as Source[]).map(key => <button key={key} className={source === key ? 'selected' : ''} disabled={!!pending}
        aria-pressed={source === key} onClick={() => { setPicked(key); setError(''); }}>{platforms[key]}</button>)}
    </div>}
    {offline ? <p className="error-message" role="alert">本地服务未连接，正在重试…</p> : error && <p role="alert" className="error-message">{error}</p>}
    {state ? <CollectionForm key={source} state={state} source={source} command={command} pending={pending} offline={offline} onFiles={onFiles}/>
      : !offline && <p role="status">正在读取任务…</p>}
  </div>;
}
