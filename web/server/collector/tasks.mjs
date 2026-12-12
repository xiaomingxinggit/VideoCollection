import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CollectorError } from './errors.mjs';

const targets = {
  qianchuan: ['chikoku女鞋旗舰店-6', 'chikoku鞋类旗舰店', 'chikoku女鞋旗舰店', 'chikoku官方旗舰店'],
  compass: ['chikoku鞋类旗舰店', 'chikoku女鞋旗舰店', 'chikoku官方旗舰店'],
};
const sources = ['all', 'qianchuan', 'compass'];
const completeMessage = '采集完成，已保存到文件列表。';

function targetList({ source, selection }) {
  if (selection !== 'all') return [{ source, target: selection === 'current' ? '' : selection }];
  const stages = source === 'all' ? ['qianchuan', 'compass'] : [source];
  return stages.flatMap(stage => targets[stage].map(target => ({ source: stage, target })));
}

const conflict = message => new CollectorError(message, 409);
const invalid = () => new CollectorError('采集参数无效，请检查平台、账户和日期。');
const only = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).every(key => keys.includes(key));
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !value.startsWith('0000') && new Date(value + 'T00:00:00Z').toJSON()?.slice(0, 10) === value;
const safeMessage = error => error instanceof CollectorError ? error.message : '采集未完成，请检查 Chrome 登录、页面和本地存储后继续。';

function validate({ source, selection, period }) {
  if (!sources.includes(source) || (source === 'all' ? selection !== 'all' : !['all', 'current', ...targets[source]].includes(selection))
    || !only(period, ['startDate', 'endDate']) || !validDate(period.startDate) || !validDate(period.endDate)
    || period.startDate > period.endDate) throw invalid();
}

async function loadJob(path, source) {
  let job;
  try { job = JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  validate(job);
  if (job.source !== source || !Array.isArray(job.completed) || job.completed.length > targetList(job).length
    || typeof job.id !== 'string') throw new CollectorError('采集进度文件无效，请检查本地数据目录。');
  if (job.completed.length === targetList(job).length) {
    job.phase = 'complete';
    job.message = completeMessage;
  } else if (job.phase !== 'paused') {
    job.phase = 'paused';
    job.message = '服务已重启，可从未完成的账户继续。';
  }
  return job;
}

export async function createCollector({ dataDir, settings, connect, collectTarget, save }) {
  const jobs = {};
  const path = source => join(dataDir, 'job-' + source + '.json');
  for (const source of sources) {
    const job = await loadJob(path(source), source);
    if (job) jobs[source] = job;
  }
  let operation;
  let closed = false;

  async function persist(job) {
    const file = path(job.source);
    await writeFile(file + '.tmp', JSON.stringify(job), { mode: 0o600 });
    await rename(file + '.tmp', file);
  }

  async function view() {
    const config = await settings.view();
    const visible = {};
    for (const [source, { id, selection, period, completed, phase, message }] of Object.entries(jobs)) {
      visible[source] = { id, source, selection, period, completed, phase, message };
    }
    return structuredClone({ settings: { profile: config.profile, hasToken: config.hasToken },
      targets, jobs: visible, active: operation?.name ?? null });
  }

  async function collectOne(session, job, { source, target }, signal, progress) {
    const { period } = job;
    let name;
    async function onIdentity(identity) {
      signal.throwIfAborted();
      if (!identity.name || (target && identity.name !== target) || !identity.shopId
        || (source === 'qianchuan' && !identity.accountId)) throw new CollectorError('账户或店铺身份不匹配，请重新确认。');
      const key = createHash('sha256').update(JSON.stringify([identity.name, identity.shopId, identity.accountId])).digest('hex');
      if (job.identity && job.identity !== key) throw new CollectorError('账户或店铺身份已变化，请切回原账户或重置任务。');
      name = identity.name;
      if (!job.identity) {
        job.identity = key;
        await persist(job);
      }
    }
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      const page = session.page;
      try {
        const snapshot = await collectTarget({ page, source, target, period, signal, progress, onIdentity, recovering: attempt > 0 });
        signal.throwIfAborted();
        if (!name || !snapshot?.complete || snapshot.source !== source || snapshot.startDate !== period.startDate
          || snapshot.endDate !== period.endDate) throw new CollectorError('账户身份或采集期间不符，请重新采集。');
        return { name, snapshot };
      } catch (error) {
        signal.throwIfAborted();
        if (source !== 'qianchuan') throw error;
        const detached = page.isClosed() || /Detached while handling command|Target (page|closed)|browser has been closed/i.test(error.message);
        if (!detached) throw error;
        if (attempt >= 2) throw new CollectorError('千川标签页反复断连，请检查 Chrome 后继续。');
        progress('千川连接中断，正在恢复并核验账户…');
        await session.recover();
        name = undefined;
      }
    }
  }

  async function run(job, signal) {
    let session;
    const progress = message => { if (!signal.aborted) job.message = message; };
    try {
      const config = await settings.read(signal);
      session = await connect(config, signal);
      const list = targetList(job);
      // Reuse this session for both stages. A resumed Compass stage needs no Qianchuan popup.
      if (list[job.completed.length]?.source === 'qianchuan') await session.enter(progress);
      while (job.completed.length < list.length) {
        const target = list[job.completed.length];
        progress('正在核验账户和店铺…');
        const { name, snapshot } = await collectOne(session, job, target, signal, progress);
        signal.throwIfAborted();
        // The atomic archive rename is the commit point. Only complete files count as progress.
        const { file } = await save({ schemaVersion: 1, snapshots: [snapshot] }, signal, name);
        job.completed.push({ source: target.source, name, fileId: file.id, revision: file.revision, rowCount: file.rowCount });
        delete job.identity;
        await persist(job);
      }
      job.phase = 'complete';
      job.message = completeMessage;
    } catch (error) {
      job.phase = 'paused';
      job.message = signal.aborted ? '已暂停，继续时会重新采集未完成的账户。' : safeMessage(error);
    } finally {
      await session?.close().catch(() => {});
      try { await persist(job); }
      catch { job.message = '无法保存采集进度，请检查本地存储。'; }
    }
  }

  function exclusive(name, action) {
    if (closed || operation) throw conflict('已有操作正在进行，请稍后重试。');
    const controller = new AbortController();
    const pending = Promise.resolve().then(() => action(controller.signal)).finally(() => { operation = undefined; });
    operation = { name, controller, pending };
    return pending;
  }

  async function removeJob(source) {
    await rm(path(source), { force: true });
    delete jobs[source];
  }

  async function command(action, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid();
    if (action === 'settings') {
      await exclusive('settings', signal => settings.patch(body, signal));
    } else if (action === 'test') {
      if (Object.keys(body).length) throw invalid();
      await exclusive('test', async signal => {
        const session = await connect(await settings.read(signal), signal);
        await session.close();
      });
    } else {
      const { source, id } = body;
      if (!sources.includes(source)) throw invalid();
      let job = jobs[source];
      if (action === 'start') {
        if (!only(body, ['source', 'selection', 'period'])) throw invalid();
        validate(body);
        if (job && job.phase !== 'complete') throw conflict('请先继续或重置已有任务。');
        job = { ...structuredClone(body), id: randomUUID(), completed: [] };
      } else {
        if (!only(body, ['source', 'id']) || !job || job.id !== id) throw conflict('任务已变化，请刷新状态。');
      }
      if (action === 'start' || action === 'resume') {
        if (action === 'resume' && job.phase !== 'paused') throw conflict('当前任务无法继续。');
        const ready = Promise.withResolvers();
        const pending = exclusive(source, async signal => {
          const next = { ...job, phase: 'running', message: '正在连接 Chrome，请在扩展中允许连接…' };
          await persist(next);
          jobs[source] = next;
          ready.resolve();
          await run(next, signal);
        });
        pending.catch(ready.reject);
        await ready.promise;
      } else if (action === 'pause') {
        if (operation?.name !== source || job.phase !== 'running') throw conflict('任务未在运行。');
        job.message = '正在暂停…';
        operation.controller.abort();
      } else if (action === 'reset') {
        await exclusive('reset', () => removeJob(source));
      } else throw invalid();
    }
    return view();
  }

  return {
    view, command,
    clear: clearRecords => exclusive('clear', async () => {
      for (const source of Object.keys(jobs)) await removeJob(source);
      return clearRecords();
    }),
    async close() {
      closed = true;
      operation?.controller.abort();
      await operation?.pending.catch(() => {});
    },
  };
}
