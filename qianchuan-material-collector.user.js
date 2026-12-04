// ==UserScript==
// @name         视频数据统计
// @namespace    VideoCollection
// @version      1.8.7
// @description  自动切换指定千川账户与抖店，逐页采集视频数据，支持 Excel 导出与本地同步。
// @updateURL    https://raw.githubusercontent.com/xiaomingxinggit/VideoCollection/main/qianchuan-material-collector.user.js
// @downloadURL  https://raw.githubusercontent.com/xiaomingxinggit/VideoCollection/main/qianchuan-material-collector.user.js
//
// @match        https://qianchuan.jinritemai.com/*
// @match        https://compass.jinritemai.com/*
// @require      https://cdn.jsdelivr.net/npm/vue@3.5.46/dist/vue.global.prod.js#sha256-wuS4iOy7EseyT9Xov2VIPOqrc8N7eUAveWgCOXftPoE=
// @require      data:text/javascript;base64,Y29uc3QgX192Y0dsb2JhbCA9IGdsb2JhbFRoaXM7IGNvbnN0IF9fdmNQYWdlR2xvYmFsID0gdHlwZW9mIHVuc2FmZVdpbmRvdyA9PT0gJ29iamVjdCcgPyB1bnNhZmVXaW5kb3cgOiBfX3ZjR2xvYmFsOyBjb25zdCBfX3ZjSGFkVnVlID0gT2JqZWN0Lmhhc093bihfX3ZjR2xvYmFsLCAnVnVlJyk7IGNvbnN0IF9fdmNPbGRWdWUgPSBfX3ZjR2xvYmFsLlZ1ZTsgY29uc3QgX192Y0hhZEVsZW1lbnRQbHVzID0gT2JqZWN0Lmhhc093bihfX3ZjR2xvYmFsLCAnRWxlbWVudFBsdXMnKTsgY29uc3QgX192Y09sZEVsZW1lbnRQbHVzID0gX192Y0dsb2JhbC5FbGVtZW50UGx1czsgY29uc3QgX192Y0hhZFBhZ2VWdWUgPSBPYmplY3QuaGFzT3duKF9fdmNQYWdlR2xvYmFsLCAnVnVlJyk7IGNvbnN0IF9fdmNPbGRQYWdlVnVlID0gX192Y1BhZ2VHbG9iYWwuVnVlOyBjb25zdCBfX3ZjSGFkUGFnZUVsZW1lbnRQbHVzID0gT2JqZWN0Lmhhc093bihfX3ZjUGFnZUdsb2JhbCwgJ0VsZW1lbnRQbHVzJyk7IGNvbnN0IF9fdmNPbGRQYWdlRWxlbWVudFBsdXMgPSBfX3ZjUGFnZUdsb2JhbC5FbGVtZW50UGx1czsgX192Y0dsb2JhbC5WdWUgPSBWdWU7IF9fdmNQYWdlR2xvYmFsLlZ1ZSA9IFZ1ZTs=
// @require      https://cdn.jsdelivr.net/npm/element-plus@2.14.8/dist/index.full.min.js#sha256-D/7wpbpse4CCbLyQwzY2KGIjP5bvtkEHnzgXXJyOebI=
// @require      data:text/javascript;base64,Y29uc3QgRWxlbWVudFBsdXMgPSBfX3ZjR2xvYmFsLkVsZW1lbnRQbHVzOyBfX3ZjUGFnZUdsb2JhbC5FbGVtZW50UGx1cyA9IEVsZW1lbnRQbHVzOyBjb25zdCBfX3ZjUmVzdG9yZUZyYW1ld29ya0dsb2JhbHMgPSAoKSA9PiB7IGlmIChfX3ZjSGFkVnVlKSBfX3ZjR2xvYmFsLlZ1ZSA9IF9fdmNPbGRWdWU7IGVsc2UgZGVsZXRlIF9fdmNHbG9iYWwuVnVlOyBpZiAoX192Y0hhZEVsZW1lbnRQbHVzKSBfX3ZjR2xvYmFsLkVsZW1lbnRQbHVzID0gX192Y09sZEVsZW1lbnRQbHVzOyBlbHNlIGRlbGV0ZSBfX3ZjR2xvYmFsLkVsZW1lbnRQbHVzOyBpZiAoX192Y0hhZFBhZ2VWdWUpIF9fdmNQYWdlR2xvYmFsLlZ1ZSA9IF9fdmNPbGRQYWdlVnVlOyBlbHNlIGRlbGV0ZSBfX3ZjUGFnZUdsb2JhbC5WdWU7IGlmIChfX3ZjSGFkUGFnZUVsZW1lbnRQbHVzKSBfX3ZjUGFnZUdsb2JhbC5FbGVtZW50UGx1cyA9IF9fdmNPbGRQYWdlRWxlbWVudFBsdXM7IGVsc2UgZGVsZXRlIF9fdmNQYWdlR2xvYmFsLkVsZW1lbnRQbHVzOyB9Ow==
// @require      data:text/javascript;base64,Y29uc3QgX192Y1NoZWV0UGFnZUdsb2JhbCA9IHR5cGVvZiB1bnNhZmVXaW5kb3cgPT09ICdvYmplY3QnID8gdW5zYWZlV2luZG93IDogbnVsbDsgY29uc3QgX192Y0hhZFBhZ2VYbHN4ID0gISFfX3ZjU2hlZXRQYWdlR2xvYmFsICYmIE9iamVjdC5oYXNPd24oX192Y1NoZWV0UGFnZUdsb2JhbCwgJ1hMU1gnKTsgY29uc3QgX192Y09sZFBhZ2VYbHN4ID0gX192Y1NoZWV0UGFnZUdsb2JhbD8uWExTWDs=
// @require      https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.mini.min.js#sha256-DLNT+DDXKIOFSSyD0newWN3qxmTKUc8Tk6of0+K3CTk=
// @require      data:text/javascript;base64,aWYgKF9fdmNTaGVldFBhZ2VHbG9iYWwpIHsgaWYgKF9fdmNIYWRQYWdlWGxzeCkgX192Y1NoZWV0UGFnZUdsb2JhbC5YTFNYID0gX192Y09sZFBhZ2VYbHN4OyBlbHNlIGRlbGV0ZSBfX3ZjU2hlZXRQYWdlR2xvYmFsLlhMU1g7IH0=
// @resource     ELEMENT_PLUS_CSS https://cdn.jsdelivr.net/npm/element-plus@2.14.8/dist/index.css#sha256-9vVHqUarXedNRDZ6BVb0lN1jDGdZmtT2amrCAKhegKY=
// @resource     ELEMENT_PLUS_DARK_CSS https://cdn.jsdelivr.net/npm/element-plus@2.14.8/theme-chalk/dark/css-vars.css#sha256-KOclPpHatx0lmXDXwrIWdM7/op+kRvWWikCTMhUWFgA=
// @run-at       document-start
// @sandbox      raw
// @noframes
// @grant        GM_registerMenuCommand
// @grant        GM_getResourceText
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @grant        unsafeWindow
// ==/UserScript==

const videoCollectionWorkbook = (() => {
  'use strict';

  const schemaVersion = 1;
  const storageKeys = Object.freeze({
    qianchuan: 'video-collection:qianchuan:v1',
    compass: 'video-collection:compass:v1',
  });
  const labels = Object.freeze({ qianchuan: '千川素材', compass: '自营视频' });
  const countFormat = new Intl.NumberFormat('zh-CN');
  const maxPairAgeMs = 24 * 60 * 60 * 1000;
  const shopStorageKey = 'video-collection:shops:v1';
  const syncOrigin = 'http://127.0.0.1:4177';
  const pendingSync = new Map();

  function normalizeShop(shop) {
    if (!shop || !/^v1:[a-z0-9]+$/.test(shop.key) || typeof shop.name !== 'string') return null;
    return { key: shop.key, name: shop.name.trim() };
  }

  function shopNames() {
    try {
      const stored = typeof GM_getValue === 'function' ? GM_getValue(shopStorageKey, '{}') : '{}';
      const names = JSON.parse(stored);
      return names && typeof names === 'object' && !Array.isArray(names) ? names : {};
    } catch {
      return {};
    }
  }

  function shopIdentity(id) {
    if (typeof id !== 'string' || !id.trim()) return null;
    const key = scopeFingerprint(`shop:${id.trim()}`);
    const name = shopNames()[key];
    return { key, name: typeof name === 'string' ? name : '' };
  }

  function rememberShop(id, name) {
    const shop = shopIdentity(id);
    if (!shop || typeof name !== 'string' || !name.trim()) return null;
    shop.name = name.trim();
    try {
      const names = shopNames();
      if (names[shop.key] !== shop.name && typeof GM_setValue === 'function') {
        names[shop.key] = shop.name;
        GM_setValue(shopStorageKey, JSON.stringify(names));
      }
    } catch {
      // The current page can still show the verified name without cross-tab storage.
    }
    return shop;
  }

  function resolveShop(value) {
    const shop = normalizeShop(value);
    if (!shop || shop.name) return shop;
    const name = shopNames()[shop.key];
    return { ...shop, name: typeof name === 'string' ? name : '' };
  }

  function excelFilename(source, snapshot, downloadedAt) {
    const name = resolveShop(snapshot.shop)?.name || '店铺未识别';
    const safeName = Array.from(name.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '_'))
      .slice(0, 80).join('').replace(/[. ]+$/g, '') || '店铺未识别';
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(downloadedAt);
    const date = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const timestamp = `${date.year}-${date.month}-${date.day}_${date.hour}-${date.minute}-${date.second}`;
    return `${safeName}-${source}-${timestamp}.xlsx`;
  }

  function isDate(value) {
    const text = String(value);
    return /^\d{4}-\d{2}-\d{2}$/.test(text)
      && new Date(`${text}T00:00:00Z`).toJSON()?.slice(0, 10) === text;
  }

  function validRow(source, row) {
    if (!row || typeof row !== 'object') return false;
    if (source === 'qianchuan') {
      return typeof row.promotionType === 'string' && typeof row.materialId === 'string'
        && typeof row.title === 'string' && Number.isFinite(row.spendYuan) && row.spendYuan >= 0
        && Number.isSafeInteger(row.impressions) && row.impressions >= 0
        && (row.bucket === undefined || row.bucket === 'lowImpressions' || row.bucket === 'lowSpend');
    }
    return source === 'compass' && typeof row.title === 'string'
      && Number.isSafeInteger(row.watchCount) && row.watchCount >= 0;
  }

  function canonicalRows(source, rows) {
    if (!Array.isArray(rows)) return null;
    const safeRows = rows.map((row) => source === 'qianchuan' ? {
      promotionType: row?.promotionType,
      materialId: row?.materialId,
      title: row?.title,
      spendYuan: row?.spendYuan,
      impressions: row?.impressions,
      ...(row?.bucket === undefined ? {} : { bucket: row.bucket }),
    } : {
      title: row?.title,
      watchCount: row?.watchCount,
    });
    return safeRows.every((row) => validRow(source, row)) ? safeRows : null;
  }

  function scopeFingerprint(value) {
    let hash = 2166136261;
    for (const character of String(value)) {
      hash ^= character.codePointAt(0);
      hash = Math.imul(hash, 16777619);
    }
    return `v1:${(hash >>> 0).toString(36)}`;
  }

  function normalizeSnapshot(source, value) {
    if (!value || value.schemaVersion !== schemaVersion || value.source !== source
      || value.complete !== true || !isDate(value.startDate) || !isDate(value.endDate)
      || value.startDate > value.endDate || !/^v1:[a-z0-9]+$/.test(value.scope)
      || !Number.isFinite(Date.parse(value.collectedAt))
      || !Number.isSafeInteger(value.scanned) || value.scanned < 0
      || (value.shop != null && !normalizeShop(value.shop))
      || !Array.isArray(value.rows) || !value.rows.every((row) => validRow(source, row))) {
      return null;
    }
    return value;
  }

  function read(source) {
    const key = storageKeys[source];
    if (!key || typeof GM_getValue !== 'function') return null;
    try {
      const stored = GM_getValue(key, '');
      const value = typeof stored === 'string' ? JSON.parse(stored || 'null') : stored;
      return normalizeSnapshot(source, value);
    } catch {
      return null;
    }
  }

  function invalidate(source) {
    const key = storageKeys[source];
    if (!key || typeof GM_deleteValue !== 'function') return false;
    try {
      GM_deleteValue(key);
      return true;
    } catch {
      return false;
    }
  }

  function begin(source, scope, period) {
    if (!storageKeys[source] || typeof scope !== 'string' || !scope
      || !isDate(period?.startDate) || !isDate(period?.endDate)) return false;
    invalidate(source);
    return true;
  }

  function createSnapshot(source, snapshot) {
    const rows = canonicalRows(source, snapshot?.rows);
    if (!storageKeys[source] || !snapshot || typeof snapshot.scope !== 'string'
      || !snapshot.scope || !rows) return null;
    const value = {
      schemaVersion, source, complete: true,
      scope: scopeFingerprint(snapshot.scope),
      shop: resolveShop(snapshot.shop),
      startDate: snapshot.startDate,
      endDate: snapshot.endDate,
      collectedAt: new Date().toISOString(),
      scanned: Number.isSafeInteger(snapshot.scanned) && snapshot.scanned >= 0
        ? snapshot.scanned : rows.length,
      rows,
    };
    return normalizeSnapshot(source, value);
  }

  function copySnapshot(source, snapshot) {
    if (!storageKeys[source] || !normalizeSnapshot(source, snapshot)) return null;
    return {
      schemaVersion, source, complete: true,
      scope: snapshot.scope,
      shop: resolveShop(snapshot.shop),
      startDate: snapshot.startDate,
      endDate: snapshot.endDate,
      collectedAt: snapshot.collectedAt,
      scanned: snapshot.scanned,
      rows: canonicalRows(source, snapshot.rows),
    };
  }

  function save(source, snapshot) {
    const value = createSnapshot(source, snapshot);
    if (!value || typeof GM_setValue !== 'function') {
      invalidate(source);
      return false;
    }
    try {
      GM_setValue(storageKeys[source], JSON.stringify(value));
      return true;
    } catch {
      invalidate(source);
      return false;
    }
  }

  function periodText(snapshot) {
    return `${snapshot.startDate} 至 ${snapshot.endDate}`;
  }

  function statusItem(source, snapshot) {
    return snapshot ? {
      key: source,
      label: labels[source],
      state: 'done',
      text: `已采集 ${countFormat.format(snapshot.rows.length)} 条 ${periodText(snapshot)}`,
    } : {
      key: source,
      label: labels[source],
      state: 'waiting',
      text: '未采集',
    };
  }

  function summary(source) {
    const qianchuan = read('qianchuan');
    const compass = read('compass');
    const items = [statusItem('qianchuan', qianchuan), statusItem('compass', compass)];
    if (source) {
      const ready = Boolean(source === 'qianchuan' ? qianchuan : compass);
      return {
        ready,
        items,
        message: ready ? '本页采集完成，可以同步。' : '本页采集完成后可同步到计算页面。',
      };
    }
    const complete = Boolean(qianchuan && compass);
    const samePeriod = complete && qianchuan.startDate === compass.startDate
      && qianchuan.endDate === compass.endDate;
    const closeInTime = complete && Math.abs(
      Date.parse(qianchuan.collectedAt) - Date.parse(compass.collectedAt),
    ) <= maxPairAgeMs;
    const sameShop = complete && qianchuan.shop?.key && compass.shop?.key
      ? qianchuan.shop.key === compass.shop.key : null;
    const ready = complete && samePeriod && closeInTime && sameShop !== false;
    let message = '两个页面采集完成后可导出总 Excel。';
    if (sameShop === false) message = '两个页面采集的店铺不同，请切换到同一店铺后重新采集。';
    else if (complete && !samePeriod) message = '两个页面的采集日期不一致，请用相同日期重新采集。';
    else if (complete && !closeInTime) message = '两个页面的采集时间相隔超过 24 小时，请重新采集。';
    else if (ready) message = sameShop
      ? '同一店铺的两个页面已采集，可以导出总 Excel。'
      : '两个页面已采集，请确认属于同一店铺后导出。';
    return {
      qianchuan,
      compass,
      ready,
      samePeriod,
      shop: sameShop ? resolveShop(qianchuan.shop) : null,
      message,
      period: ready ? { startDate: qianchuan.startDate, endDate: qianchuan.endDate } : null,
      items,
    };
  }

  function setNumberFormat(sheet, column, rowCount, format) {
    for (let row = 1; row <= rowCount; row++) {
      const address = XLSX.utils.encode_cell({ r: row, c: column });
      if (sheet[address]) sheet[address].z = format;
    }
  }

  function appendQianchuanSheets(workbook, rows) {
    for (const [name, bucket] of [['千川素材', undefined], ['千川低展现', 'lowImpressions'], ['千川低消耗', 'lowSpend']]) {
      const detailRows = rows.filter((row) => row.bucket === bucket);
      const sheet = XLSX.utils.aoa_to_sheet([
        ['推广类型', '素材 ID', '素材名称', '消耗（元）', '展现（次）'],
        ...detailRows.map((row) => [row.promotionType, row.materialId, row.title, row.spendYuan, row.impressions]),
      ]);
      sheet['!cols'] = [{ wch: 12 }, { wch: 22 }, { wch: 48 }, { wch: 16 }, { wch: 16 }];
      sheet['!autofilter'] = { ref: sheet['!ref'] || 'A1:E1' };
      setNumberFormat(sheet, 3, detailRows.length, '#,##0.00');
      setNumberFormat(sheet, 4, detailRows.length, '#,##0');
      XLSX.utils.book_append_sheet(workbook, sheet, name);
    }
  }

  function appendCompassSheets(workbook, rows) {
    const compassRows = [
      ['标题', '观看次数'],
      ...rows.map((row) => [row.title, row.watchCount]),
    ];
    const compassSheet = XLSX.utils.aoa_to_sheet(compassRows);
    compassSheet['!cols'] = [{ wch: 58 }, { wch: 18 }];
    compassSheet['!autofilter'] = { ref: compassSheet['!ref'] || 'A1:B1' };
    setNumberFormat(compassSheet, 1, rows.length, '#,##0');
    XLSX.utils.book_append_sheet(workbook, compassSheet, '自营视频');
  }

  function createSingleWorkbook(appendSheets, rows) {
    if (typeof XLSX === 'undefined' || !XLSX?.utils) {
      throw new Error('Excel 组件未加载，请刷新页面后重试。');
    }
    const workbook = XLSX.utils.book_new();
    appendSheets(workbook, rows);
    return workbook;
  }

  function buildQianchuanWorkbook(snapshot) {
    return createSingleWorkbook(appendQianchuanSheets, snapshot.rows);
  }

  function buildCompassWorkbook(snapshot) {
    return createSingleWorkbook(appendCompassSheets, snapshot.rows);
  }

  function downloadQianchuan(snapshot) {
    const downloadedAt = new Date();
    const workbook = buildQianchuanWorkbook(snapshot);
    const filename = excelFilename('千川', snapshot, downloadedAt);
    XLSX.writeFileXLSX(workbook, filename, { compression: true });
    return filename;
  }

  function downloadCompass(snapshot) {
    const downloadedAt = new Date();
    const workbook = buildCompassWorkbook(snapshot);
    const filename = excelFilename('抖店', snapshot, downloadedAt);
    XLSX.writeFileXLSX(workbook, filename, { compression: true });
    return filename;
  }

  function buildWorkbook(state = summary()) {
    if (!state.ready) throw new Error(state.message);
    if (typeof XLSX === 'undefined' || !XLSX?.utils) {
      throw new Error('Excel 组件未加载，请刷新页面后重试。');
    }

    const workbook = XLSX.utils.book_new();
    appendQianchuanSheets(workbook, state.qianchuan.rows);
    appendCompassSheets(workbook, state.compass.rows);
    return workbook;
  }

  function downloadCombined() {
    const downloadedAt = new Date();
    const state = summary();
    const workbook = buildWorkbook(state);
    const filename = excelFilename('抖店+千川', { shop: state.shop }, downloadedAt);
    XLSX.writeFileXLSX(workbook, filename, { compression: true });
    return filename;
  }

  function requestSync(path, { method = 'GET', headers = {}, data } = {}) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') {
        reject(new Error('同步权限未启用，请更新油猴脚本后刷新页面。'));
        return;
      }
      let settled = false;
      let request;
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (error) reject(error);
        else resolve(value);
      };
      const timeoutError = () => new Error('同步超时，请确认本地服务已启动后重试。');
      const timer = setTimeout(() => {
        finish(timeoutError());
        request?.abort();
      }, 20000);
      try {
        request = GM_xmlhttpRequest({
          method, url: `${syncOrigin}${path}`, headers, data,
          anonymous: true, redirect: 'error', timeout: 20000,
          onload(response) {
            let result;
            try {
              result = JSON.parse(response.responseText);
            } catch {
              finish(new Error('本地服务返回了无效数据，请重新启动服务后重试。'));
              return;
            }
            if (response.status < 200 || response.status >= 300) {
              finish(new Error(typeof result?.error === 'string'
                ? result.error : `同步失败（${response.status}），请重试。`));
              return;
            }
            finish(null, result);
          },
          onerror: () => finish(new Error('无法连接本地服务，请打开计算程序后重试。')),
          ontimeout: () => finish(timeoutError()),
          onabort: () => finish(new Error('同步已中断，请重试。')),
        });
      } catch {
        finish(new Error('无法发送同步请求，请检查油猴的本地连接权限后重试。'));
      }
    });
  }

  async function syncSource(source) {
    const snapshot = read(source);
    if (!snapshot) throw new Error('本页采集完成后可同步到计算页面。');
    return syncSnapshot(source, snapshot);
  }

  async function syncSnapshot(source, snapshot) {
    const payload = copySnapshot(source, snapshot);
    if (!payload) throw new Error('采集结果无效，请重新采集。');
    const key = JSON.stringify(payload);
    if (pendingSync.has(key)) return pendingSync.get(key);
    const request = (async () => {
      const connection = await requestSync('/api/sync/connection');
      if (typeof connection?.token !== 'string' || !connection.token) {
        throw new Error('无法连接同步服务，请重新启动本地服务后重试。');
      }
      const result = await requestSync('/api/sync/files', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Video-Collection-Token': connection.token,
        },
        data: JSON.stringify({ schemaVersion, snapshots: [payload] }),
      });
      if (!result?.file?.id || !result.file.name) {
        throw new Error('未收到文件确认，请重试同步。');
      }
      return result.file;
    })();
    pendingSync.set(key, request);
    try {
      return await request;
    } finally {
      pendingSync.delete(key);
    }
  }

  async function downloadSnapshot(source, snapshot, accountName) {
    const value = copySnapshot(source, snapshot);
    if (!value) throw new Error('采集结果无效，请重新采集。');
    const hash = async (input) => Array.from(new Uint8Array(await crypto.subtle.digest(
      'SHA-256', new TextEncoder().encode(JSON.stringify(input)),
    )), (byte) => byte.toString(16).padStart(2, '0')).join('');
    const receivedAt = new Date().toISOString();
    const name = excelFilename(source === 'qianchuan' ? '千川' : '抖店',
      { shop: { key: value.shop?.key || scopeFingerprint(accountName), name: accountName } }, new Date(receivedAt));
    const { scope, startDate, endDate, collectedAt } = value;
    const file = {
      id: await hash([{ source, scope, startDate, endDate }]),
      revision: await hash([value]), name, source,
      shopName: value.shop?.name || accountName,
      startDate, endDate, receivedAt, rowCount: value.rows.length,
    };
    const workbook = source === 'qianchuan' ? buildQianchuanWorkbook(value) : buildCompassWorkbook(value);
    workbook.Custprops = {
      VideoCollectionSync: JSON.stringify({ schemaVersion, file,
        sources: [{ source, scope, startDate, endDate, collectedAt }],
      }).replace(/[\u007f-\uffff]/g, (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`),
    };
    XLSX.writeFileXLSX(workbook, name, { compression: true });
    return name;
  }

  function subscribe(callback) {
    if (typeof GM_addValueChangeListener !== 'function') return [];
    const listeners = [];
    for (const key of [...Object.values(storageKeys), shopStorageKey]) {
      try {
        listeners.push(GM_addValueChangeListener(key, callback));
      } catch {
        // Cross-tab status updates are optional when the manager does not support listeners.
      }
    }
    return listeners;
  }

  function unsubscribe(listeners) {
    if (typeof GM_removeValueChangeListener !== 'function') return;
    for (const listener of listeners ?? []) {
      try {
        GM_removeValueChangeListener(listener);
      } catch {
        // The listener may already have been removed by the userscript manager.
      }
    }
  }

  return {
    begin, buildCompassWorkbook, buildQianchuanWorkbook, buildWorkbook,
    downloadCombined, downloadCompass, downloadQianchuan, syncSource, invalidate, read, save, storageKeys,
    copySnapshot, createSnapshot, downloadSnapshot, syncSnapshot,
    rememberShop, resolveShop, shopIdentity, shopStorageKey, subscribe, summary, unsubscribe,
  };
})();

const videoCollectionAutomation = (() => {
  'use strict';

  const targets = Object.freeze({
    qianchuan: Object.freeze(['chikoku女鞋旗舰店-6', 'chikoku鞋类旗舰店', 'chikoku女鞋旗舰店', 'chikoku官方旗舰店']),
    compass: Object.freeze(['chikoku鞋类旗舰店', 'chikoku女鞋旗舰店', 'chikoku官方旗舰店']),
  });
  const activePhases = new Set(['switching', 'preparing', 'collecting']);
  const token = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

  function validPeriod(period) {
    return period && [period.startDate, period.endDate].every((date) => typeof date === 'string'
      && /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T00:00:00Z`).toJSON()?.slice(0, 10) === date)
      && period.startDate <= period.endDate;
  }

  function create(source, adapter) {
    if (!targets[source]) throw new Error('不支持的采集来源。');
    const names = targets[source];
    const key = `video-collection:automation:${source}:v1`;
    const ownerKey = `video-collection:automation-owner:${source}`;
    const leaseKey = `${key}:lease`;
    const documentId = token();
    let owner = '';
    let timer = null;
    let busy = false;
    let transfers = 0;
    let destroyed = false;
    let localError = '';
    let switchedTarget = '';
    let stoppedJobId = '';
    let storageListener;
    try {
      owner = sessionStorage.getItem(ownerKey) || token();
      sessionStorage.setItem(ownerKey, owner);
      stoppedJobId = sessionStorage.getItem(`${ownerKey}:stopped`) || '';
    } catch { owner = ''; }

    function read() {
      try {
        const value = JSON.parse(GM_getValue(key, 'null'));
        if (!value || value.version !== 1 || value.source !== source || !validPeriod(value.period)
          || typeof value.owner !== 'string' || typeof value.jobId !== 'string'
          || !Number.isInteger(value.index) || value.index < 0 || value.index > names.length
          || ![...activePhases, 'paused', 'complete'].includes(value.phase)
          || !Array.isArray(value.results) || value.results.length !== value.index) return null;
        const results = value.results.map((item, index) => ({
          name: item.name,
          snapshot: videoCollectionWorkbook.copySnapshot(source, item.snapshot),
        }));
        if (results.some((item, index) => item.name !== names[index] || !item.snapshot
          || item.snapshot.startDate !== value.period.startDate || item.snapshot.endDate !== value.period.endDate)) return null;
        return { version: 1, source, owner: value.owner, jobId: value.jobId,
          period: { startDate: value.period.startDate, endDate: value.period.endDate },
          index: value.index, phase: value.phase, error: typeof value.error === 'string' ? value.error : '',
          deadline: Number(value.deadline) || 0, results };
      } catch { return null; }
    }

    function persist(state) {
      GM_setValue(key, JSON.stringify(state));
      adapter.notify?.();
    }

    function lease() {
      try { return JSON.parse(GM_getValue(leaseKey, 'null')); } catch { return null; }
    }

    function acquireLease() {
      const held = lease();
      if (held && held.document !== documentId && held.expiresAt > Date.now()) return false;
      GM_setValue(leaseKey, JSON.stringify({ owner, document: documentId, expiresAt: Date.now() + 10000 }));
      return lease()?.document === documentId;
    }

    function releaseLease() {
      try {
        if (lease()?.document === documentId) GM_deleteValue(leaseKey);
      } catch { /* Expiry also releases a lease after navigation. */ }
    }

    function current(jobId) {
      const state = read();
      return !destroyed && !localError && state?.owner === owner && state.jobId === jobId && jobId !== stoppedJobId
        && activePhases.has(state.phase) ? state : null;
    }

    function schedule() {
      clearTimeout(timer);
      const state = read();
      if (!destroyed && !localError && state?.owner === owner && state.jobId !== stoppedJobId && activePhases.has(state.phase)) {
        timer = setTimeout(() => { void tick(); }, 500);
      }
    }

    function identityMatches(identity, name, scope) {
      return identity?.ready && identity.name === name && typeof identity.scope === 'string'
        && identity.scope && (scope === undefined || identity.scope === scope);
    }

    async function tick() {
      if (busy || destroyed || localError) return;
      let state = read();
      if (!state || state.owner !== owner || state.jobId === stoppedJobId || !activePhases.has(state.phase)) return;
      busy = true;
      let heartbeat;
      try {
        if (!acquireLease()) return;
        const renew = () => {
          try {
            if (!current(state.jobId)) {
              adapter.stop?.();
              return;
            }
            if (lease()?.document !== documentId) throw new Error('另一个页面已接管采集。');
            GM_setValue(leaseKey, JSON.stringify({ owner, document: documentId, expiresAt: Date.now() + 10000 }));
            heartbeat = setTimeout(renew, 3000);
          } catch {
            localError = '无法保持批量采集状态，已停止切换；请刷新页面后重试。';
            adapter.stop?.();
            adapter.notify?.();
          }
        };
        heartbeat = setTimeout(renew, 3000);
        if (state.index >= names.length) {
          persist({ ...state, phase: 'complete', error: '' });
          return;
        }
        if (!state.deadline) {
          state = { ...state, deadline: Date.now() + 60000 };
          persist(state);
        }
        if (adapter.ensurePage && !await adapter.ensurePage()) {
          if (Date.now() > state.deadline) throw new Error('等待采集页面超时，请检查登录状态后继续。');
          return;
        }
        state = current(state.jobId);
        if (!state) return;
        const name = names[state.index];
        const identity = adapter.currentIdentity();
        if (!identity?.ready) {
          await adapter.refreshIdentity?.();
          if (Date.now() > state.deadline && !adapter.currentIdentity()?.ready) throw new Error('等待账户身份超时，请检查登录状态后继续。');
          return;
        }
        if (!identityMatches(identity, name)) {
          if (state.deadline && Date.now() > state.deadline) throw new Error(`等待切换到“${name}”超时，请检查登录状态后继续。`);
          if (!state.deadline) {
            state = { ...state, phase: 'switching', deadline: Date.now() + 60000 };
            persist(state);
          }
          if (switchedTarget !== `${state.jobId}:${state.index}`) {
            const switched = await adapter.switchTo(name);
            if (switched !== false) switchedTarget = `${state.jobId}:${state.index}`;
          }
          return;
        }
        if (state.phase !== 'preparing' && state.phase !== 'collecting') {
          state = { ...state, phase: 'preparing', deadline: Date.now() + 60000 };
          persist(state);
        }
        if (!await adapter.prepare({ ...state.period })) {
          if (state.deadline && Date.now() > state.deadline) throw new Error('等待采集请求超时，请检查页面后继续。');
          return;
        }
        state = current(state.jobId);
        if (!state) return;
        if (!identityMatches(adapter.currentIdentity(), name, identity.scope)) throw new Error('账户已变化，已暂停批量采集。');
        persist({ ...state, phase: 'collecting', error: '' });
        const snapshot = await adapter.collect({ ...state.period });
        state = current(state.jobId);
        if (!state) return;
        if (!identityMatches(adapter.currentIdentity(), name, identity.scope)
          || snapshot?.scope !== identity.scope) throw new Error('账户已变化，当前结果未加入批量采集。');
        const archived = videoCollectionWorkbook.createSnapshot(source, snapshot);
        if (!archived || archived.startDate !== state.period.startDate || archived.endDate !== state.period.endDate) {
          throw new Error('当前账户未采集完成，请检查页面后继续。');
        }
        const index = state.index + 1;
        persist({ ...state, index, results: [...state.results, { name, snapshot: archived }],
          phase: index === names.length ? 'complete' : 'switching', deadline: 0, error: '' });
        switchedTarget = '';
      } catch (error) {
        const latest = state && current(state.jobId);
        if (latest) {
          const message = error instanceof Error ? error.message : '批量采集失败，请重试。';
          try { persist({ ...latest, phase: 'paused', error: message }); }
          catch { localError = '无法保存批量进度，已停止切换；请检查油猴存储后重试。'; }
          adapter.stop?.();
          adapter.notify?.();
        }
      } finally {
        clearTimeout(heartbeat);
        busy = false;
        const latest = read();
        if (!latest || !activePhases.has(latest.phase) || localError) releaseLease();
        schedule();
        adapter.notify?.();
      }
    }

    function start(period) {
      if (!validPeriod(period)) throw new Error('请选择有效的统计周期。');
      if (!owner || typeof GM_setValue !== 'function') throw new Error('无法保存批量进度，请检查油猴存储权限。');
      const previous = read();
      if (previous && activePhases.has(previous.phase) && previous.jobId !== stoppedJobId && !localError) {
        if (previous.owner !== owner) throw new Error('另一个页面正在批量采集，请先在该页面停止。');
        return;
      }
      if (busy) throw new Error('正在停止当前采集，请稍后继续。');
      const resume = previous && (previous.phase === 'paused' || previous.jobId === stoppedJobId || localError) && previous.index < names.length
        && previous.period.startDate === period.startDate && previous.period.endDate === period.endDate;
      localError = '';
      switchedTarget = '';
      const state = resume ? { ...previous, owner, jobId: token(), phase: 'switching', error: '', deadline: 0 } : {
        version: 1, source, owner, jobId: token(),
        period: { startDate: period.startDate, endDate: period.endDate },
        index: 0, phase: 'switching', error: '', deadline: 0, results: [],
      };
      persist(state);
      stoppedJobId = '';
      sessionStorage.removeItem(`${ownerKey}:stopped`);
      schedule();
    }

    function stop() {
      const state = read();
      clearTimeout(timer);
      if (state?.owner === owner && activePhases.has(state.phase)) {
        stoppedJobId = state.jobId;
        try { sessionStorage.setItem(`${ownerKey}:stopped`, stoppedJobId); } catch { /* Current document still stops. */ }
      }
      try {
        if (state && activePhases.has(state.phase)) persist({ ...state, phase: 'paused', error: '' });
      } catch {
        localError = '已在本页停止采集，但无法保存暂停状态；请检查油猴存储。';
      } finally {
        adapter.stop?.();
        releaseLease();
        adapter.notify?.();
      }
    }

    function clear() {
      const state = read();
      if (state && activePhases.has(state.phase) && !(state.owner === owner && state.jobId === stoppedJobId)) {
        throw new Error('请先停止自动采集，再清空自动化缓存。');
      }
      if (busy) throw new Error('正在停止当前采集，请稍后清空。');
      if (transfers) throw new Error('正在同步或导出，请完成后再清空。');
      const held = lease();
      if (held && held.document !== documentId && held.expiresAt > Date.now()) {
        throw new Error('另一个页面仍在处理自动采集，请停止后稍等再清空。');
      }
      try {
        if (held) GM_deleteValue(leaseKey);
        GM_deleteValue(key);
        if (GM_getValue(key, null) !== null) throw new Error('缓存未删除');
      } catch {
        throw new Error('无法清空自动化缓存，请检查油猴存储权限后重试。');
      }
      clearTimeout(timer);
      localError = '';
      switchedTarget = '';
      stoppedJobId = '';
      try { sessionStorage.removeItem(`${ownerKey}:stopped`); } catch { /* A missing queue cannot resume. */ }
      adapter.notify?.();
    }

    function view() {
      const state = read();
      let hasCache = Boolean(state || localError || stoppedJobId);
      try { hasCache ||= GM_getValue(key, null) !== null; } catch { hasCache = true; }
      const locallyStopped = state?.jobId === stoppedJobId;
      const active = Boolean(state && activePhases.has(state.phase) && !localError && !locallyStopped);
      const owned = !state || state.owner === owner;
      const index = state?.index || 0;
      const currentName = names[index] || '';
      const error = localError || state?.error || '';
      let status = '';
      if (active) status = owned ? `${state.phase === 'collecting' ? '采集' : state.phase === 'preparing' ? '准备' : '切换'} ${index + 1}/${names.length} ${currentName}` : '另一个页面正在批量采集';
      else if (state?.phase === 'complete') status = `已完成 ${names.length}/${names.length}`;
      else if (state?.phase === 'paused' || localError || locallyStopped) status = `已暂停 ${index}/${names.length}`;
      const phase = localError || locallyStopped ? 'paused' : state?.phase || 'idle';
      const items = names.map((name, targetIndex) => {
        if (targetIndex < index) return { name, state: 'done', label: '已完成' };
        if (targetIndex === index && active) return { name, state: 'active', label: phase === 'collecting' ? '采集中' : phase === 'preparing' ? '准备中' : '切换中' };
        if (targetIndex === index && phase === 'paused') return { name, state: 'paused', label: '已暂停' };
        return { name, state: 'waiting', label: '待采集' };
      });
      return { active, owned, busy: busy || transfers > 0, hasCache, index, total: names.length, currentName, completed: index,
        hasResults: index > 0, status, error, period: state?.period || null,
        phase, items };
    }

    async function transfer(action, emptyMessage) {
      const state = read();
      if (!state?.results.length) throw new Error(emptyMessage);
      const checkCurrent = () => {
        if (destroyed || read()?.jobId !== state.jobId) throw new Error('自动化缓存已变化，已停止后续同步或导出。');
      };
      const files = [];
      transfers += 1;
      try {
        adapter.notify?.();
        for (const item of state.results) {
          checkCurrent();
          files.push(await action(item));
          checkCurrent();
        }
        return files;
      } finally {
        transfers -= 1;
        adapter.notify?.();
      }
    }

    async function sync() {
      const files = await transfer(({ snapshot }) => videoCollectionWorkbook.syncSnapshot(source, snapshot), '批量采集完成后可同步。');
      return { name: `${files.length} 个文件`, files };
    }

    async function download() {
      return transfer(({ name, snapshot }) => videoCollectionWorkbook.downloadSnapshot(source, snapshot, name), '批量采集完成后可导出。');
    }

    function destroy() {
      destroyed = true;
      clearTimeout(timer);
      releaseLease();
      if (storageListener !== undefined && typeof GM_removeValueChangeListener === 'function') {
        try { GM_removeValueChangeListener(storageListener); } catch { /* The manager may have removed it already. */ }
        storageListener = undefined;
      }
    }

    if (typeof GM_addValueChangeListener === 'function') {
      try { storageListener = GM_addValueChangeListener(key, () => adapter.notify?.()); }
      catch { /* Local actions still refresh when cross-tab listeners are unavailable. */ }
    }
    if (typeof window.addEventListener === 'function') window.addEventListener('pagehide', destroy, { once: true });
    schedule();
    return { start, stop, clear, view, tick, sync, download, destroy };
  }

  return { create, targets };
})();

const videoCollectionLiquidUi = (() => {
  'use strict';

  const themeKey = 'video-collection-liquid-theme';
  // Older installs also saved the automatic bottom-right coordinates.
  const positionKeyPrefix = 'video-collection-liquid-position:v2';
  const edgeGap = 12;
  const snapDistance = 36;
  const liquidCss = `
    :host {
      font-family: "SF Pro Text", "SF Pro Display", "Segoe UI Variable", "PingFang SC",
        "Microsoft YaHei", sans-serif;
      font-size: 13px;
      line-height: 1.45;
    }

    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }

    .vc-shell {
      --vc-accent: #2563eb;
      --vc-accent-ink: #1e40af;
      --vc-accent-strong: #1d4ed8;
      --vc-accent-soft: rgb(37 99 235 / 10%);
      --vc-info-bg: #eaf1ff;
      --vc-primary-text: #fff;
      --vc-glass: rgb(255 255 255 / 82%);
      --vc-glass-strong: rgb(255 255 255 / 94%);
      --vc-opaque: #f8fafc;
      --vc-standard: rgb(255 255 255 / 78%);
      --vc-control: rgb(15 23 42 / 4.5%);
      --vc-control-hover: rgb(15 23 42 / 7%);
      --vc-border: rgb(255 255 255 / 92%);
      --vc-border-soft: rgb(15 23 42 / 8%);
      --vc-text: #0b1120;
      --vc-muted: #475569;
      --vc-success: #076047;
      --vc-success-bg: #e7f5ed;
      --vc-danger: #9f281f;
      --vc-danger-bg: #fff0ed;
      --vc-warning: #92400e;
      --vc-warning-bg: #fff4d9;
      --vc-shadow: 0 24px 60px rgb(15 23 42 / 14%), inset 0 1px 0 rgb(255 255 255 / 95%);
      --vc-card-shadow: none;
      --el-color-primary: var(--vc-accent);
      --el-color-primary-dark-2: var(--vc-accent-strong);
      --el-text-color-primary: var(--vc-text);
      --el-text-color-regular: var(--vc-text);
      --el-text-color-secondary: var(--vc-muted);
      --el-border-color: var(--vc-border-soft);
      --el-border-color-light: var(--vc-border-soft);
      --el-border-color-lighter: rgb(15 23 42 / 5%);
      --el-fill-color-blank: transparent;
      --el-fill-color-light: rgb(15 23 42 / 5%);
      --el-bg-color: var(--vc-standard);
      --el-bg-color-overlay: rgb(255 255 255 / 88%);
      color: var(--vc-text);
      color-scheme: light;
      font-family: inherit;
    }

    .vc-shell.dark {
      --vc-accent: #8bbdff;
      --vc-accent-ink: #8bbdff;
      --vc-accent-strong: #abcfff;
      --vc-accent-soft: rgb(139 189 255 / 14%);
      --vc-info-bg: #24394f;
      --vc-primary-text: #102034;
      --vc-glass: rgb(22 28 42 / 90%);
      --vc-glass-strong: #263244;
      --vc-opaque: #151b28;
      --vc-standard: rgb(255 255 255 / 5%);
      --vc-control: rgb(255 255 255 / 6%);
      --vc-control-hover: rgb(255 255 255 / 10%);
      --vc-border: rgb(255 255 255 / 14%);
      --vc-border-soft: rgb(255 255 255 / 8%);
      --vc-text: #f8fafc;
      --vc-muted: #b7c4d8;
      --vc-success: #83e3ba;
      --vc-success-bg: #183d32;
      --vc-danger: #ffb4ab;
      --vc-danger-bg: #4b2c30;
      --vc-warning: #fcd34d;
      --vc-warning-bg: #46381f;
      --vc-shadow: 0 28px 70px rgb(0 0 0 / 50%), inset 0 1px 0 rgb(255 255 255 / 10%);
      --vc-card-shadow: none;
      --el-bg-color-overlay: rgb(22 29 44 / 92%);
      color-scheme: dark;
    }

    .vc-launcher,
    .vc-panel {
      --vc-floating-gap: 20px;
      position: fixed;
      z-index: 2147483600;
      right: var(--vc-floating-gap);
    }

    .vc-launcher {
      top: clamp(
        var(--vc-floating-gap),
        200px,
        calc(100dvh - var(--vc-floating-gap) - 220px)
      );
    }

    .vc-shell .vc-launcher.el-button {
      min-height: 44px;
      padding: 0 18px;
      color: var(--vc-text);
      background: var(--vc-glass);
      border: 0.5px solid var(--vc-border);
      border-radius: 999px;
      box-shadow: var(--vc-shadow);
      backdrop-filter: blur(26px) saturate(210%) brightness(1.05);
      -webkit-backdrop-filter: blur(26px) saturate(210%) brightness(1.05);
      font-weight: 700;
      letter-spacing: .01em;
      overflow: hidden;
      cursor: grab;
      touch-action: none;
      transition: transform 100ms ease-out, box-shadow 220ms ease, background 220ms ease;
    }

    .vc-shell .vc-launcher.el-button:hover {
      color: var(--vc-text);
      background: var(--vc-glass-strong);
      transform: translateY(-2px);
    }

    .vc-shell .vc-launcher.el-button:active {
      transform: scale(.97);
    }

    .vc-panel {
      display: flex;
      flex-direction: column;
      top: var(--vc-floating-gap);
      width: min(420px, calc(100vw - 40px));
      max-height: calc(100dvh - 2 * var(--vc-floating-gap));
      overflow: hidden;
      isolation: isolate;
      background: var(--vc-glass);
      border: 0.5px solid var(--vc-border);
      border-radius: 22px;
      box-shadow: var(--vc-shadow);
      backdrop-filter: blur(26px) saturate(180%);
      -webkit-backdrop-filter: blur(26px) saturate(180%);
    }

    .vc-shell.dark .vc-panel,
    .vc-shell.dark .vc-launcher.el-button {
      backdrop-filter: blur(28px) saturate(200%);
      -webkit-backdrop-filter: blur(28px) saturate(200%);
    }

    .vc-refraction {
      position: absolute;
      z-index: -2;
      inset: -30% -20% auto auto;
      width: 330px;
      aspect-ratio: 1;
      background:
        radial-gradient(circle at 32% 36%, rgb(255 212 104 / 26%), transparent 38%),
        radial-gradient(circle at 66% 58%, rgb(58 166 255 / 26%), transparent 46%);
      filter: blur(18px);
      opacity: .72;
      pointer-events: none;
      transform: rotate(-14deg);
    }

    .dark .vc-refraction {
      background:
        radial-gradient(circle at 32% 36%, rgb(70 157 255 / 22%), transparent 38%),
        radial-gradient(circle at 65% 58%, rgb(52 229 201 / 12%), transparent 46%);
      opacity: .52;
    }

    .vc-header {
      display: flex;
      flex: 0 0 auto;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 18px 18px 12px;
      cursor: grab;
      touch-action: none;
      user-select: none;
    }

    .vc-launcher.is-dragging,
    .vc-launcher.is-dragging:hover,
    .vc-panel.is-dragging {
      cursor: grabbing;
      transform: none;
      transition: none;
    }

    .vc-panel.is-dragging .vc-header { cursor: grabbing; }

    .vc-title-wrap {
      display: grid;
      grid-template-columns: auto 1fr;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }

    .vc-title-mark {
      width: 4px;
      height: 18px;
      background: var(--vc-accent);
      border-radius: 4px;
    }

    .vc-heading-copy { min-width: 0; }
    .vc-shop-name { margin: 3px 0 0; overflow: hidden; color: var(--vc-muted); font-size: 12px; line-height: 1.4; text-overflow: ellipsis; white-space: nowrap; }

    .vc-header h2 {
      margin: 0;
      overflow: hidden;
      font-size: 16px;
      font-weight: 700;
      line-height: 1.3;
      letter-spacing: -.01em;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .vc-header-actions {
      display: flex;
      flex: 0 0 auto;
      align-items: center;
      gap: 6px;
    }

    .vc-shell .vc-close.el-button,
    .vc-shell .vc-theme-toggle.el-button {
      flex: 0 0 auto;
      width: 32px;
      height: 32px;
      min-height: 32px;
      margin-left: 0;
      padding: 0;
      color: var(--vc-muted);
      background: var(--vc-glass-strong);
      border: 1px solid var(--vc-border-soft);
      font-size: 16px;
      font-weight: 400;
    }

    .vc-panel-body {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-height: 0;
      padding: 0 18px 12px;
      overflow: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: var(--vc-border-soft) transparent;
    }

    .vc-panel-body > * { flex-shrink: 0; }

    .vc-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      padding: 9px 12px;
      border-radius: 14px;
      transition: background 0.2s ease, color 0.2s ease;
    }

    .vc-banner.waiting {
      background: var(--vc-warning-bg);
      color: var(--vc-warning);
    }

    .vc-banner.ready,
    .vc-banner.done {
      background: var(--vc-success-bg);
      color: var(--vc-success);
    }

    .vc-banner.collecting {
      background: var(--vc-info-bg);
      color: var(--vc-accent-ink);
    }

    .vc-banner-dot {
      position: relative;
      flex-shrink: 0;
      width: 7px;
      height: 7px;
      background: currentColor;
      border-radius: 50%;
    }

    .vc-banner.waiting .vc-banner-dot::after,
    .vc-banner.collecting .vc-banner-dot::after {
      content: "";
      position: absolute;
      inset: -3px;
      border: 1.5px solid currentColor;
      border-radius: 50%;
      opacity: .55;
      animation: vc-ping 1.6s cubic-bezier(0, 0, .2, 1) infinite;
    }

    @keyframes vc-ping {
      75%, 100% { transform: scale(1.85); opacity: 0; }
    }

    .vc-banner-main { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .vc-banner-title { font-size: 12px; font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
    .vc-status-notes { display: grid; gap: 5px; min-width: 0; }
    .vc-status-notes p { margin: 0; font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
    .vc-banner-desc, .vc-banner-note { color: var(--vc-muted); }
    .vc-feedback-error { color: var(--vc-danger); }
    .vc-feedback-message { color: var(--vc-success); }
    .vc-source-progress { display: flex; flex-wrap: wrap; gap: 5px 10px; color: var(--vc-muted); font-size: 12px; }
    .vc-source-progress [data-state="done"], .vc-source-progress [data-state="ready"] { color: var(--vc-success); }
    .vc-source-progress [data-state="active"] { color: var(--vc-accent-ink); }

    .vc-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; padding: 3px; border: 1px solid var(--vc-border-soft); border-radius: 999px; background: var(--vc-control); }
    .vc-tab { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 5px; min-width: 0; min-height: 34px; padding: 7px 10px; border: 0; border-radius: 999px; color: var(--vc-muted); background: transparent; font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; transition: background 150ms ease, transform 100ms ease; }
    .vc-tab[aria-selected="true"] { color: var(--vc-text); background: var(--vc-glass-strong); font-weight: 600; box-shadow: 0 2px 6px rgb(15 23 42 / 8%); }
    .vc-tab:active:not(:disabled) { transform: scale(.97); }
    .vc-tab:disabled { opacity: .55; cursor: not-allowed; }
    .vc-tab-count { font-size: 12px; font-variant-numeric: tabular-nums; }
    .vc-tab-stage { height: 260px; min-height: 0; }
    .vc-tab-panel { display: flex; flex-direction: column; gap: 12px; height: 100%; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--vc-border-soft) transparent; }
    .vc-tab-panel > .vc-card { flex: 0 0 auto; }

    .vc-card {
      background: var(--vc-standard);
      border: 1px solid var(--vc-border-soft);
      border-radius: 14px;
      padding: 12px 14px;
      box-shadow: var(--vc-card-shadow);
    }

    .vc-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 10px;
    }

    .vc-card-title {
      color: var(--vc-text);
      font-size: 13px;
      font-weight: 600;
    }

    .vc-card-hint {
      color: var(--vc-muted);
      font-size: 11.5px;
      letter-spacing: .01em;
      text-align: right;
    }

    .vc-automation-head, .vc-automation-actions, .vc-confirm-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }

    .vc-tab-panel > .vc-automation-card { display: flex; flex-direction: column; gap: 8px; flex: 1 1 auto; min-height: 0; overflow: auto; }
    .vc-automation-card > :not(.vc-target-list) { flex-shrink: 0; }
    .vc-automation-head { justify-content: space-between; }
    .vc-automation-count { margin: 3px 0 0; color: var(--vc-muted); font-size: 12px; font-variant-numeric: tabular-nums; }
    .vc-automation-period { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; margin: 0; color: var(--vc-muted); font-size: 12px; font-variant-numeric: tabular-nums; }
    .vc-edit-period { min-height: 28px; padding: 3px 6px; border: 0; border-radius: 6px; color: var(--vc-accent-ink); background: transparent; font: inherit; cursor: pointer; }
    .vc-edit-period:hover:not(:disabled) { background: var(--vc-accent-soft); }
    .vc-edit-period:disabled { color: var(--vc-muted); opacity: .55; cursor: not-allowed; }
    .vc-automation-status { margin: 0; font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
    .vc-automation-status[role="alert"] { color: var(--vc-danger); }
    .vc-target-list { display: flex; flex-direction: column; gap: 6px; flex: 1 1 auto; min-height: 58px; margin: 0; padding: 0 2px 0 0; overflow-y: auto; overscroll-behavior: contain; list-style: none; scrollbar-width: thin; scrollbar-color: var(--vc-border-soft) transparent; }
    .vc-target-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex: 0 0 auto; min-width: 0; padding: 7px 10px; border-radius: 10px; background: var(--vc-control); font-size: 12px; }
    .vc-target-name { min-width: 0; overflow-wrap: anywhere; }
    .vc-target-state { display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto; color: var(--vc-muted); font-weight: 600; }
    .vc-target-item[data-state="done"] .vc-target-state { color: var(--vc-success); }
    .vc-target-item[data-state="active"] .vc-target-state { color: var(--vc-accent-ink); }
    .vc-target-item[data-state="paused"] .vc-target-state { color: var(--vc-warning); }
    .vc-target-item[data-state="error"] .vc-target-state { color: var(--vc-danger); }
    .vc-automation-actions { width: 100%; gap: 6px; }
    .vc-automation-confirm { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; width: 100%; min-height: 44px; padding: 6px 8px; border-radius: 12px; background: var(--vc-danger-bg); }
    .vc-automation-confirm p { flex: 1 1 160px; margin: 0; color: var(--vc-danger); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
    .vc-confirm-actions { flex: 0 0 auto; margin-left: auto; gap: 6px; }

    .vc-preset-pills {
      display: flex;
      flex-wrap: wrap;
      margin-left: auto;
      gap: 5px;
    }

    .vc-date-card-head { flex-wrap: wrap; }
    .vc-date-card-head .vc-card-title { white-space: nowrap; }

    .vc-preset-pill {
      min-height: 24px;
      padding: 4px 11px;
      white-space: nowrap;
      color: var(--vc-muted);
      background: var(--vc-control);
      border: 1px solid transparent;
      border-radius: 999px;
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 100ms ease-out, background 160ms ease, color 160ms ease;
    }

    .vc-preset-pill:hover:not(:disabled) {
      color: var(--vc-text);
      background: var(--vc-glass-strong);
    }

    .vc-preset-pill:active:not(:disabled) { transform: scale(.96); }

    .vc-preset-pill.active {
      color: var(--vc-accent-ink);
      background: var(--vc-glass-strong);
      border-color: var(--vc-border-soft);
      box-shadow: 0 1px 4px rgb(37 99 235 / 12%);
    }

    .vc-preset-pill:disabled { opacity: .55; cursor: not-allowed; }

    .vc-shell .el-button {
      --el-button-text-color: var(--vc-text);
      --el-button-bg-color: var(--vc-glass-strong);
      --el-button-border-color: var(--vc-border-soft);
      --el-button-hover-text-color: var(--vc-text);
      --el-button-hover-bg-color: var(--vc-control-hover);
      --el-button-hover-border-color: var(--vc-border);
      --el-button-disabled-text-color: var(--vc-muted);
      --el-button-disabled-bg-color: var(--vc-control);
      --el-button-disabled-border-color: var(--vc-border-soft);
      min-height: 36px;
      padding-inline: 14px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      transition: transform 100ms ease-out, background 160ms ease, opacity 160ms ease;
    }

    .vc-shell .el-button:not(.is-disabled):active { transform: scale(.97); }

    .vc-shell .el-button--primary {
      --el-button-text-color: var(--vc-primary-text);
      --el-button-bg-color: var(--vc-accent);
      --el-button-border-color: transparent;
      --el-button-hover-text-color: var(--vc-primary-text);
      --el-button-hover-bg-color: var(--vc-accent-strong);
      --el-button-hover-border-color: transparent;
      color: var(--vc-primary-text);
      background: var(--vc-accent);
      box-shadow: 0 4px 12px rgb(37 99 235 / 26%);
    }

    .vc-shell .el-button--primary:hover:not(.is-disabled) { background: var(--vc-accent-strong); }
    .vc-shell .el-button--danger {
      --el-button-text-color: var(--vc-primary-text);
      --el-button-bg-color: var(--vc-danger);
      --el-button-border-color: transparent;
      --el-button-hover-text-color: var(--vc-primary-text);
      --el-button-hover-bg-color: var(--vc-danger);
      --el-button-hover-border-color: transparent;
      color: var(--vc-primary-text);
      background: var(--vc-danger);
    }
    .vc-shell .vc-automation-clear.el-button { color: var(--vc-muted); background: transparent; border-color: transparent; box-shadow: none; }
    .vc-shell .vc-automation-clear.el-button:hover:not(.is-disabled) { color: var(--vc-danger); background: var(--vc-danger-bg); }
    .vc-shell .vc-theme-toggle.el-button[aria-pressed="true"] { color: var(--vc-accent); }

    .vc-shell .el-button--primary.is-disabled,
    .vc-shell .el-button--primary.is-disabled:hover,
    .vc-shell .el-button--danger.is-disabled,
    .vc-shell .el-button--danger.is-disabled:hover {
      color: var(--vc-muted);
      background: var(--vc-control);
      border-color: var(--vc-border-soft);
      box-shadow: none;
      opacity: .85;
    }

    .vc-date-range {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      background: var(--vc-control);
      border: 1px solid var(--vc-border-soft);
      border-radius: 13px;
    }

    .vc-date-range:focus-within {
      border-color: var(--vc-accent);
      box-shadow: 0 0 0 3px var(--vc-accent-soft);
    }

    .vc-date-input {
      width: 100%;
      min-width: 0;
      height: 26px;
      padding: 0;
      color: var(--vc-text);
      background: transparent;
      border: none;
      font: inherit;
      font-size: 12.5px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      outline: none;
    }

    .vc-date-input:disabled { opacity: .56; }
    .dark .vc-date-input::-webkit-calendar-picker-indicator { filter: invert(1); opacity: .75; }
    .vc-date-sep { color: var(--vc-muted); font-size: 12px; }

    .vc-shell :is(button, input):focus-visible { outline: 2px solid var(--vc-accent); outline-offset: 2px; }

    .vc-state-dot {
      display: inline-block;
      flex: 0 0 auto;
      width: 6px;
      height: 6px;
      background: currentColor;
      border-radius: 50%;
    }

    .vc-source-progress > span { display: inline-flex; align-items: center; gap: 5px; }
    .vc-workbook-inline { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }

    .vc-workbook-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-width: 0;
      padding: 2px 7px;
      background: var(--vc-glass-strong);
      border-radius: 999px;
      font-size: 11px;
    }

    .vc-workbook-name {
      font-weight: 500;
      color: var(--vc-text);
    }

    .vc-workbook-state {
      color: var(--vc-muted);
      font-weight: 600;
      white-space: nowrap;
    }

    .vc-workbook-item[data-state="done"] .vc-workbook-state { color: var(--vc-success); }
    .vc-workbook-item[data-state="active"] .vc-workbook-state { color: var(--vc-accent-ink); }

    .vc-filter-list {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      justify-content: flex-end;
      color: var(--vc-muted);
      font-size: 11.5px;
      overflow-wrap: anywhere;
    }

    .vc-kpi-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .vc-kpi-box {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 4px 6px;
      min-width: 0;
      padding: 10px 12px;
      background: var(--vc-control);
      border-radius: 10px;
    }

    .vc-kpi-label {
      color: var(--vc-muted);
      font-size: 11.5px;
      letter-spacing: .01em;
    }

    .vc-kpi-value {
      color: var(--vc-text);
      font-size: 18px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -.02em;
      line-height: 1.2;
    }

    .vc-kpi-box.highlight .vc-kpi-value { color: var(--vc-accent-ink); }

    .vc-kpi-unit {
      margin-left: 2px;
      color: var(--vc-muted);
      font-size: 12px;
      font-weight: 500;
    }

    .vc-progress-track {
      height: 5px;
      margin-top: 10px;
      overflow: hidden;
      background: var(--vc-control);
      border-radius: 999px;
    }

    .vc-progress-fill {
      height: 100%;
      background: var(--vc-accent);
      border-radius: 999px;
      transition: width 250ms ease;
    }

    .vc-footer {
      display: flex;
      flex: 0 0 auto;
      align-items: center;
      gap: 8px;
      min-height: 76px;
      padding: 8px 18px 18px;
    }

    .vc-footer .el-button {
      flex: 1;
      min-width: 0;
      margin-left: 0 !important;
      padding-inline: 10px;
      font-size: 12.5px;
    }

    .vc-footer .el-button--primary {
      flex: 1;
      font-size: 13px;
    }

    .vc-automation-footer .el-button { flex: 1 1 auto; min-height: 32px; padding-inline: 11px; font-size: 12px; }
    .vc-confirm-actions .el-button { flex: 0 0 auto; }

    .vc-panel-enter-active,
    .vc-panel-leave-active { transition: opacity 200ms ease, transform 240ms cubic-bezier(.2, .8, .2, 1); }
    .vc-panel-enter-from,
    .vc-panel-leave-to { opacity: 0; transform: translateY(12px) scale(.975); }
    .vc-launcher-enter-active,
    .vc-launcher-leave-active { transition: opacity 160ms ease, transform 180ms ease; }
    .vc-launcher-enter-from,
    .vc-launcher-leave-to { opacity: 0; transform: translateY(6px) scale(.94); }

    @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
      .vc-panel, .vc-shell .vc-launcher.el-button { background: var(--vc-opaque); }
      .vc-refraction { display: none; }
    }

    @media (max-width: 560px) {
      .vc-launcher, .vc-panel { --vc-floating-gap: 12px; }
      .vc-panel { width: min(420px, calc(100vw - 24px)); }
      .vc-panel-body { padding-inline: 12px; }
      .vc-header { padding-inline: 14px 12px; }
      .vc-footer { padding-inline: 12px; }
    }

    @media (max-width: 380px) {
      .vc-banner { padding-inline: 10px; }
      .vc-card { padding-inline: 10px; }
      .vc-date-range { gap: 5px; padding-inline: 6px; }
      .vc-date-input { font-size: 12px; }
      .vc-preset-pill { padding-inline: 9px; }
      .vc-kpi-box { padding-inline: 9px; }
      .vc-tab-stage { height: 280px; }
    }

    @media (max-height: 640px) {
      .vc-header { padding-block: 10px 7px; }
      .vc-panel { --vc-floating-gap: 12px; }
      .vc-panel-body { gap: 8px; padding-bottom: 8px; }
      .vc-footer { min-height: 64px; padding-block: 6px 10px; }
    }

    @media (prefers-reduced-motion: reduce) {
      .vc-shell *, .vc-shell *::before, .vc-shell *::after {
        scroll-behavior: auto !important;
        animation-duration: .01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: .01ms !important;
      }
    }

    @media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
      .vc-shell { --vc-glass-strong: #fff; --vc-standard: #fff; }
      .vc-shell.dark { --vc-glass-strong: #263244; --vc-standard: #1f2838; }
      .vc-panel, .vc-shell .vc-launcher.el-button {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        background: var(--vc-opaque);
      }
      .vc-refraction { display: none; }
    }

    @media (prefers-contrast: more) {
      .vc-shell {
        --vc-muted: #334155;
        --vc-border: rgb(15 23 42 / 28%);
        --vc-border-soft: rgb(15 23 42 / 24%);
      }
      .vc-shell.dark {
        --vc-muted: #d1dceb;
        --vc-border: rgb(255 255 255 / 35%);
        --vc-border-soft: rgb(255 255 255 / 28%);
      }
    }

    @media (forced-colors: active) {
      .vc-shell, .vc-shell.dark {
        --vc-text: CanvasText;
        --vc-muted: CanvasText;
        --vc-accent: LinkText;
        --vc-accent-ink: LinkText;
        --vc-primary-text: ButtonText;
        --vc-success: CanvasText;
        --vc-danger: CanvasText;
        --vc-warning: CanvasText;
        --vc-border: CanvasText;
        --vc-border-soft: CanvasText;
      }
      .vc-panel, .vc-shell .vc-launcher.el-button { background: Canvas; border: 1px solid CanvasText; box-shadow: none; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
      .vc-refraction { display: none; }
      .vc-banner, .vc-card, .vc-tabs, .vc-target-item, .vc-workbook-item, .vc-date-range, .vc-automation-confirm { background: Canvas !important; border: 1px solid CanvasText; }
      .vc-shell .el-button--primary, .vc-shell .el-button--danger { color: ButtonText; background: ButtonFace; box-shadow: none; }
      .vc-tab[aria-selected="true"], .vc-preset-pill.active { outline: 2px solid Highlight; outline-offset: -3px; }
      .vc-shell :is(button, input):focus-visible { outline-color: Highlight; }
    }
  `;

  const template = `
    <div class="vc-shell" :class="{ dark: theme === 'dark' }" :data-theme="theme" @keydown.esc="handleEscape">
      <transition name="vc-launcher">
        <el-button v-show="!panelOpen" ref="launcher" class="vc-launcher"
          :class="{ 'is-dragging': dragKind === 'launcher' }" :style="floatingStyle('launcher')"
          round :aria-expanded="String(panelOpen)" @pointerdown="startDrag('launcher', $event)" @click="openPanel"
        >{{ config.launcherLabel }}</el-button>
      </transition>
      <transition name="vc-panel">
        <section v-show="panelOpen" ref="panel" class="vc-panel"
          :class="{ 'is-dragging': dragKind === 'panel' }" :style="floatingStyle('panel')"
          role="dialog" aria-modal="false" :aria-label="config.title">
          <div class="vc-refraction" aria-hidden="true"></div>
          <header class="vc-header" @pointerdown="startDrag('panel', $event)">
            <div class="vc-title-wrap">
              <span class="vc-title-mark" aria-hidden="true"></span>
              <div class="vc-heading-copy">
                <h2>{{ config.title }}</h2>
                <p class="vc-shop-name" :title="displayText(view.shopName || '店铺未识别')" aria-live="polite">{{ displayText(view.shopName || '店铺未识别') }}</p>
              </div>
            </div>
            <div class="vc-header-actions">
              <el-button class="vc-theme-toggle" circle aria-label="夜间模式" :aria-pressed="theme === 'dark'"
                :title="theme === 'dark' ? '切换为浅色' : '切换为深色'" @click="toggleTheme">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <template v-if="theme === 'dark'"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"></path></template>
                  <path v-else d="M20.8 13.2A9 9 0 0 1 10.8 3.1 9 9 0 1 0 20.8 13.2Z"></path>
                </svg>
              </el-button>
              <el-button ref="closeButton" class="vc-close" circle text aria-label="关闭面板" @click="closePanel">×</el-button>
            </div>
          </header>

          <div class="vc-panel-body">
            <div class="vc-banner" :class="banner.state" role="status">
              <div class="vc-banner-main"><span class="vc-banner-dot" aria-hidden="true"></span><span class="vc-banner-title">{{ banner.title }}</span></div>
              <div class="vc-workbook-inline">
                <span v-for="item in view.workbookItems" :key="item.key" class="vc-workbook-item" :data-state="item.state"
                  :aria-label="item.label + ' ' + (item.state === 'done' ? '已完成' : item.state === 'active' ? '采集中' : '未采集')">
                  <span class="vc-workbook-name">{{ displayText(item.label) }}</span>
                  <span class="vc-workbook-state">{{ item.state === 'done' ? '✓' : item.state === 'active' ? '采集中' : '未采集' }}</span>
                </span>
              </div>
            </div>
            <div v-if="banner.desc || view.scopeNote || view.progress?.length > 1 || (view.running && view.progress?.length) || workbookError || syncMessage" class="vc-status-notes">
              <div v-if="view.progress?.length > 1 || (view.running && view.progress?.length)" class="vc-source-progress">
                <span v-for="item in view.progress" :key="item.key" :data-state="item.state"><span class="vc-state-dot" aria-hidden="true"></span>{{ displayText(item.text) }}</span>
              </div>
              <p v-if="banner.desc" class="vc-banner-desc">{{ displayText(banner.desc) }}</p>
              <p v-if="view.scopeNote" class="vc-banner-note">{{ displayText(view.scopeNote) }}</p>
              <p v-if="workbookError" class="vc-feedback-error" role="alert">{{ displayText(workbookError) }}</p>
              <p v-if="syncMessage" class="vc-feedback-message" role="status">{{ displayText(syncMessage) }}</p>
            </div>

            <div v-if="view.automation" class="vc-tabs" role="tablist" aria-label="采集方式" @keydown="handleTabKeydown">
              <button ref="pageTab" type="button" class="vc-tab" role="tab" id="vc-page-tab" aria-controls="vc-page-panel"
                :aria-selected="activeTab === 'page'" :tabindex="activeTab === 'page' ? 0 : -1"
                :disabled="automaticClearConfirm || automaticClearing" @click="selectTab('page')">本页采集</button>
              <button ref="automaticTab" type="button" class="vc-tab" role="tab" id="vc-automatic-tab" aria-controls="vc-automatic-panel"
                :aria-selected="activeTab === 'automatic'" :tabindex="activeTab === 'automatic' ? 0 : -1"
                :disabled="automaticClearConfirm || automaticClearing" @click="selectTab('automatic')">自动采集 <span class="vc-tab-count">{{ view.automation.completed }}/{{ view.automation.total }}</span></button>
            </div>
            <div class="vc-tab-stage">
              <section v-show="activeTab === 'page'" id="vc-page-panel" class="vc-tab-panel" role="tabpanel" aria-labelledby="vc-page-tab">
                <section class="vc-card">
                  <div class="vc-card-head vc-date-card-head">
                    <span class="vc-card-title">{{ view.periodLabel }}范围</span>
                    <div class="vc-preset-pills">
                      <button type="button" class="vc-preset-pill" :class="{ active: activePreset === '7d' }" :aria-pressed="activePreset === '7d'" :disabled="datesLocked" @click="useRecentDays(7)">近7天</button>
                      <button type="button" class="vc-preset-pill" :class="{ active: activePreset === 'month' }" :aria-pressed="activePreset === 'month'" :disabled="datesLocked" @click="useMonth">本月</button>
                      <button type="button" class="vc-preset-pill" :class="{ active: activePreset === 'previousMonth' }" :aria-pressed="activePreset === 'previousMonth'" :disabled="datesLocked" @click="usePreviousMonth">上月</button>
                    </div>
                  </div>
                  <div class="vc-date-range">
                    <input v-model="dateStart" class="vc-date-input" type="date" aria-label="开始日期" required :disabled="datesLocked" @change="applyDates">
                    <span class="vc-date-sep">至</span>
                    <input v-model="dateEnd" class="vc-date-input" type="date" aria-label="结束日期" required :disabled="datesLocked" @change="applyDates">
                  </div>
                </section>
                <section class="vc-card">
                  <div class="vc-card-head">
                    <span class="vc-card-title">当前页面统计</span>
                    <div class="vc-filter-list"><span v-for="filter in view.filters" :key="filter">{{ displayText(filter) }}</span></div>
                  </div>
                  <div class="vc-kpi-grid">
                    <div v-for="kpi in view.kpis" :key="kpi.label" class="vc-kpi-box" :class="{ highlight: kpi.highlight }">
                      <div class="vc-kpi-label">{{ kpi.label }}</div><div class="vc-kpi-value">{{ kpi.value }}<span class="vc-kpi-unit">{{ kpi.unit }}</span></div>
                    </div>
                  </div>
                  <div v-if="view.progressPercent > 0" class="vc-progress-track" role="progressbar" aria-label="本页采集进度" :aria-valuenow="view.progressPercent" aria-valuemin="0" aria-valuemax="100"><div class="vc-progress-fill" :style="{ width: view.progressPercent + '%' }"></div></div>
                </section>
              </section>
              <section v-if="view.automation" v-show="activeTab === 'automatic'" id="vc-automatic-panel" class="vc-tab-panel" role="tabpanel" aria-labelledby="vc-automatic-tab">
                <section class="vc-card vc-automation-card" aria-label="自动采集">
                  <div class="vc-automation-head">
                    <div><span class="vc-card-title">自动采集进度</span><p class="vc-automation-count">已完成 {{ view.automation.completed }} / {{ view.automation.total }}</p></div>
                    <el-button v-if="!view.automation.active" ref="automaticStartButton" type="primary" :disabled="automaticBusy || automaticClearConfirm" :aria-busy="automaticStarting" @click="startAutomatic">{{ automaticStarting ? '正在启动…' : view.automation.phase === 'paused' ? '继续自动采集' : '自动采集' }}</el-button>
                    <el-button v-else ref="automaticStopButton" type="primary" @click="stopAutomatic">停止自动采集</el-button>
                  </div>
                  <p class="vc-automation-period"><span>{{ automaticPeriod }}</span><button type="button" class="vc-edit-period" :disabled="datesLocked" @click="selectTab('page')">修改日期</button></p>
                  <p v-if="view.automation.status" class="vc-automation-status" role="status" aria-atomic="true">{{ displayText(view.automation.status) }}</p>
                  <p v-if="automaticError || view.automation.error" class="vc-automation-status vc-feedback-error" role="alert">{{ displayText(automaticError || view.automation.error) }}</p>
                  <p v-if="automaticMessage" class="vc-automation-status" role="status">{{ displayText(automaticMessage) }}</p>
                  <ul class="vc-target-list" aria-label="自动采集目标">
                    <li v-for="item in view.automation.items" :key="item.name" class="vc-target-item" :data-state="item.state">
                      <span class="vc-target-name" :title="displayText(item.name)">{{ displayText(item.name) }}</span><span class="vc-target-state"><span class="vc-state-dot" aria-hidden="true"></span>{{ item.label }}</span>
                    </li>
                  </ul>
                </section>
              </section>
            </div>
          </div>

          <footer v-show="activeTab === 'page'" class="vc-footer">
            <el-button v-if="!view.running" ref="startButton" :disabled="view.startDisabled || view.automation?.active || automaticStarting || automaticClearConfirm || automaticClearing" @click="startRun">{{ view.startLabel }}</el-button>
            <el-button v-else ref="pauseButton" :disabled="view.pauseDisabled || view.automation?.active" @click="pauseRun">{{ view.pauseDisabled ? '正在暂停' : '暂停采集' }}</el-button>
            <el-button :disabled="view.downloadDisabled || view.automation?.active || automaticClearConfirm || automaticClearing" @click="download">{{ config.downloadLabel }}</el-button>
            <el-button type="primary" :disabled="view.syncDisabled || syncing || view.automation?.active || automaticClearConfirm || automaticClearing" :aria-busy="syncing" @click="syncFiles">{{ syncing ? '同步中…' : '同步' }}</el-button>
          </footer>
          <footer v-if="view.automation" v-show="activeTab === 'automatic'" class="vc-footer vc-automation-footer">
            <div v-if="!automaticClearConfirm" class="vc-automation-actions">
              <el-button :disabled="!view.automation.hasResults || automaticBusy" :aria-busy="automaticDownloading" @click="downloadAutomatic">{{ automaticDownloading ? '导出中…' : '导出已采集' }}</el-button>
              <el-button type="primary" :disabled="!view.automation.hasResults || automaticBusy" :aria-busy="automaticSyncing" @click="syncAutomatic">{{ automaticSyncing ? '同步中…' : '同步已采集' }}</el-button>
              <el-button ref="automaticClearButton" class="vc-automation-clear" :disabled="automaticBusy || !view.automation.hasCache" @click="requestAutomaticClear">清空缓存</el-button>
            </div>
            <div v-else class="vc-automation-confirm" role="group" aria-label="清空自动化缓存确认">
              <p>清空本平台进度及归档结果？</p>
              <div class="vc-confirm-actions">
                <el-button ref="automaticClearCancel" :disabled="automaticClearing" @click="cancelAutomaticClear">取消</el-button>
                <el-button type="danger" :disabled="automaticBusy || !view.automation.hasCache" :aria-busy="automaticClearing" @click="clearAutomatic">{{ automaticClearing ? '正在清空…' : '确认清空' }}</el-button>
              </div>
            </div>
          </footer>
        </section>
      </transition>
    </div>
  `;

  function resourceText(name) {
    try {
      return typeof GM_getResourceText === 'function' ? GM_getResourceText(name) : '';
    } catch {
      return '';
    }
  }

  function loadTheme() {
    try {
      if (typeof GM_getValue === 'function') {
        return GM_getValue(themeKey, 'sun') === 'dark' ? 'dark' : 'sun';
      }
    } catch {
      // Fall through to origin-local storage when userscript storage is unavailable.
    }
    try {
      return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'sun';
    } catch {
      return 'sun';
    }
  }

  function storeTheme(theme) {
    const value = theme === 'dark' ? 'dark' : 'sun';
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(themeKey, value);
        return;
      }
    } catch {
      // Fall through to origin-local storage when userscript storage is unavailable.
    }
    try {
      localStorage.setItem(themeKey, value);
    } catch {
      // Theme persistence is optional when storage is unavailable.
    }
  }

  function floatingPositionKey(hostId, kind) {
    return `${positionKeyPrefix}:${hostId}:${kind}`;
  }

  function validPosition(value) {
    if (!value || !Number.isFinite(Number(value.x)) || !Number.isFinite(Number(value.y))) {
      return null;
    }
    return { x: Number(value.x), y: Number(value.y) };
  }

  function loadFloatingPosition(key) {
    try {
      if (typeof GM_getValue === 'function') return validPosition(GM_getValue(key, null));
    } catch {
      // Fall through to origin-local storage when userscript storage is unavailable.
    }
    try {
      return validPosition(JSON.parse(localStorage.getItem(key) ?? 'null'));
    } catch {
      return null;
    }
  }

  function storeFloatingPosition(key, position) {
    const value = validPosition(position);
    if (!value) return;
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(key, value);
        return;
      }
    } catch {
      // Fall through to origin-local storage when userscript storage is unavailable.
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Position persistence is optional when storage is unavailable.
    }
  }

  function fitFloatingPosition(position, size, viewport, gap = edgeGap, threshold = snapDistance) {
    const width = Math.max(0, Number(size?.width) || 0);
    const height = Math.max(0, Number(size?.height) || 0);
    const viewportWidth = Math.max(width + gap * 2, Number(viewport?.width) || 0);
    const viewportHeight = Math.max(height + gap * 2, Number(viewport?.height) || 0);
    const maxX = Math.max(gap, viewportWidth - width - gap);
    const maxY = Math.max(gap, viewportHeight - height - gap);
    let x = Math.min(maxX, Math.max(gap, Number(position?.x) || gap));
    let y = Math.min(maxY, Math.max(gap, Number(position?.y) || gap));

    if (threshold >= 0) {
      const leftDistance = x - gap;
      const rightDistance = maxX - x;
      const topDistance = y - gap;
      const bottomDistance = maxY - y;
      if (Math.min(leftDistance, rightDistance) <= threshold) {
        x = leftDistance <= rightDistance ? gap : maxX;
      }
      if (Math.min(topDistance, bottomDistance) <= threshold) {
        y = topDistance <= bottomDistance ? gap : maxY;
      }
    }

    return { x: Math.round(x), y: Math.round(y) };
  }

  function previousMonthPeriod(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit',
    }).formatToParts(now);
    const date = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const endDate = new Date(Date.UTC(Number(date.year), Number(date.month) - 1, 0)).toISOString().slice(0, 10);
    return { startDate: `${endDate.slice(0, 7)}-01`, endDate };
  }

  function mount(options) {
    const host = document.createElement('div');
    host.id = options.hostId;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    const elementCss = resourceText('ELEMENT_PLUS_CSS').replaceAll(':root', ':host');
    const darkCss = resourceText('ELEMENT_PLUS_DARK_CSS').replaceAll('html.dark', '.vc-shell.dark');
    style.textContent = elementCss + '\n' + darkCss + '\n' + liquidCss;
    const root = document.createElement('div');
    shadow.append(style, root);
    document.body.append(host);

    if (typeof Vue === 'undefined' || typeof ElementPlus === 'undefined') {
      const fallback = document.createElement('button');
      fallback.type = 'button';
      fallback.className = 'vc-launcher';
      fallback.textContent = '采集面板资源加载失败，请刷新页面';
      fallback.style.cssText = 'padding:12px 16px;border:1px solid #ccd5e0;border-radius:16px;background:#fff;color:#1d293a;';
      root.append(fallback);
      return {
        open: () => {},
        refresh: () => { host.hidden = !options.isVisible(); },
      };
    }

    const positionKeys = {
      launcher: floatingPositionKey(options.hostId, 'launcher'),
      panel: floatingPositionKey(options.hostId, 'panel'),
    };
    let panelResizeObserver;

    const app = Vue.createApp({
      data() {
        const initial = options.initialPeriod();
        return {
          config: options.config,
          revision: 0,
          panelOpen: false,
          activeTab: options.getView().automation?.active ? 'automatic' : 'page',
          dragKind: '',
          dragState: null,
          ignoreLauncherClick: false,
          storageListeners: [],
          workbookError: '',
          syncMessage: '',
          syncing: false,
          automaticStarting: false,
          automaticSyncing: false,
          automaticDownloading: false,
          automaticClearing: false,
          automaticClearConfirm: false,
          automaticError: '',
          automaticMessage: '',
          disposed: false,
          positions: {
            launcher: loadFloatingPosition(positionKeys.launcher),
            panel: loadFloatingPosition(positionKeys.panel),
          },
          theme: loadTheme(),
          activePreset: '',
          dateStart: initial.startDate,
          dateEnd: initial.endDate,
        };
      },
      computed: {
        automaticPeriod() {
          const period = this.view.automation?.period;
          const selected = `${this.dateStart} 至 ${this.dateEnd}`;
          if (period && (period.startDate !== this.dateStart || period.endDate !== this.dateEnd)) {
            return `已存进度 ${period.startDate} 至 ${period.endDate}；下次采集 ${selected}`;
          }
          return `采集日期 ${selected}`;
        },
        datesLocked() {
          return this.view.running || this.view.automation?.active || this.automaticStarting || this.automaticClearConfirm || this.automaticClearing;
        },
        automaticBusy() {
          return this.view.running || this.view.automation?.active || this.view.automation?.busy
            || this.automaticStarting || this.automaticSyncing || this.automaticDownloading || this.automaticClearing || this.syncing;
        },
        view() {
          this.revision;
          return options.getView();
        },
        banner() {
          const v = this.view;
          if (v.running) {
            return { state: 'collecting', title: '正在采集', desc: v.status };
          }
          if (!v.syncDisabled) {
            return { state: 'done', title: '本页采集完成', desc: v.status || v.workbookStatus };
          }
          if (!v.downloadDisabled) {
            return { state: 'done', title: '本页采集完成', desc: v.status };
          }
          if (!v.startDisabled) {
            return { state: 'ready', title: '可开始采集', desc: v.status };
          }
          return { state: 'waiting', title: '等待捕获请求', desc: v.status };
        },
      },
      methods: {
        displayText(value) {
          return String(value ?? '').replaceAll('\u00b7', ' ');
        },
        selectTab(tab) {
          if (this.automaticClearConfirm || this.automaticClearing) return;
          if (!['page', 'automatic'].includes(tab) || (tab === 'automatic' && !this.view.automation)) return;
          this.activeTab = tab;
          Vue.nextTick(() => {
            this.normalizePosition('panel');
            this.$refs[tab === 'page' ? 'pageTab' : 'automaticTab']?.focus({ preventScroll: true });
          });
        },
        handleTabKeydown(event) {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const tab = event.key === 'Home' ? 'page' : event.key === 'End' ? 'automatic'
            : this.activeTab === 'page' ? 'automatic' : 'page';
          this.selectTab(tab);
        },
        toggleTheme() {
          this.theme = this.theme === 'dark' ? 'sun' : 'dark';
          this.saveTheme(this.theme);
        },
        floatingElement(kind) {
          const reference = this.$refs[kind];
          return reference?.$el ?? reference ?? null;
        },
        floatingStyle(kind) {
          const position = this.positions[kind];
          if (!position) return undefined;
          return {
            right: 'auto',
            left: `${position.x}px`,
            top: `${position.y}px`,
          };
        },
        normalizePosition(kind) {
          const position = this.positions[kind];
          const element = this.floatingElement(kind);
          if (!position || !element?.offsetWidth || !element.offsetHeight) return;
          this.positions[kind] = fitFloatingPosition(
            position,
            { width: element.offsetWidth, height: element.offsetHeight },
            { width: window.innerWidth, height: window.innerHeight },
            edgeGap,
            -1,
          );
        },
        startDrag(kind, event) {
          if (event.button !== 0 || event.isPrimary === false) return;
          if (kind === 'panel' && event.target?.closest?.('.vc-header-actions')) return;
          const element = this.floatingElement(kind);
          if (!element) return;
          const rect = element.getBoundingClientRect();
          const previousPosition = this.positions[kind]
            ? { ...this.positions[kind] } : null;
          this.positions[kind] = { x: rect.left, y: rect.top };
          this.dragKind = kind;
          this.dragState = {
            kind,
            element,
            pointerId: event.pointerId,
            pointerX: event.clientX,
            pointerY: event.clientY,
            previousPosition,
            originX: rect.left,
            originY: rect.top,
            width: rect.width,
            height: rect.height,
            moved: false,
          };
          element.setPointerCapture?.(event.pointerId);
          element.addEventListener('lostpointercapture', this.endDrag);
          window.addEventListener('pointermove', this.moveDrag, { passive: false });
          window.addEventListener('pointerup', this.endDrag);
          window.addEventListener('pointercancel', this.endDrag);
        },
        moveDrag(event) {
          const drag = this.dragState;
          if (!drag || event.pointerId !== drag.pointerId) return;
          const deltaX = event.clientX - drag.pointerX;
          const deltaY = event.clientY - drag.pointerY;
          if (!drag.moved && Math.hypot(deltaX, deltaY) <= 4) return;
          drag.moved = true;
          event.preventDefault();
          this.positions[drag.kind] = fitFloatingPosition(
            { x: drag.originX + deltaX, y: drag.originY + deltaY },
            { width: drag.width, height: drag.height },
            { width: window.innerWidth, height: window.innerHeight },
            edgeGap,
            -1,
          );
        },
        endDrag(event) {
          const drag = this.dragState;
          if (!drag || event.pointerId !== drag.pointerId) return;
          drag.element?.removeEventListener('lostpointercapture', this.endDrag);
          if (drag.element?.hasPointerCapture?.(drag.pointerId)) {
            drag.element.releasePointerCapture(drag.pointerId);
          }
          window.removeEventListener('pointermove', this.moveDrag);
          window.removeEventListener('pointerup', this.endDrag);
          window.removeEventListener('pointercancel', this.endDrag);
          if (!drag.moved) {
            this.positions[drag.kind] = drag.previousPosition;
            this.dragKind = '';
            this.dragState = null;
            return;
          }
          const position = fitFloatingPosition(
            this.positions[drag.kind],
            { width: drag.width, height: drag.height },
            { width: window.innerWidth, height: window.innerHeight },
          );
          this.positions[drag.kind] = position;
          storeFloatingPosition(positionKeys[drag.kind], position);
          if (drag.kind === 'launcher' && drag.moved) {
            this.ignoreLauncherClick = true;
            setTimeout(() => { this.ignoreLauncherClick = false; }, 0);
          }
          this.dragKind = '';
          this.dragState = null;
        },
        handleViewportResize() {
          this.normalizePosition('launcher');
          if (this.panelOpen) this.normalizePosition('panel');
        },
        sync() {
          this.revision++;
          const next = options.getView();
          if (next.syncDisabled && !this.syncing) {
            this.workbookError = '';
            this.syncMessage = '';
          }
          if (next.periodAutomatic && !next.running && !next.automation?.active) {
            this.dateStart = next.startDate;
            this.dateEnd = next.endDate;
          }
          const previousMonth = previousMonthPeriod();
          if (next.periodAutomatic) this.activePreset = 'month';
          else if (this.dateStart === previousMonth.startDate && this.dateEnd === previousMonth.endDate) {
            this.activePreset = 'previousMonth';
          } else if (this.activePreset === 'month' || this.activePreset === 'previousMonth') {
            this.activePreset = '';
          }
          host.hidden = !options.isVisible();
        },
        openPanel() {
          if (this.ignoreLauncherClick) return;
          if (!options.isVisible()) return;
          this.panelOpen = true;
          this.sync();
          Vue.nextTick(() => {
            this.normalizePosition('panel');
            const actions = this.activeTab === 'automatic'
              ? ['automaticStopButton', 'automaticStartButton', 'closeButton']
              : ['pauseButton', 'startButton', 'closeButton'];
            const target = actions.map((name) => this.$refs[name]?.$el).find((element) => element && !element.disabled);
            target?.focus({ preventScroll: true });
          });
        },
        closePanel() {
          this.automaticClearConfirm = false;
          this.panelOpen = false;
          Vue.nextTick(() => {
            this.normalizePosition('launcher');
            this.$refs.launcher?.$el?.focus();
          });
        },
        handleEscape(event) {
          if (this.automaticClearConfirm) {
            event.stopPropagation();
            this.cancelAutomaticClear();
            return;
          }
          this.closePanel();
        },
        saveTheme(value) {
          storeTheme(value);
        },
        applyDates() {
          if (this.datesLocked) return;
          this.activePreset = '';
          options.applyDates(this.dateStart, this.dateEnd, false);
          this.sync();
        },
        useRecentDays(days) {
          if (this.datesLocked) return;
          const base = this.dateEnd ? new Date(`${this.dateEnd}T00:00:00`) : new Date();
          const start = new Date(base.getTime() - ((days - 1) * 24 * 60 * 60 * 1000));
          const pad = (n) => String(n).padStart(2, '0');
          this.dateStart = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`;
          this.dateEnd = `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`;
          this.activePreset = '7d';
          options.applyDates(this.dateStart, this.dateEnd, false);
          this.sync();
        },
        useMonth() {
          if (this.datesLocked) return;
          const period = options.monthPeriod();
          this.dateStart = period.startDate;
          this.dateEnd = period.endDate;
          this.activePreset = 'month';
          options.applyDates(this.dateStart, this.dateEnd, true);
          this.sync();
        },
        usePreviousMonth() {
          if (this.view.running || this.datesLocked) return;
          const period = previousMonthPeriod();
          this.dateStart = period.startDate;
          this.dateEnd = period.endDate;
          this.activePreset = 'previousMonth';
          options.applyDates(this.dateStart, this.dateEnd, false);
          this.sync();
        },
        startRun() {
          if (this.view.automation?.active || this.automaticStarting || this.automaticClearConfirm || this.automaticClearing) return;
          options.start();
        },
        pauseRun() {
          if (this.view.automation?.active) return;
          options.pause();
          this.sync();
        },
        async startAutomatic() {
          if (this.automaticBusy || this.automaticClearConfirm) return;
          this.automaticStarting = true;
          this.automaticError = '';
          this.automaticMessage = '';
          try {
            await options.startAutomatic();
          } catch (error) {
            if (!this.disposed) this.automaticError = error?.message || '无法开始自动采集，请重试。';
          } finally {
            if (!this.disposed) {
              this.automaticStarting = false;
              this.sync();
            }
          }
        },
        stopAutomatic() {
          options.stopAutomatic();
          this.sync();
        },
        async downloadAutomatic() {
          if (this.automaticBusy || this.automaticClearConfirm) return;
          this.automaticDownloading = true;
          this.automaticError = '';
          try {
            await options.downloadAutomatic();
          } catch (error) {
            if (!this.disposed) this.automaticError = error?.message || '导出失败，请重试。';
          } finally {
            if (!this.disposed) this.automaticDownloading = false;
          }
        },
        async syncAutomatic() {
          if (this.automaticBusy || this.automaticClearConfirm) return;
          this.automaticSyncing = true;
          this.automaticError = '';
          this.automaticMessage = '正在同步已采集结果…';
          try {
            await options.syncAutomatic();
            if (!this.disposed) this.automaticMessage = '已同步，可在计算页面的“文件列表”中查看。';
          } catch (error) {
            if (!this.disposed) {
              this.automaticMessage = '';
              this.automaticError = error?.message || '同步失败，已采集结果仍保留，可重试。';
            }
          } finally {
            if (!this.disposed) this.automaticSyncing = false;
          }
        },
        focusAutomaticClearTrigger() {
          Vue.nextTick(() => {
            if (this.disposed || !this.panelOpen) return;
            const target = ['automaticClearButton', 'automaticStartButton', 'closeButton']
              .map((name) => this.$refs[name]?.$el)
              .find((element) => element && !element.disabled);
            target?.focus({ preventScroll: true });
          });
        },
        requestAutomaticClear() {
          if (this.automaticBusy || !this.view.automation?.hasCache) return;
          this.automaticClearConfirm = true;
          Vue.nextTick(() => {
            if (!this.disposed && this.automaticClearConfirm) this.$refs.automaticClearCancel?.$el?.focus({ preventScroll: true });
          });
        },
        cancelAutomaticClear() {
          if (this.automaticClearing) return;
          this.automaticClearConfirm = false;
          this.focusAutomaticClearTrigger();
        },
        async clearAutomatic() {
          if (!this.automaticClearConfirm || this.automaticBusy || !this.view.automation?.hasCache) return;
          this.automaticClearing = true;
          this.automaticError = '';
          this.automaticMessage = '';
          try {
            await options.clearAutomatic();
            if (!this.disposed) {
              this.automaticClearConfirm = false;
              this.automaticMessage = '自动化缓存已清空。';
            }
          } catch (error) {
            if (!this.disposed) this.automaticError = error?.message || '无法清空自动化缓存，请重试。';
          } finally {
            if (!this.disposed) {
              this.automaticClearing = false;
              this.sync();
              if (!this.automaticClearConfirm) this.focusAutomaticClearTrigger();
            }
          }
        },
        download() {
          if (this.view.automation?.active || this.automaticClearConfirm || this.automaticClearing) return;
          options.download();
        },
        async syncFiles() {
          if (this.syncing || this.view.syncDisabled || this.view.automation?.active || this.automaticClearConfirm || this.automaticClearing) return;
          this.syncing = true;
          this.workbookError = '';
          this.syncMessage = '正在同步…';
          try {
            await options.syncFiles();
            if (!this.disposed) this.syncMessage = '已同步，可在计算页面的“文件列表”中查看。';
          } catch (error) {
            if (!this.disposed) {
              this.syncMessage = '';
              this.workbookError = error?.message || '同步失败，请重试。';
            }
          } finally {
            if (!this.disposed) this.syncing = false;
          }
        },
      },
      mounted() {
        window.addEventListener('resize', this.handleViewportResize);
        if (typeof ResizeObserver === 'function') {
          panelResizeObserver = new ResizeObserver(() => {
            if (this.panelOpen && this.dragKind !== 'panel') this.normalizePosition('panel');
          });
          panelResizeObserver.observe(this.$refs.panel);
        }
        this.storageListeners = options.subscribe?.(() => this.sync()) ?? [];
        Vue.nextTick(() => this.normalizePosition('launcher'));
      },
      beforeUnmount() {
        this.disposed = true;
        panelResizeObserver?.disconnect();
        options.unsubscribe?.(this.storageListeners);
        window.removeEventListener('resize', this.handleViewportResize);
        window.removeEventListener('pointermove', this.moveDrag);
        window.removeEventListener('pointerup', this.endDrag);
        window.removeEventListener('pointercancel', this.endDrag);
      },
      template,
    });
    let vm;
    try {
      app.use(ElementPlus);
      vm = app.mount(root);
    } finally {
      if (typeof __vcRestoreFrameworkGlobals === 'function') __vcRestoreFrameworkGlobals();
    }

    const refresh = () => vm.sync();
    window.addEventListener('popstate', refresh);
    window.navigation?.addEventListener('currententrychange', refresh);
    refresh();
    return { open: () => vm.openPanel(), refresh };
  }

  return { fitFloatingPosition, previousMonthPeriod, mount };
})();

const videoCollectionSiteNavigation = (() => {
  'use strict';

  const paths = { qianchuan: '/dataV3/roi2-material-analysis', compass: '/shop/video/self' };

  function visible(element) {
    return element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  }

  function exact(selector, text) {
    const matches = [...document.querySelectorAll(selector)]
      .filter((element) => visible(element) && element.textContent.trim() === text)
      .filter((element) => ![...element.children].some((child) => child.textContent.trim() === text));
    if (matches.length > 1) throw new Error(`找到多个“${text}”，请手动确认后重新开始。`);
    return matches[0];
  }

  function create(source, collector) {
    let controller;
    let navigating = false;
    const waitFor = async (find, label) => {
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        if (!controller.view().active) throw new Error('自动采集已停止。');
        const element = find();
        if (element) return element;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      throw new Error(`未找到${label}，请检查登录或关闭页面弹窗后重试。`);
    };
    controller = videoCollectionAutomation.create(source, {
      ...collector,
      ensurePage: () => {
        if (location.pathname === paths[source] && collector) return true;
        if (navigating) return false;
        const account = new URLSearchParams(location.search).get('aavid');
        if (source === 'qianchuan' && (!account || location.pathname === '/login')) {
          throw new Error('请登录千川并进入任一目标账户，再继续自动采集。');
        }
        if (source === 'compass' && !document.querySelector('#compass-shop-header')) return false;
        navigating = true;
        if (location.pathname === paths[source]) location.reload();
        else location.assign(paths[source] + (source === 'qianchuan' ? `?aavid=${encodeURIComponent(account)}` : ''));
        return false;
      },
      currentIdentity: collector?.currentIdentity || (() => ({ ready: false })),
      switchTo: async (name) => {
        if (source === 'qianchuan') {
          const menu = await waitFor(() => document.querySelector('.qc-navigator-account [data-auto-id="popover-hover-slot"]'), '账户菜单');
          menu.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }));
          (await waitFor(() => exact('.checkout-account', '切换'), '切换按钮')).click();
          const target = await waitFor(() => exact('.qc-ui-navigator-account-item .account-name', name), `账户“${name}”`);
          target.click();
        } else {
          const menu = await waitFor(() => document.querySelector('#compass-shop-header [class*="userName-"]'), '店铺菜单');
          menu.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          (await waitFor(() => exact('div, span', '切换数据视角'), '切换数据视角')).click();
          const target = await waitFor(() => exact('[role="dialog"] [class*="introName"]', name), `店铺“${name}”`);
          target.closest('[class*="roleItem"]').click();
        }
      },
    });
    return controller;
  }

  function bootstrap(source) {
    if (typeof __vcRestoreFrameworkGlobals === 'function') __vcRestoreFrameworkGlobals();
    const mount = () => {
      const controller = create(source);
      GM_registerMenuCommand('停止自动采集', () => controller.stop());
    };
    if (document.body) mount();
    else document.addEventListener('DOMContentLoaded', mount, { once: true });
  }

  return { create, bootstrap };
})();

(() => {
  'use strict';

  const origin = 'https://qianchuan.jinritemai.com';
  const pagePath = '/dataV3/roi2-material-analysis';
  const statPath = '/ad/api/data/v1/common/statQuery';
  const shopInfoPath = '/ad/api/v1/account/user/info';
  const modeCodes = ['2', '1'];
  const modes = {
    '2': { label: '推直播间', impressionMetric: 'live_show_count_for_roi2_v2' },
    '1': { label: '推商品', impressionMetric: 'product_show_count_for_roi2' },
  };
  const minSpend = 1000;
  const minImpressions = 20000;
  const spendMetric = 'stat_cost_for_roi2';
  const batchLimit = 100;
  const pageDelayMs = 300;
  const requestTimeoutMs = 15000;
  const numberFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });

  function currentMonthPeriod(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const date = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const yesterday = new Date(Date.UTC(Number(date.year), Number(date.month) - 1, Number(date.day) - 1));
    const endDate = yesterday.toISOString().slice(0, 10);
    return {
      startTime: `${endDate.slice(0, 7)}-01 00:00:00`,
      endTime: `${endDate} 23:59:59`,
    };
  }

  function recentPageMonthPeriod(list) {
    const currentMonth = currentMonthPeriod();
    const defaultEnd = currentMonth.endTime.slice(0, 10);
    const defaultEndTime = Date.parse(`${defaultEnd}T00:00:00Z`);
    const recentEnds = list.filter(Boolean).map((template) => template.endTime.slice(0, 10))
      .filter((endDate) => endDate.slice(0, 7) === defaultEnd.slice(0, 7))
      .filter((endDate) => {
        const lag = (defaultEndTime - Date.parse(`${endDate}T00:00:00Z`)) / 86400000;
        return Number.isInteger(lag) && lag >= 0 && lag <= 7;
      });
    if (!recentEnds.length) return currentMonth;
    return {
      startTime: currentMonth.startTime,
      endTime: `${recentEnds.sort().at(-1)} 23:59:59`,
    };
  }

  function samePeriod(left, right) {
    return left?.startTime === right?.startTime && left?.endTime === right?.endTime;
  }

  function periodText(period) {
    const fullDays = period.startTime.endsWith(' 00:00:00') && period.endTime.endsWith(' 23:59:59');
    return fullDays
      ? `${period.startTime.slice(0, 10)} 至 ${period.endTime.slice(0, 10)}`
      : `${period.startTime} 至 ${period.endTime}`;
  }

  function isDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000')
      && new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value;
  }

  function currentPage() {
    if (location.origin !== origin || location.pathname !== pagePath) return null;
    return new URLSearchParams(location.search).get('aavid') ?? '';
  }

  if (currentPage() === null) {
    if (location.origin === origin) videoCollectionSiteNavigation.bootstrap('qianchuan');
    return;
  }

  let captureAccount = currentPage();
  let automation;
  const requestedModes = new Set();
  let shopProfile;
  let latestShopSequence = 0;
  const templates = new Map();
  let nextSequence = 1;
  let batch;
  let selectedPeriod = currentMonthPeriod();
  let periodAutomatic = true;
  let dateError = '';
  let updatePanel = () => {};
  const requests = new WeakMap();
  const replayRequests = new WeakSet();
  const pageFetch = window.fetch;
  const Xhr = window.XMLHttpRequest;
  const xhrPrototype = Xhr.prototype;
  const xhrOpen = xhrPrototype.open;
  const xhrSetHeader = xhrPrototype.setRequestHeader;
  const xhrSend = xhrPrototype.send;

  function matchEndpoint(method, input) {
    if (String(method).toUpperCase() !== 'POST') return null;
    const url = new URL(input, location.href);
    const source = url.searchParams.get('reqFrom');
    return url.origin === origin && url.pathname === statPath
      && (source === null || source === 'roi2_material_list') ? url : null;
  }

  function matchShopEndpoint(method, input) {
    if (String(method).toUpperCase() !== 'GET') return null;
    const url = new URL(input, location.href);
    return url.origin === origin && url.pathname === shopInfoPath
      && url.searchParams.get('aavid') === currentPage() ? url : null;
  }

  function currentShop() {
    return shopProfile?.account === currentPage() ? shopProfile.shop : null;
  }

  function captureShopInfo(request, result) {
    if (request.sequence !== latestShopSequence || request.account !== currentPage() || !succeeded(result)) return;
    const data = result.json?.data;
    if (data?.accountInfo?.advId !== request.account) return;
    const shop = videoCollectionWorkbook.rememberShop(data.shopInfo?.shopId, data.shopInfo?.shopName);
    if (!shop) return;
    if (batch?.shop && batch.shop.key !== shop.key) {
      videoCollectionWorkbook.invalidate('qianchuan');
      if (batch.phase === 'running') {
        batch.restartRequired = true;
        batch.pauseRequested = true;
        batch.error = '当前店铺已切换，请重新采集。';
      } else batch = undefined;
    }
    shopProfile = { account: request.account, shop, name: String(data.accountInfo.advName || '').trim() };
    updatePanel();
  }

  function singleFilter(conditions, field) {
    const values = conditions.find((item) => item?.Field === field)?.Values;
    return Array.isArray(values) && values.length === 1 ? String(values[0]) : '';
  }

  function readTemplate(request, body, send) {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return null;
    }
    if (data?.DataSetKey !== 'roi2_video_material_analysis'
      || (data.reqFrom ?? request.url.searchParams.get('reqFrom')) !== 'roi2_material_list') return null;

    const conditions = data.Filters?.Conditions;
    if (!Array.isArray(conditions) || singleFilter(conditions, 'material_type') !== '3') return null;
    const mode = singleFilter(conditions, 'marketing_goal');
    if (!modeCodes.includes(mode)) return null;

    const { StartTime: startTime, EndTime: endTime, PageParams: pagination } = data;
    const dateTime = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
    if (typeof startTime !== 'string' || typeof endTime !== 'string'
      || !dateTime.test(startTime) || !dateTime.test(endTime)
      || !Number.isSafeInteger(pagination?.Offset) || pagination.Offset < 0
      || !Number.isSafeInteger(pagination.Limit) || pagination.Limit < 1) return null;

    const impressionMetric = modes[mode].impressionMetric;
    const impressionOrder = [{ Field: impressionMetric, Type: 2 }];
    const originalOrder = data.OrderBy;
    const alreadySorted = Array.isArray(originalOrder) && originalOrder.length === 1
      && originalOrder[0]?.Field === impressionMetric && originalOrder[0]?.Type === 2;
    const withOffset = (offset, period) => JSON.stringify({
      ...data,
      StartTime: period.startTime,
      EndTime: period.endTime,
      PageParams: { ...pagination, Offset: offset, Limit: batchLimit },
      OrderBy: impressionOrder,
    });
    return {
      ...request,
      mode,
      startTime,
      endTime,
      keyForPeriod: (period) => withOffset(0, period),
      replay: (offset, signal, period) => send(
        offset === pagination.Offset && pagination.Limit === batchLimit && alreadySorted
          && startTime === period.startTime && endTime === period.endTime ? body : withOffset(offset, period),
        signal),
    };
  }

  function succeeded(result) {
    return result?.status >= 200 && result.status < 300 && String(result.json?.status_code) === '0';
  }

  function syncAutomaticPeriod() {
    if (!periodAutomatic || batch?.phase === 'running' || batch?.phase === 'complete') return;
    const nextPeriod = recentPageMonthPeriod(templatesForPage());
    if (!samePeriod(selectedPeriod, nextPeriod)) {
      selectedPeriod = nextPeriod;
      batch = undefined;
    }
  }

  function saveTemplate(template, result) {
    if (!succeeded(result) || template.account !== currentPage()) return;
    if (captureAccount !== template.account) {
      templates.clear();
      captureAccount = template.account;
    }
    if ((templates.get(template.mode)?.sequence ?? 0) > template.sequence) return;
    templates.set(template.mode, template);
    if (batch?.account === template.account && !matchesBatch(batch, templatesForPage())) {
      if (batch.phase === 'running') {
        batch.restartRequired = true;
        batch.pauseRequested = true;
        batch.error = '页面筛选已变更，请重新采集。';
      } else {
        batch = undefined;
      }
    }
    syncAutomaticPeriod();
    updatePanel();
  }

  function readXhr(xhr) {
    let json;
    try {
      if (xhr.responseType === 'json') json = xhr.response;
      else if (xhr.responseType === '' || xhr.responseType === 'text') json = JSON.parse(xhr.responseText);
    } catch {
      // Keep the HTTP status when the server returns HTML or an empty body.
    }
    return { status: xhr.status, json };
  }

  async function readFetch(response) {
    let json;
    try {
      json = await response.clone().json();
    } catch {
      // Keep the HTTP status when the body cannot be read as JSON.
    }
    return { status: response.status, json };
  }

  function replayXhr(request, body, withCredentials, signal) {
    return new Promise((resolve, reject) => {
      // The page may wrap XHR after document-start. Keep sending and event
      // registration on the same current chain so queued listeners are flushed.
      const xhr = new window.XMLHttpRequest();
      replayRequests.add(xhr);
      const abort = () => xhr.abort();
      const finish = () => {
        signal.removeEventListener('abort', abort);
        resolve(readXhr(xhr));
      };
      try {
        xhr.open('POST', request.url.href, true);
        xhr.withCredentials = withCredentials;
        for (const [name, value] of request.headers) xhr.setRequestHeader(name, value);
        xhr.addEventListener('loadend', finish, { once: true });
        xhr.addEventListener('load', finish, { once: true });
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) {
          abort();
          finish();
          return;
        }
        xhr.send(body);
      } catch (error) {
        signal.removeEventListener('abort', abort);
        reject(error);
      }
    });
  }

  xhrPrototype.open = function open(method, input) {
    const result = xhrOpen.apply(this, arguments);
    requests.delete(this);
    if (replayRequests.has(this)) return result;
    try {
      const account = currentPage();
      const url = account === null ? null : matchEndpoint(method, input);
      if (url) requests.set(this, { account, url, headers: [] });
      else if (account !== null && matchShopEndpoint(method, input)) {
        requests.set(this, { account, kind: 'shop' });
      }
    } catch {
      // Leave validation to the page's original transport.
    }
    return result;
  };

  xhrPrototype.setRequestHeader = function setRequestHeader(name, value) {
    const result = xhrSetHeader.apply(this, arguments);
    const request = requests.get(this);
    if (request?.headers && !/^cookie2?$/i.test(name)) request.headers.push([String(name), String(value)]);
    return result;
  };

  xhrPrototype.send = function send(body) {
    const request = requests.get(this);
    let listener;
    if (request && request.account === currentPage()) {
      request.sequence = nextSequence++;
      if (request.kind === 'shop') {
        latestShopSequence = request.sequence;
        listener = () => captureShopInfo(request, readXhr(this));
      } else {
        const withCredentials = this.withCredentials;
        const template = readTemplate(request, body,
          (nextBody, signal) => replayXhr(request, nextBody, withCredentials, signal));
        if (template) listener = () => saveTemplate(template, readXhr(this));
      }
      if (listener) {
        this.addEventListener('loadend', listener, { once: true });
      }
    }

    try {
      return xhrSend.apply(this, arguments);
    } catch (error) {
      if (listener) this.removeEventListener('loadend', listener);
      throw error;
    }
  };

  async function observeFetch(request, snapshot, pending) {
    const body = await snapshot.clone().text();
    const template = readTemplate(request, body, async (nextBody, signal) => {
      const init = { signal };
      if (nextBody !== body) init.body = nextBody;
      return readFetch(await pageFetch.call(window, snapshot.clone(), init));
    });
    if (template) saveTemplate(template, await pending);
  }

  window.fetch = function fetch(input, init) {
    const account = currentPage();
    let snapshot;
    let url;
    let shopRequest;
    try {
      if (account !== null) {
        const isRequest = input instanceof Request;
        url = matchEndpoint(init?.method ?? (isRequest ? input.method : 'GET'), isRequest ? input.url : input);
        if (url) snapshot = new Request(isRequest ? input.clone() : input, init);
        else if (matchShopEndpoint(init?.method ?? (isRequest ? input.method : 'GET'), isRequest ? input.url : input)) {
          shopRequest = { account, sequence: nextSequence++ };
          latestShopSequence = shopRequest.sequence;
        }
      }
    } catch {
      // Leave validation to the page's original transport.
    }

    const pending = pageFetch.apply(this, arguments);
    if (shopRequest) {
      pending.then(readFetch).then((result) => captureShopInfo(shopRequest, result)).catch(() => {});
    }
    if (snapshot) {
      const result = pending.then(readFetch, () => ({ status: 0 }));
      observeFetch({ account, url, sequence: nextSequence++ }, snapshot, result).catch(() => {});
    }
    return pending;
  };

  function templatesForPage() {
    return captureAccount === currentPage() ? modeCodes.map((mode) => templates.get(mode)) : [];
  }

  function canResume(run, list) {
    return run?.phase === 'paused' && !run.restartRequired
      && run.startTime === selectedPeriod.startTime && run.endTime === selectedPeriod.endTime
      && matchesBatch(run, list);
  }

  function matchesBatch(run, list) {
    return run.account === currentPage()
      && run.scans.every((scan, index) => scan.queryKey === list[index]?.keyForPeriod(run));
  }

  function planBatch(list) {
    return {
      account: currentPage(),
      shop: currentShop(),
      ...selectedPeriod,
      phase: 'running',
      scans: list.map((template) => ({
        mode: template.mode,
        queryKey: template.keyForPeriod(selectedPeriod),
        offset: 0,
        total: null,
        pages: 0,
        pageKeys: new Set(),
        matches: new Map(),
        lowImpressions: new Map(),
        lowSpend: new Map(),
        spendCents: 0,
        impressions: 0,
        complete: false,
      })),
    };
  }

  function readPage(result) {
    if (!succeeded(result)) {
      if (result.timedOut) throw new Error('请求超过 15 秒未完成，请重新打开对应标签页后继续。');
      if (result.status === 429) throw new Error('接口限流，请稍后继续。');
      if (result.status === 401 || result.status === 403) {
        throw new Error(`HTTP ${result.status}，请在对应标签页重新查询后继续。`);
      }
      const detail = result.status ? `HTTP ${result.status}` : '网络请求失败';
      const code = result.json?.status_code;
      throw new Error(code === undefined ? `${detail}，请稍后继续。` : `${detail} 状态码 ${code}，请稍后继续。`);
    }

    const stats = result.json?.data?.StatsData;
    const count = stats?.TotalCount;
    const total = typeof count === 'string' && /^\d+$/.test(count) ? Number(count) : count;
    const rows = total === 0 && stats?.Rows == null ? [] : stats?.Rows;
    if (!Number.isSafeInteger(total) || total < 0 || !Array.isArray(rows)) {
      throw new Error('响应缺少有效的素材总量或列表。');
    }
    return { total, rows };
  }

  function videoLink(row) {
    try {
      const raw = row.Dimensions?.material_content_v2?.Value;
      const link = new URL(JSON.parse(raw)?.video_info?.video_url);
      return link.protocol === 'https:' || link.protocol === 'http:' ? link.href : '';
    } catch {
      return '';
    }
  }

  function addPage(run, scan, page) {
    const { rows, total } = page;
    if (scan.total !== null && scan.total !== total) {
      run.restartRequired = true;
      throw new Error('分页期间接口总量发生变化，请重新采集。');
    }
    if (scan.offset + rows.length > total || rows.length > batchLimit
      || (!rows.length && scan.offset < total)) {
      throw new Error('接口未返回完整分页，请检查当前查询。');
    }

    const ids = rows.map((row) => String(row?.Dimensions?.material_id?.Value ?? ''));
    if (ids.length && ids.every(Boolean)) {
      const pageKey = JSON.stringify([...ids].sort());
      if (scan.pageKeys.has(pageKey)) throw new Error('接口返回了重复页，已暂停以免漏采。');
      scan.pageKeys.add(pageKey);
    }

    const impressionMetric = modes[scan.mode].impressionMetric;
    rows.forEach((row, index) => {
      const impressions = row?.Metrics?.[impressionMetric]?.Value;
      const spend = row?.Metrics?.[spendMetric]?.Value;
      if (!Number.isSafeInteger(impressions) || impressions < 0 || !Number.isFinite(spend) || spend < 0) return;

      let section;
      if (spend >= minSpend && impressions >= minImpressions) section = scan.matches;
      else if (spend > minSpend && impressions < minImpressions) section = scan.lowImpressions;
      else if (spend < minSpend && impressions > minImpressions) section = scan.lowSpend;
      else return;

      const id = ids[index];
      const key = id ? `id:${id}` : `row:${scan.offset + index}`;
      const main = section === scan.matches;
      if (scan.matches.has(key) || (!main && (scan.lowImpressions.has(key) || scan.lowSpend.has(key)))) return;

      const name = row.Dimensions?.material_name_v2?.Value || id || '未命名素材';
      const spendCents = Math.round(spend * 100);
      const detail = { id, name, spendCents, impressions };
      if (main) {
        scan.lowImpressions.delete(key);
        scan.lowSpend.delete(key);
        detail.link = videoLink(row);
        scan.spendCents += spendCents;
        scan.impressions += impressions;
      }
      section.set(key, detail);
    });

    scan.total = total;
    scan.offset += rows.length;
    if (rows.length) scan.pages++;
    // Low-impression rows on later pages can still meet the spend threshold.
    scan.complete = scan.offset === total;
  }

  async function replayPage(template, offset, period) {
    const controller = new AbortController();
    let timer;
    const deadline = new Promise((resolve) => {
      timer = setTimeout(() => {
        resolve({ status: 0, timedOut: true });
        controller.abort();
      }, requestTimeoutMs);
    });
    try {
      return await Promise.race([template.replay(offset, controller.signal, period), deadline]);
    } catch {
      return { status: 0 };
    } finally {
      clearTimeout(timer);
    }
  }

  async function collect(run) {
    for (const scan of run.scans) {
      while (!scan.complete && !run.pauseRequested) {
        if (run.restartRequired || !matchesBatch(run, templatesForPage())) {
          throw new Error('页面查询已变更，请恢复原查询或重新采集。');
        }
        const template = templates.get(scan.mode);
        run.activeMode = scan.mode;
        updatePanel();

        const result = await replayPage(template, scan.offset, run);
        if (currentPage() !== run.account) throw new Error('已离开原素材分析页面。');
        if (run.restartRequired || !matchesBatch(run, templatesForPage())) {
          throw new Error('页面筛选已变更，请重新采集。');
        }
        addPage(run, scan, readPage(result));
        updatePanel();

        if (!run.pauseRequested && !run.scans.every((item) => item.complete)) {
          await new Promise((resolve) => setTimeout(resolve, pageDelayMs));
        }
      }
      if (run.pauseRequested) break;
    }
  }

  async function startCollection() {
    const list = templatesForPage();
    if (!list[0] || !list[1] || dateError || batch?.phase === 'running') return;

    const previous = batch?.account === currentPage() ? batch : null;
    const resume = canResume(previous, list);
    if (!resume) {
      videoCollectionWorkbook.begin('qianchuan', currentPage() || 'default', {
        startDate: selectedPeriod.startTime.slice(0, 10),
        endDate: selectedPeriod.endTime.slice(0, 10),
      });
    }
    const run = resume ? previous : planBatch(list);
    batch = run;
    run.phase = 'running';
    run.pauseRequested = false;
    run.error = '';
    run.storageError = '';
    updatePanel();

    try {
      await collect(run);
    } catch (error) {
      run.error = `${modes[run.activeMode]?.label ?? ''} ${error.message}`.trim();
    } finally {
      run.phase = !run.restartRequired && run.scans.every((scan) => scan.complete) ? 'complete' : 'paused';
      run.activeMode = null;
      if (run.phase === 'complete') {
        run.storageError = videoCollectionWorkbook.save('qianchuan', workbookSnapshot(run))
          ? '' : '采集完成，但同步数据保存失败，请刷新页面后重新采集。';
      }
      syncAutomaticPeriod();
      updatePanel();
    }
  }

  function summarize(run) {
    const totals = { scanned: 0, matches: 0, lowImpressions: 0, lowSpend: 0, spendCents: 0, impressions: 0 };
    for (const scan of run?.scans ?? []) {
      totals.scanned += scan.offset;
      totals.matches += scan.matches.size;
      totals.lowImpressions += scan.lowImpressions.size;
      totals.lowSpend += scan.lowSpend.size;
      totals.spendCents += scan.spendCents;
      totals.impressions += scan.impressions;
    }
    return totals;
  }

  function workbookSnapshot(run) {
    const totals = summarize(run);
    const rows = [];
    for (const scan of run.scans) {
      for (const [bucket, section] of [[undefined, scan.matches], ['lowImpressions', scan.lowImpressions], ['lowSpend', scan.lowSpend]]) {
        for (const row of section.values()) {
          rows.push({
            promotionType: modes[scan.mode].label,
            materialId: row.id,
            title: row.name,
            spendYuan: row.spendCents / 100,
            impressions: row.impressions,
            ...(bucket === undefined ? {} : { bucket }),
          });
        }
      }
    }
    return {
      scope: run.account || 'default',
      shop: run.shop,
      startDate: run.startTime.slice(0, 10),
      endDate: run.endTime.slice(0, 10),
      scanned: totals.scanned,
      rows,
    };
  }

  function csvCell(value) {
    let text = String(value);
    if (/^[\t\r\n]|^\s*[=+@-]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  }

  function csvText(run) {
    const totals = summarize(run);
    const lines = [['推广类型', '素材 ID', '素材名称', '消耗（元）', '展现（次）', '视频链接']];
    for (const scan of run.scans) {
      for (const row of scan.matches.values()) {
        lines.push([modes[scan.mode].label, row.id, row.name, (row.spendCents / 100).toFixed(2), row.impressions, row.link]);
      }
    }
    lines.push(['合计', '', `${totals.matches} 条素材`, (totals.spendCents / 100).toFixed(2), totals.impressions, '']);

    return '\uFEFF' + lines.map((line) => line.map(csvCell).join(',')).join('\r\n');
  }

  function downloadCsv(run) {
    const url = URL.createObjectURL(new Blob([csvText(run)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `qianchuan-material-${run.startTime.slice(0, 10)}_${run.endTime.slice(0, 10)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function scanProgress(mode, template, scan) {
    const label = modes[mode].label;
    if (!scan || scan.total === null) return `${label} ${template ? '已捕获' : '待捕获'}`;
    const pages = scan.pages + Math.ceil((scan.total - scan.offset) / batchLimit);
    return `${label} ${scan.pages} / ${pages} 页`;
  }

  function panelView() {
    const list = templatesForPage();
    const ready = Boolean(list[0] && list[1]);
    const run = batch?.account === currentPage() ? batch : null;
    const running = run?.phase === 'running';
    const complete = run?.phase === 'complete';
    const differentScopes = list.filter((item) => item && !samePeriod(item, run ?? selectedPeriod));
    const totals = summarize(run);
    const workbookState = videoCollectionWorkbook.summary('qianchuan');
    let status = '';
    if (dateError) status = dateError;
    else if (running) status = run.pauseRequested ? '正在暂停' : '正在逐页采集，请保持页面打开。';
    else if (complete) status = run.storageError || (!run.shop && currentShop()?.name
      ? '店铺信息晚于本次采集，请重新采集以在文件名中显示店铺名。'
      : `筛选完成，低展现 ${numberFormat.format(totals.lowImpressions)} 条，低消耗 ${numberFormat.format(totals.lowSpend)} 条。`);
    else if (run?.phase === 'paused') status = run.error || '采集已暂停，进度已保留。';

    const scopeNote = differentScopes.length
      ? differentScopes.map((item) => `${modes[item.mode].label}当前页面的日期是：${periodText(item)}`).join(' ')
      : '';

    return {
      periodLabel: '统计周期',
      automation: automation?.view(),
      shopName: currentShop()?.name || '',
      periodText: periodText(run ?? selectedPeriod),
      periodAutomatic,
      startDate: selectedPeriod.startTime.slice(0, 10),
      endDate: selectedPeriod.endTime.slice(0, 10),
      running,
      pauseDisabled: Boolean(run?.pauseRequested),
      startDisabled: !ready || Boolean(dateError),
      downloadDisabled: !complete || Boolean(dateError),
      syncDisabled: !workbookState.ready,
      workbookItems: workbookState.items,
      workbookStatus: workbookState.message,
      startLabel: run ? (canResume(run, list) ? '继续采集' : '重新采集') : '开始采集',
      scopeNote,
      status,
      progress: modeCodes.map((mode, index) => {
        const scan = run?.scans[index];
        const item = list[index];
        let state = item ? 'ready' : 'waiting';
        if (scan?.complete) state = 'done';
        else if (running && run.activeMode === mode) state = 'active';
        return { key: mode, state, text: scanProgress(mode, item, scan) };
      }),
      filters: [
        `达标消耗 ≥ ${numberFormat.format(minSpend)} 元`,
        `达标展现 ≥ ${numberFormat.format(minImpressions)} 次`,
      ],
      kpis: [
        { label: '已采集', value: numberFormat.format(totals.scanned), unit: '条' },
        { label: '双达标素材', value: numberFormat.format(totals.matches), unit: '条', highlight: true },
      ],
      progressPercent: complete ? 100 : (run?.scans?.length
        ? Math.min(95, Math.round((run.scans.reduce((sum, s) => sum + s.pages, 0) / Math.max(1, run.scans.reduce((sum, s) => sum + (s.total ? Math.ceil(s.total / batchLimit) : 1), 0))) * 100))
        : 0),
      countText: [
        `已采集 ${numberFormat.format(totals.scanned)} 条`,
        `达标 ${numberFormat.format(totals.matches)} 条`,
        `消耗 ${numberFormat.format(totals.spendCents / 100)} 元`,
        `展现 ${numberFormat.format(totals.impressions)} 次`,
      ].filter(Boolean).join(' '),
    };
  }

  function applyPanelDates(startDate, endDate, automatic = false) {
    if (batch?.phase === 'running' || automation?.view().active) return;
    periodAutomatic = automatic === true;
    dateError = '';
    if (!isDate(startDate) || !isDate(endDate) || startDate > endDate) {
      dateError = '请选择有效的起止日期，结束日期须等于或晚于开始日期。';
    } else {
      const nextPeriod = {
        startTime: `${startDate} 00:00:00`,
        endTime: `${endDate} 23:59:59`,
      };
      if (!samePeriod(selectedPeriod, nextPeriod)) {
        selectedPeriod = nextPeriod;
        batch = undefined;
      }
    }
    updatePanel();
  }

  function mountPanel() {
    automation = videoCollectionSiteNavigation.create('qianchuan', {
      currentIdentity: () => ({
        name: shopProfile?.account === currentPage() ? shopProfile.name : '',
        scope: currentPage(),
        ready: Boolean(currentShop() && shopProfile?.name),
      }),
      prepare: (period) => {
        periodAutomatic = false;
        selectedPeriod = { startTime: `${period.startDate} 00:00:00`, endTime: `${period.endDate} 23:59:59` };
        dateError = '';
        const missing = modeCodes.find((mode) => !templates.get(mode));
        if (!missing) return true;
        if (!requestedModes.has(missing)) {
          const input = document.querySelector(`input.aurora-qc-radio-button-input[value="${missing}"]`);
          const control = input?.closest('label');
          if (control) {
            requestedModes.add(missing);
            control.click();
          }
        }
        return false;
      },
      collect: async () => {
        await startCollection();
        if (batch?.phase !== 'complete' || batch.error || batch.storageError) {
          throw new Error(batch?.error || batch?.storageError || '当前账户未完成采集，请重试。');
        }
        return workbookSnapshot(batch);
      },
      stop: () => { if (batch?.phase === 'running') batch.pauseRequested = true; },
      notify: () => updatePanel(),
    });
    const queuePeriod = automation.view();
    if (queuePeriod.period) {
      periodAutomatic = false;
      selectedPeriod = { startTime: `${queuePeriod.period.startDate} 00:00:00`, endTime: `${queuePeriod.period.endDate} 23:59:59` };
    }
    const controller = videoCollectionLiquidUi.mount({
      hostId: 'qianchuan-material-collector',
      config: {
        title: '素材采集',
        launcherLabel: '素材采集',
        downloadLabel: '导出 Excel',
      },
      initialPeriod: () => ({
        startDate: selectedPeriod.startTime.slice(0, 10),
        endDate: selectedPeriod.endTime.slice(0, 10),
      }),
      getView: panelView,
      isVisible: () => currentPage() !== null,
      applyDates: applyPanelDates,
      monthPeriod: () => {
        const current = recentPageMonthPeriod(templatesForPage());
        return {
          startDate: current.startTime.slice(0, 10),
          endDate: current.endTime.slice(0, 10),
        };
      },
      start: startCollection,
      pause: () => {
        if (batch?.phase !== 'running') return;
        batch.pauseRequested = true;
        updatePanel();
      },
      download: () => {
        if (batch?.account === currentPage() && batch.phase === 'complete') {
          videoCollectionWorkbook.downloadQianchuan(workbookSnapshot(batch));
        }
      },
      syncFiles: () => videoCollectionWorkbook.syncSource('qianchuan'),
      startAutomatic: () => {
        if (dateError || batch?.phase === 'running') throw new Error(dateError || '请先暂停单账户采集。');
        requestedModes.clear();
        return automation.start({ startDate: selectedPeriod.startTime.slice(0, 10), endDate: selectedPeriod.endTime.slice(0, 10) });
      },
      stopAutomatic: () => automation.stop(),
      clearAutomatic: () => automation.clear(),
      downloadAutomatic: () => automation.download(),
      syncAutomatic: () => automation.sync(),
      subscribe: (callback) => videoCollectionWorkbook.subscribe(callback),
      unsubscribe: (listeners) => videoCollectionWorkbook.unsubscribe(listeners),
    });
    updatePanel = controller.refresh;
    controller.refresh();
    if (automation.view().active && automation.view().owned) controller.open();
    return controller.open;
  }
  let openPanel;
  if (document.body) openPanel = mountPanel();
  else document.addEventListener('DOMContentLoaded', () => { openPanel = mountPanel(); }, { once: true });
  GM_registerMenuCommand('打开采集面板', () => openPanel?.());
})();

(() => {
  'use strict';

  const origin = 'https://compass.jinritemai.com';
  const pagePath = '/shop/video/self';
  const listPath = '/compass_api/shop/video/overview/video_list';
  const shopInfoPath = '/business_api/home/unify_track';
  const accountInfoPath = '/ecomauth/loginv1/get_account_info';
  const pageWindow = typeof unsafeWindow === 'object' && unsafeWindow ? unsafeWindow : window;
  const minWatchCount = 20000;
  const maxPages = 500;
  const pageDelayMs = 300;
  const requestTimeoutMs = 15000;
  const numberFormat = new Intl.NumberFormat('zh-CN');

  function onSelfVideoPage() {
    return location.origin === origin && location.pathname === pagePath;
  }

  if (!onSelfVideoPage()) {
    if (location.origin === origin) videoCollectionSiteNavigation.bootstrap('compass');
    return;
  }

  function isDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000')
      && new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value;
  }

  function currentMonthPeriod(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const date = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const yesterday = new Date(Date.UTC(Number(date.year), Number(date.month) - 1, Number(date.day) - 1));
    const endDate = yesterday.toISOString().slice(0, 10);
    return { startDate: `${endDate.slice(0, 7)}-01`, endDate };
  }

  function recentPageMonthPeriod(source) {
    const current = currentMonthPeriod();
    if (!source || source.endDate.slice(0, 7) !== current.endDate.slice(0, 7)) return current;
    const lag = (Date.parse(`${current.endDate}T00:00:00Z`)
      - Date.parse(`${source.endDate}T00:00:00Z`)) / 86400000;
    return Number.isInteger(lag) && lag >= 0 && lag <= 7
      ? { startDate: current.startDate, endDate: source.endDate }
      : current;
  }

  function samePeriod(left, right) {
    return left?.startDate === right?.startDate && left?.endDate === right?.endDate;
  }

  function periodText(period) {
    return `${period.startDate} 至 ${period.endDate}`;
  }

  function apiDate(date) {
    return `${date.replaceAll('-', '/')} 00:00:00`;
  }

  function dateFromApi(value) {
    const match = /^(\d{4})[/-](\d{2})[/-](\d{2}) 00:00:00$/.exec(String(value));
    if (!match) return '';
    const date = `${match[1]}-${match[2]}-${match[3]}`;
    return isDate(date) ? date : '';
  }

  function positiveInteger(value) {
    const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
    return Number.isSafeInteger(number) && number > 0 ? number : null;
  }

  function nonNegativeInteger(value) {
    const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
    return Number.isSafeInteger(number) && number >= 0 ? number : null;
  }

  let template;
  let automation;
  let templateRefreshStep = 0;
  let shop;
  let shopPending = false;
  let shopPendingSince = 0;
  let identityRecoveryStartedAt = 0;
  let identityRecoveryAttempted = false;
  let identityRecoveryPromise;
  let identityRecoveryError = '';
  let identityRecoveryGeneration = 0;
  let latestShopSequence = 0;
  let latestAccountSequence = 0;
  let nextSequence = 1;
  let batch;
  let selectedPeriod = currentMonthPeriod();
  let periodAutomatic = true;
  let dateError = '';
  let updatePanel = () => {};
  const accountShopNames = new Map();
  const requests = new WeakMap();
  const replayRequests = new WeakSet();

  function matchEndpoint(method, input) {
    if (String(method).toUpperCase() !== 'GET') return null;
    const url = new URL(input, location.href);
    return url.origin === origin && url.pathname === listPath ? url : null;
  }

  function replayUrl(source, pageNo, period, sourcePeriod) {
    const url = new URL(source.href);
    url.searchParams.set('begin_date', apiDate(period.startDate));
    url.searchParams.set('end_date', apiDate(period.endDate));
    if (!samePeriod(period, sourcePeriod)) url.searchParams.set('date_type', '4');
    url.searchParams.set('page_no', String(pageNo));
    url.searchParams.set('sort_field', 'watch_cnt');
    url.searchParams.set('is_asc', 'false');
    return url;
  }

  function currentShop() {
    if (shopPending || !shop) return null;
    const name = accountShopNames.get(shop.key);
    return name ? { ...shop, name } : videoCollectionWorkbook.resolveShop(shop);
  }

  function captureAccountInfo(request, result) {
    if (request.sequence !== latestAccountSequence || !onSelfVideoPage() || !succeeded(result)) return;
    const data = result.json.data;
    const identity = videoCollectionWorkbook.shopIdentity(data?.account_id);
    const name = typeof data?.account_name === 'string' ? data.account_name.trim() : '';
    if (!identity || !name) return;
    accountShopNames.set(identity.key, name);
    updatePanel();
  }

  function captureShopInfo(request, result) {
    if (request.sequence !== latestShopSequence || !onSelfVideoPage()) return;
    shopPending = false;
    shopPendingSince = 0;
    const next = succeeded(result) ? videoCollectionWorkbook.shopIdentity(result.json?.data?.shop_id) : null;
    if (shop && (!next || next.key !== shop.key)) {
      template = undefined;
      videoCollectionWorkbook.invalidate('compass');
      if (batch?.phase === 'running') {
        batch.restartRequired = true;
        batch.pauseRequested = true;
        batch.error = '当前店铺已切换，请重新查询视频明细后采集。';
      } else batch = undefined;
    }
    shop = next;
    updatePanel();
  }

  function resetIdentityRecovery() {
    identityRecoveryGeneration++;
    identityRecoveryStartedAt = 0;
    identityRecoveryAttempted = false;
    identityRecoveryPromise = undefined;
    identityRecoveryError = '';
  }

  function identityHeaderName() {
    return document.querySelector('#compass-shop-header [class*="userName-"]')?.textContent.trim() || '';
  }

  function identityResource(path) {
    const entries = pageWindow.performance?.getEntriesByType?.('resource') || [];
    for (const entry of [...entries].sort((left, right) => right.startTime - left.startTime)) {
      if (!['xmlhttprequest', 'fetch'].includes(entry.initiatorType)) continue;
      try {
        const url = new URL(entry.name);
        if (url.origin === origin && url.pathname === path && !url.username && !url.password) return url;
      } catch { /* Ignore unrelated resource entries. */ }
    }
    return null;
  }

  function requestIdentity(url) {
    return new Promise((resolve, reject) => {
      const xhr = new pageWindow.XMLHttpRequest();
      replayRequests.add(xhr);
      let settled = false;
      let timer;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (error) reject(error);
        else resolve(readXhr(xhr));
      };
      const failed = () => new Error('无法确认当前店铺，请检查登录后重新开始自动采集。');
      try {
        xhr.open('GET', url.href, true);
        xhr.withCredentials = true;
        xhr.timeout = requestTimeoutMs;
        xhr.addEventListener('loadend', () => finish(), { once: true });
        for (const event of ['error', 'timeout', 'abort']) xhr.addEventListener(event, () => finish(failed()), { once: true });
        timer = setTimeout(() => {
          finish(failed());
          xhr.abort();
        }, requestTimeoutMs);
        xhr.send();
      } catch { finish(failed()); }
    });
  }

  async function refreshIdentity() {
    if (!onSelfVideoPage()) return false;
    if (!shopPending && currentShop()?.name) return true;
    if (identityRecoveryPromise) return identityRecoveryPromise;
    if (identityRecoveryError) throw new Error(identityRecoveryError);
    if (shopPending && Date.now() - shopPendingSince < requestTimeoutMs) return false;
    if (identityRecoveryAttempted) throw new Error('无法确认当前店铺，请刷新页面后重新开始自动采集。');
    if (!identityRecoveryStartedAt) identityRecoveryStartedAt = Date.now();
    const headerName = identityHeaderName();
    const shopUrl = identityResource(shopInfoPath);
    const accountUrl = identityResource(accountInfoPath);
    if (!headerName || !shopUrl) {
      if (Date.now() - identityRecoveryStartedAt >= 10000) {
        throw new Error('未找到当前店铺的身份请求，请刷新页面后重新开始自动采集。');
      }
      return false;
    }
    identityRecoveryAttempted = true;
    const generation = identityRecoveryGeneration;
    const shopRequest = { sequence: nextSequence++ };
    latestShopSequence = shopRequest.sequence;
    shopPending = true;
    shopPendingSince = Date.now();
    template = undefined;
    templateRefreshStep = 0;
    updatePanel();
    const stillCurrent = () => generation === identityRecoveryGeneration && onSelfVideoPage()
      && identityHeaderName() === headerName && latestShopSequence === shopRequest.sequence;
    identityRecoveryPromise = (async () => {
      try {
        const result = await requestIdentity(shopUrl);
        if (!stillCurrent()) throw new Error('店铺已变化，请重新开始自动采集。');
        captureShopInfo(shopRequest, result);
        if (!shop) throw new Error('当前店铺身份校验失败，请检查登录后重试。');
        if (accountUrl) {
          const accountRequest = { sequence: nextSequence++ };
          latestAccountSequence = accountRequest.sequence;
          const accountResult = await requestIdentity(accountUrl);
          if (!stillCurrent() || latestAccountSequence !== accountRequest.sequence) {
            throw new Error('店铺已变化，请重新开始自动采集。');
          }
          if (!succeeded(accountResult)
            || videoCollectionWorkbook.shopIdentity(accountResult.json?.data?.account_id)?.key !== shop.key) {
            throw new Error('店铺身份不一致，请刷新页面后重试。');
          }
          captureAccountInfo(accountRequest, accountResult);
        }
        if (!stillCurrent() || currentShop()?.name !== headerName) {
          throw new Error('店铺名称与身份不一致，请刷新页面后重试。');
        }
        return true;
      } catch (error) {
        if (generation === identityRecoveryGeneration) {
          identityRecoveryError = error.message || '店铺身份校验失败，请重试。';
          if (latestShopSequence === shopRequest.sequence) {
            shop = undefined;
            template = undefined;
          }
        }
        throw error;
      } finally {
        if (latestShopSequence === shopRequest.sequence) {
          shopPending = false;
          shopPendingSince = 0;
        }
        if (generation === identityRecoveryGeneration) identityRecoveryPromise = undefined;
        updatePanel();
      }
    })();
    return identityRecoveryPromise;
  }

  function readTemplate(request, body, withCredentials) {
    const pageNo = positiveInteger(request.url.searchParams.get('page_no'));
    const pageSize = positiveInteger(request.url.searchParams.get('page_size'));
    const startDate = dateFromApi(request.url.searchParams.get('begin_date'));
    const endDate = dateFromApi(request.url.searchParams.get('end_date'));
    if (!pageNo || !pageSize || !startDate || !endDate || startDate > endDate) return null;

    const sourcePeriod = { startDate, endDate };
    const source = new URL(request.url.href);
    return {
      sequence: request.sequence,
      source,
      sourcePeriod,
      pageSize,
      headers: request.headers.map(([name, value]) => [name, value]),
      body,
      withCredentials,
      keyForPeriod: (period) => replayUrl(source, 1, period, sourcePeriod).href,
      replay: (nextPage, signal, period) => replayXhr({
        source, sourcePeriod, headers: request.headers, body, withCredentials,
      }, nextPage, period, signal),
    };
  }

  function readXhr(xhr) {
    let json;
    try {
      if (xhr.responseType === 'json') json = xhr.response;
      else if (xhr.responseType === '' || xhr.responseType === 'text') json = JSON.parse(xhr.responseText);
    } catch {
      // Keep the HTTP status when the response is not JSON.
    }
    return { status: xhr.status, json };
  }

  function succeeded(result) {
    return result?.status >= 200 && result.status < 300 && String(result.json?.st) === '0';
  }

  function tableFrom(result) {
    return result?.json?.data?.module_data?.core_data_0?.compass_general_table_value;
  }

  function replayXhr(source, pageNo, period, signal) {
    return new Promise((resolve, reject) => {
      const xhr = new pageWindow.XMLHttpRequest();
      replayRequests.add(xhr);
      let settled = false;
      const abort = () => xhr.abort();
      const finish = () => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', abort);
        resolve(readXhr(xhr));
      };
      try {
        const url = replayUrl(source.source, pageNo, period, source.sourcePeriod);
        xhr.open('GET', url.href, true);
        xhr.withCredentials = source.withCredentials;
        for (const [name, value] of source.headers) xhr.setRequestHeader(name, value);
        xhr.addEventListener('loadend', finish, { once: true });
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) {
          abort();
          finish();
          return;
        }
        xhr.send(source.body);
      } catch (error) {
        signal.removeEventListener('abort', abort);
        reject(error);
      }
    });
  }

  function matchesBatch(run) {
    return !shopPending && onSelfVideoPage() && template && run.queryKey === template.keyForPeriod(run);
  }

  function collectionScope() {
    const accountType = template?.source.searchParams.get('account_type') || 'default';
    const authorId = template?.source.searchParams.get('author_id') || 'default';
    return `${currentShop()?.key || 'unknown'}:${accountType}:${authorId}`;
  }

  function syncAutomaticPeriod() {
    if (!periodAutomatic || batch?.phase === 'running' || batch?.phase === 'complete') return;
    const nextPeriod = recentPageMonthPeriod(template?.sourcePeriod);
    if (!samePeriod(selectedPeriod, nextPeriod)) {
      selectedPeriod = nextPeriod;
      batch = undefined;
    }
  }

  function saveTemplate(candidate, result) {
    if (!succeeded(result) || !Array.isArray(tableFrom(result)?.data) || !onSelfVideoPage()) return;
    if (candidate.sequence < latestShopSequence) return;
    if ((template?.sequence ?? 0) > candidate.sequence) return;
    template = candidate;
    if (batch && !matchesBatch(batch)) {
      if (batch.phase === 'running') {
        batch.restartRequired = true;
        batch.pauseRequested = true;
        batch.error = '页面查询已变更，请重新采集。';
      } else {
        batch = undefined;
      }
    }
    syncAutomaticPeriod();
    updatePanel();
  }

  function observeOpen(xhr, open, args) {
    const result = open.apply(xhr, args);
    requests.delete(xhr);
    try {
      const url = onSelfVideoPage() ? matchEndpoint(args[0], args[1]) : null;
      if (url) requests.set(xhr, { url, headers: [] });
      else if (onSelfVideoPage() && String(args[0]).toUpperCase() === 'GET') {
        const infoUrl = new URL(args[1], location.href);
        if (infoUrl.origin === origin) {
          if (infoUrl.pathname === shopInfoPath) requests.set(xhr, { kind: 'shop' });
          else if (infoUrl.pathname === accountInfoPath) requests.set(xhr, { kind: 'account' });
        }
      }
    } catch {
      // Leave invalid requests to the page's original transport.
    }
    return result;
  }

  function observeSetHeader(xhr, setRequestHeader, args) {
    const result = setRequestHeader.apply(xhr, args);
    const request = requests.get(xhr);
    const [name, value] = args;
    if (request?.headers && !/^cookie2?$/i.test(name)) request.headers.push([String(name), String(value)]);
    return result;
  }

  function observeSend(xhr, send, args) {
    const request = requests.get(xhr);
    requests.delete(xhr);
    let listener;
    if (request && onSelfVideoPage()) {
      request.sequence = nextSequence++;
      if (request.kind === 'shop') {
        latestShopSequence = request.sequence;
        shopPending = true;
        shopPendingSince = Date.now();
        updatePanel();
        listener = () => captureShopInfo(request, readXhr(xhr));
      } else if (request.kind === 'account') {
        latestAccountSequence = request.sequence;
        listener = () => captureAccountInfo(request, readXhr(xhr));
      } else {
        const candidate = readTemplate(request, args[0], xhr.withCredentials);
        if (candidate) listener = () => saveTemplate(candidate, readXhr(xhr));
      }
      if (listener) {
        xhr.addEventListener('loadend', listener, { once: true });
      }
    }
    try {
      return send.apply(xhr, args);
    } catch (error) {
      if (listener) xhr.removeEventListener('loadend', listener);
      throw error;
    }
  }

  const xhrObservers = [
    ['open', observeOpen, new WeakSet()],
    ['setRequestHeader', observeSetHeader, new WeakSet()],
    ['send', observeSend, new WeakSet()],
  ];
  const captureHooks = new WeakSet();

  function installCapture() {
    if (!onSelfVideoPage()) return;
    try {
      const prototype = pageWindow.XMLHttpRequest?.prototype;
      if (!prototype) return;
      for (const [method, observe, active] of xhrObservers) {
        const current = prototype[method];
        if (typeof current !== 'function' || captureHooks.has(current)) continue;
        const hook = function (...args) {
          if (replayRequests.has(this) || active.has(this)) return current.apply(this, args);
          active.add(this);
          try {
            return observe(this, current, args);
          } finally {
            active.delete(this);
          }
        };
        captureHooks.add(hook);
        prototype[method] = hook;
      }
    } catch {
      // The page can initialize its transport later. Try again at the next interaction.
    }
  }

  installCapture();
  document.addEventListener('DOMContentLoaded', installCapture, { once: true });
  // The active XHR methods may change while the page initializes. Recheck before native queries.
  for (const event of ['pointerdown', 'keydown', 'click']) {
    document.addEventListener(event, installCapture, true);
  }

  function readPage(result) {
    if (!succeeded(result)) {
      if (result.timedOut) throw new Error('请求超过 15 秒未完成，请重新查询列表后继续。');
      if (result.status === 429) throw new Error('接口限流，请稍后继续。');
      if (result.status === 401 || result.status === 403) {
        throw new Error(`HTTP ${result.status}，请重新查询列表后继续。`);
      }
      const detail = result.status ? `HTTP ${result.status}` : '网络请求失败';
      const code = result.json?.st ?? result.json?.code;
      throw new Error(code === undefined ? `${detail}，请稍后继续。` : `${detail} 状态码 ${code}，请稍后继续。`);
    }

    const table = tableFrom(result);
    const rows = table?.data;
    const page = table?.page_result;
    const pageNo = positiveInteger(page?.page_no);
    const pageSize = positiveInteger(page?.page_size);
    const total = nonNegativeInteger(page?.total);
    if (!Array.isArray(rows) || !pageNo || !pageSize || total === null) {
      throw new Error('响应缺少有效的视频列表或分页信息。');
    }
    return { rows, pageNo, pageSize, total };
  }

  function rowData(row) {
    const video = row?.cell_info?.video?.video;
    const watchCount = nonNegativeInteger(row?.cell_info?.watch_cnt?.index_values?.value?.value);
    return {
      id: video?.video_id == null ? '' : String(video.video_id),
      title: typeof video?.video_title === 'string' && video.video_title.trim()
        ? video.video_title.trim() : '未命名视频',
      watchCount,
    };
  }

  function planBatch() {
    return {
      ...selectedPeriod,
      scope: collectionScope(),
      shop: currentShop(),
      phase: 'running',
      queryKey: template.keyForPeriod(selectedPeriod),
      pageNo: 1,
      pageSize: template.pageSize,
      total: null,
      pages: 0,
      scanned: 0,
      pageKeys: new Set(),
      matches: new Map(),
      descending: true,
      lastWatchCount: Infinity,
      firstOutside: null,
      complete: false,
    };
  }

  function canResume(run) {
    return run?.phase === 'paused' && !run.restartRequired
      && samePeriod(run, selectedPeriod) && matchesBatch(run);
  }

  function addPage(run, page) {
    if (page.pageNo !== run.pageNo || page.pageSize !== run.pageSize) {
      throw new Error('接口返回的页码或每页条数与请求不一致。');
    }
    if (run.total !== null && page.total !== run.total) {
      run.restartRequired = true;
      throw new Error('分页期间接口总量发生变化，请重新采集。');
    }
    if (run.scanned + page.rows.length > page.total || page.rows.length > page.pageSize
      || (!page.rows.length && run.scanned < page.total)) {
      throw new Error('接口未返回完整分页，请检查当前查询。');
    }

    const values = page.rows.map(rowData);
    const ids = values.map((item) => item.id);
    if (ids.length && ids.every(Boolean)) {
      const pageKey = JSON.stringify([...ids].sort());
      if (run.pageKeys.has(pageKey)) throw new Error('接口返回了重复页，已暂停以免漏采。');
      run.pageKeys.add(pageKey);
    }

    for (const [index, item] of values.entries()) {
      if (item.watchCount === null || item.watchCount > run.lastWatchCount) {
        run.descending = false;
        run.firstOutside = null;
      } else if (run.descending && run.firstOutside === null && item.watchCount <= minWatchCount) {
        run.firstOutside = {
          position: run.scanned + index + 1,
          watchCount: item.watchCount,
        };
      }
      if (item.watchCount !== null) run.lastWatchCount = item.watchCount;
      if (item.watchCount === null || item.watchCount <= minWatchCount) continue;

      const key = item.id ? `id:${item.id}` : `row:${run.pageNo}:${index}`;
      if (!run.matches.has(key)) {
        run.matches.set(key, { title: item.title, watchCount: item.watchCount });
      }
    }

    run.total = page.total;
    run.scanned += page.rows.length;
    if (page.rows.length) run.pages++;
    run.pageNo++;
    run.complete = run.scanned === page.total || (run.descending && run.firstOutside !== null);
  }

  async function replayPage(run) {
    const controller = new AbortController();
    let timer;
    const deadline = new Promise((resolve) => {
      timer = setTimeout(() => {
        resolve({ status: 0, timedOut: true });
        controller.abort();
      }, requestTimeoutMs);
    });
    try {
      return await Promise.race([template.replay(run.pageNo, controller.signal, run), deadline]);
    } catch {
      return { status: 0 };
    } finally {
      clearTimeout(timer);
    }
  }

  async function collect(run) {
    while (!run.complete && !run.pauseRequested) {
      if (run.pages >= maxPages) throw new Error(`已达到 ${maxPages} 页上限，请缩小日期范围。`);
      if (run.restartRequired || !matchesBatch(run)) {
        throw new Error('页面查询已变更，请恢复原查询或重新采集。');
      }
      updatePanel();
      const result = await replayPage(run);
      if (!onSelfVideoPage()) throw new Error('已离开自营视频明细页面。');
      if (run.restartRequired || !matchesBatch(run)) {
        throw new Error('页面查询已变更，请重新采集。');
      }
      addPage(run, readPage(result));
      updatePanel();
      if (!run.complete && !run.pauseRequested) {
        await new Promise((resolve) => setTimeout(resolve, pageDelayMs));
      }
    }
  }

  async function startCollection() {
    if (!template || shopPending || dateError || batch?.phase === 'running') return;
    const resume = canResume(batch);
    if (!resume) videoCollectionWorkbook.begin('compass', collectionScope(), selectedPeriod);
    const run = resume ? batch : planBatch();
    batch = run;
    run.phase = 'running';
    run.pauseRequested = false;
    run.error = '';
    run.storageError = '';
    updatePanel();
    try {
      await collect(run);
    } catch (error) {
      run.error = error.message;
    } finally {
      run.phase = !run.restartRequired && run.complete ? 'complete' : 'paused';
      if (run.phase === 'complete') {
        run.storageError = videoCollectionWorkbook.save('compass', workbookSnapshot(run))
          ? '' : '采集完成，但同步数据保存失败，请刷新页面后重新采集。';
      }
      syncAutomaticPeriod();
      updatePanel();
    }
  }

  function csvCell(value) {
    let text = String(value);
    if (/^[\t\r\n]|^\s*[=+@-]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  }

  function sortedMatches(run) {
    return [...(run?.matches.values() ?? [])]
      .sort((left, right) => right.watchCount - left.watchCount || left.title.localeCompare(right.title, 'zh-CN'));
  }

  function workbookSnapshot(run) {
    const name = run.shop && !shopPending && run.shop.key === shop?.key
      ? accountShopNames.get(run.shop.key) : '';
    return {
      scope: run.scope,
      shop: name ? { ...run.shop, name } : run.shop,
      startDate: run.startDate,
      endDate: run.endDate,
      scanned: run.scanned,
      rows: sortedMatches(run).map((row) => ({
        title: row.title,
        watchCount: row.watchCount,
      })),
    };
  }

  function csvText(run) {
    const lines = [['标题', '观看次数']];
    for (const row of sortedMatches(run)) lines.push([row.title, row.watchCount]);
    return '\uFEFF' + lines.map((line) => line.map(csvCell).join(',')).join('\r\n');
  }

  function downloadCsv(run) {
    const url = URL.createObjectURL(new Blob([csvText(run)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `compass-self-video-${run.startDate}_${run.endDate}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function progressText(run) {
    if (!template) return '自营视频 待捕获';
    if (!run || run.total === null) return '自营视频 已捕获';
    if (run.firstOutside !== null) {
      return `自营视频 ${run.pages} 页 第 ${numberFormat.format(run.firstOutside.position)} 条观看次数 ${numberFormat.format(run.firstOutside.watchCount)} 次，不大于 ${numberFormat.format(minWatchCount)} 次`;
    }
    const totalPages = Math.ceil(run.total / run.pageSize);
    return `自营视频 ${run.pages} / ${numberFormat.format(totalPages)} 页`;
  }

  function panelView() {
    const run = batch;
    const running = run?.phase === 'running';
    const complete = run?.phase === 'complete';
    const differentScope = template && !samePeriod(template.sourcePeriod, run ?? selectedPeriod);
    const workbookState = videoCollectionWorkbook.summary('compass');
    const identityStatus = identityRecoveryError || (identityRecoveryPromise
      ? '正在重新确认店铺身份。'
      : shopPending
        ? (Date.now() - shopPendingSince < requestTimeoutMs ? '正在等待店铺身份响应。' : '店铺身份响应超时，等待重新确认。')
        : !currentShop()?.name
          ? (shop ? '已确认店铺身份，等待店铺名称。' : '尚未捕获店铺身份请求。')
          : '');
    let status = '';

    if (dateError) status = dateError;
    else if (running) status = run.pauseRequested ? '正在暂停' : '正在逐页采集，请保持页面打开。';
    else if (complete) status = run.storageError || (!run.shop && currentShop()?.name
      ? '店铺信息晚于本次采集，请重新采集以在文件名中显示店铺名。'
      : '自营视频筛选完成，可以导出 Excel。');
    else if (run?.phase === 'paused') status = run.error || '采集已暂停，进度已保留。';
    else if (identityStatus) status = identityStatus;
    else if (!template) status = '请刷新页面或重新查询视频明细，等待捕获列表请求。';

    return {
      periodLabel: '采集日期',
      automation: automation?.view(),
      shopName: currentShop()?.name || '',
      identityStatus,
      periodText: periodText(run ?? selectedPeriod),
      periodAutomatic,
      startDate: selectedPeriod.startDate,
      endDate: selectedPeriod.endDate,
      running,
      pauseDisabled: Boolean(run?.pauseRequested),
      startDisabled: !template || shopPending || Boolean(dateError),
      downloadDisabled: !complete || Boolean(dateError),
      syncDisabled: !workbookState.ready,
      workbookItems: workbookState.items,
      workbookStatus: workbookState.message,
      startLabel: run ? (canResume(run) ? '继续采集' : '重新采集') : '开始采集',
      scopeNote: differentScope
        ? `当前页面的日期是：${periodText(template.sourcePeriod)}`
        : '',
      status,
      progress: [{
        key: 'self-video',
        state: !template ? 'waiting' : complete ? 'done' : running ? 'active' : 'ready',
        text: progressText(run),
      }],
      filters: [`观看次数 > ${numberFormat.format(minWatchCount)} 次`],
      kpis: [
        { label: '已采集', value: numberFormat.format(run?.scanned ?? 0), unit: '条' },
        { label: '达标视频', value: numberFormat.format(run?.matches.size ?? 0), unit: '条', highlight: true },
      ],
      progressPercent: complete ? 100 : (run?.total
        ? Math.min(95, Math.round((run.pages / Math.max(1, Math.ceil(run.total / run.pageSize))) * 100))
        : 0),
      countText: [
        `已采集 ${numberFormat.format(run?.scanned ?? 0)} 条`,
        `达标 ${numberFormat.format(run?.matches.size ?? 0)} 条`,
      ].filter(Boolean).join(' '),
    };
  }

  function applyPanelDates(startDate, endDate, automatic = false) {
    if (batch?.phase === 'running' || automation?.view().active) return;
    periodAutomatic = automatic === true;
    dateError = '';
    if (!isDate(startDate) || !isDate(endDate) || startDate > endDate) {
      dateError = '请选择有效的起止日期，结束日期须等于或晚于开始日期。';
    } else {
      const nextPeriod = { startDate, endDate };
      if (!samePeriod(selectedPeriod, nextPeriod)) {
        selectedPeriod = nextPeriod;
        batch = undefined;
      }
    }
    updatePanel();
  }

  function mountPanel() {
    automation = videoCollectionSiteNavigation.create('compass', {
      refreshIdentity,
      currentIdentity: () => ({
        name: currentShop()?.name || '',
        scope: collectionScope(),
        ready: Boolean(!shopPending && currentShop()?.name),
      }),
      prepare: (period) => {
        periodAutomatic = false;
        selectedPeriod = { ...period };
        dateError = '';
        if (template && !shopPending) return true;
        if (!shopPending && templateRefreshStep < 2) {
          const label = templateRefreshStep === 0 ? '象限图' : '列表';
          const tab = [...document.querySelectorAll('[role="tab"]')].find((element) => element.textContent.trim() === label);
          if (tab) {
            templateRefreshStep++;
            tab.click();
          }
        }
        return false;
      },
      collect: async () => {
        await startCollection();
        if (batch?.phase !== 'complete' || batch.error || batch.storageError) {
          throw new Error(batch?.error || batch?.storageError || '当前店铺未完成采集，请重试。');
        }
        return workbookSnapshot(batch);
      },
      stop: () => { if (batch?.phase === 'running') batch.pauseRequested = true; },
      notify: () => updatePanel(),
    });
    const queuePeriod = automation.view();
    if (queuePeriod.period) {
      periodAutomatic = false;
      selectedPeriod = { ...queuePeriod.period };
    }
    const controller = videoCollectionLiquidUi.mount({
      hostId: 'compass-self-video-collector',
      config: {
        title: '自营视频采集',
        launcherLabel: '自营视频采集',
        downloadLabel: '导出 Excel',
      },
      initialPeriod: () => ({
        startDate: selectedPeriod.startDate,
        endDate: selectedPeriod.endDate,
      }),
      getView: panelView,
      isVisible: onSelfVideoPage,
      applyDates: applyPanelDates,
      monthPeriod: () => recentPageMonthPeriod(template?.sourcePeriod),
      start: startCollection,
      pause: () => {
        if (batch?.phase !== 'running') return;
        batch.pauseRequested = true;
        updatePanel();
      },
      download: () => {
        if (batch?.phase === 'complete') {
          videoCollectionWorkbook.downloadCompass(workbookSnapshot(batch));
        }
      },
      syncFiles: () => videoCollectionWorkbook.syncSource('compass'),
      startAutomatic: () => {
        if (dateError || batch?.phase === 'running') throw new Error(dateError || '请先暂停单店铺采集。');
        resetIdentityRecovery();
        templateRefreshStep = 0;
        return automation.start({ ...selectedPeriod });
      },
      stopAutomatic: () => automation.stop(),
      clearAutomatic: () => automation.clear(),
      downloadAutomatic: () => automation.download(),
      syncAutomatic: () => automation.sync(),
      subscribe: (callback) => videoCollectionWorkbook.subscribe(callback),
      unsubscribe: (listeners) => videoCollectionWorkbook.unsubscribe(listeners),
    });
    updatePanel = controller.refresh;
    controller.refresh();
    if (automation.view().active && automation.view().owned) controller.open();
    return controller.open;
  }
  let openPanel;
  if (document.body) openPanel = mountPanel();
  else document.addEventListener('DOMContentLoaded', () => { openPanel = mountPanel(); }, { once: true });
  GM_registerMenuCommand('打开自营视频采集面板', () => openPanel?.());
})();
