const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const userscriptPath = path.join(__dirname, '..', 'qianchuan-material-collector.user.js');
const userscriptSource = fs.readFileSync(userscriptPath, 'utf8');

class FakeXhr {
  open() {}
  setRequestHeader() {}
  send() {}
  abort() {}
  addEventListener() {}
  removeEventListener() {}
}

function fixedDate(now) {
  return class extends Date {
    constructor(...args) {
      super(...(args.length ? args : [now]));
    }

    static now() {
      return Date.parse(now);
    }
  };
}

function loadQianchuanModule(globals = {}) {
  const originMarker = "const origin = 'https://qianchuan.jinritemai.com';";
  const originIndex = userscriptSource.indexOf(originMarker);
  const opening = userscriptSource.lastIndexOf('(() => {', originIndex);
  const closing = userscriptSource.indexOf('\n})();', opening);
  assert.notEqual(opening, -1, 'Qianchuan IIFE opening marker must exist');
  assert.notEqual(closing, -1, 'Qianchuan IIFE closing marker must exist');
  const exports = `
    globalThis.__qianchuanTest = { addPage, csvText, currentShop, panelView, planBatch, summarize, workbookSnapshot };
  `;
  const sharedOpening = userscriptSource.indexOf('const videoCollectionWorkbook = (() => {');
  const sharedClosing = userscriptSource.indexOf('\n})();', sharedOpening) + '\n})();'.length;
  const source = `${userscriptSource.slice(sharedOpening, sharedClosing)}\n${userscriptSource.slice(opening, closing)}\n${exports}${userscriptSource.slice(closing, closing + '\n})();'.length)}`;
  const sandbox = {
    AbortController,
    Blob,
    Date,
    Intl,
    Map,
    Object,
    Request,
    Set,
    URL,
    URLSearchParams,
    WeakMap,
    WeakSet,
    clearTimeout,
    console,
    document: { body: null, addEventListener() {} },
    fetch() {},
    GM_registerMenuCommand() {},
    location: {
      href: 'https://qianchuan.jinritemai.com/dataV3/roi2-material-analysis?aavid=advertiser-a',
      origin: 'https://qianchuan.jinritemai.com',
      pathname: '/dataV3/roi2-material-analysis',
      search: '?aavid=advertiser-a',
    },
    setTimeout,
    XMLHttpRequest: class extends FakeXhr {},
    ...globals,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: userscriptPath });
  return { ...sandbox.__qianchuanTest, page: sandbox };
}

function loadCompassModule({ pageWindow, document = { body: null, addEventListener() {} }, dateClass = Date, globals = {} } = {}) {
  const source = userscriptSource;
  const closing = source.lastIndexOf('\n})();');
  assert.notEqual(closing, -1, 'Compass IIFE closing marker must exist');
  const exports = `
    globalThis.__compassTest = {
      addPage,
      csvText,
      currentMonthPeriod,
      currentShop,
      refreshIdentity,
      resetIdentityRecovery,
      capturedTemplate: () => template,
      capturedBatch: () => batch,
      setBatch: (value) => { batch = value; },
      panelView,
      planBatch,
      readPage,
      recentPageMonthPeriod,
      replayUrl,
      rowData,
      startCollection,
      workbookSnapshot,
    };
  `;
  const instrumented = `${source.slice(0, closing)}\n${exports}${source.slice(closing)}`;
  const sandbox = {
    AbortController,
    Blob,
    Date: dateClass,
    Intl,
    Map,
    Object,
    Set,
    URL,
    WeakMap,
    WeakSet,
    clearTimeout,
    console,
    document,
    GM_registerMenuCommand() {},
    location: {
      href: 'https://compass.jinritemai.com/shop/video/self',
      origin: 'https://compass.jinritemai.com',
      pathname: '/shop/video/self',
      search: '',
    },
    setTimeout,
    unsafeWindow: pageWindow,
    ...globals,
  };
  sandbox.window = sandbox;
  sandbox.XMLHttpRequest = class extends FakeXhr {};
  vm.createContext(sandbox);
  vm.runInContext(instrumented, sandbox, { filename: userscriptPath });
  return sandbox.__compassTest;
}

function loadSharedUiModule(globals = {}) {
  const opening = userscriptSource.indexOf('const videoCollectionLiquidUi = (() => {');
  const closing = userscriptSource.indexOf('\n})();', opening);
  assert.notEqual(opening, -1, 'Shared UI IIFE opening marker must exist');
  assert.notEqual(closing, -1, 'Shared UI IIFE closing marker must exist');
  const source = userscriptSource.slice(opening, closing + '\n})();'.length);
  const sandbox = { console, ...globals };
  vm.createContext(sandbox);
  vm.runInContext(`${source}\nglobalThis.__sharedUiTest = videoCollectionLiquidUi;`, sandbox, {
    filename: userscriptPath,
  });
  return sandbox.__sharedUiTest;
}

function loadWorkbookModule({ dateClass = fixedDate('2026-12-02T06:30:05Z'), globals = {} } = {}) {
  const opening = userscriptSource.indexOf('const videoCollectionWorkbook = (() => {');
  const closing = userscriptSource.indexOf('\n})();', opening);
  assert.notEqual(opening, -1, 'Workbook IIFE opening marker must exist');
  assert.notEqual(closing, -1, 'Workbook IIFE closing marker must exist');
  const source = userscriptSource.slice(opening, closing + '\n})();'.length);
  const store = new Map();
  const downloads = [];
  const listeners = new Map();
  let nextListener = 1;
  const encodeCell = ({ r, c }) => `${String.fromCharCode(65 + c)}${r + 1}`;
  const XLSX = {
    utils: {
      encode_cell: encodeCell,
      book_new: () => ({ SheetNames: [], Sheets: {} }),
      aoa_to_sheet(rows) {
        const sheet = { __rows: rows };
        const columns = Math.max(1, ...rows.map((row) => row.length));
        sheet['!ref'] = `A1:${encodeCell({ r: Math.max(0, rows.length - 1), c: columns - 1 })}`;
        rows.forEach((row, r) => row.forEach((value, c) => {
          sheet[encodeCell({ r, c })] = { v: value, t: typeof value === 'number' ? 'n' : 's' };
        }));
        return sheet;
      },
      book_append_sheet(workbook, sheet, name) {
        workbook.SheetNames.push(name);
        workbook.Sheets[name] = sheet;
      },
    },
    writeFileXLSX(workbook, filename, options) {
      downloads.push({ workbook, filename, options });
    },
  };
  const sandbox = {
    Date: dateClass,
    Intl,
    XLSX,
    setTimeout,
    clearTimeout,
    GM_getValue: (key, fallback) => store.has(key) ? store.get(key) : fallback,
    GM_setValue: (key, value) => store.set(key, value),
    GM_deleteValue: (key) => store.delete(key),
    GM_addValueChangeListener(key, callback) {
      const id = nextListener++;
      listeners.set(id, { callback, key });
      return id;
    },
    GM_removeValueChangeListener: (id) => listeners.delete(id),
    ...globals,
  };
  vm.createContext(sandbox);
  vm.runInContext(`${source}\nglobalThis.__workbookTest = videoCollectionWorkbook;`, sandbox, {
    filename: userscriptPath,
  });
  return { downloads, listeners, module: sandbox.__workbookTest, store };
}

function videoRow(id, title, watchCount) {
  return {
    cell_info: {
      video: { video: { video_id: id, video_title: title } },
      watch_cnt: { index_values: { value: { value: watchCount } } },
    },
  };
}

function runState(pageSize = 3) {
  return {
    pageNo: 1,
    pageSize,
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

const compass = loadCompassModule();
const qianchuan = loadQianchuanModule();
const sharedUi = loadSharedUiModule();
const workbook = loadWorkbookModule();

test('userscript pins Vue, Element Plus, and SheetJS with persistent themes', () => {
  const vueBridge = 'data:text/javascript;base64,Y29uc3QgX192Y0dsb2JhbCA9IGdsb2JhbFRoaXM7IGNvbnN0IF9fdmNQYWdlR2xvYmFsID0gdHlwZW9mIHVuc2FmZVdpbmRvdyA9PT0gJ29iamVjdCcgPyB1bnNhZmVXaW5kb3cgOiBfX3ZjR2xvYmFsOyBjb25zdCBfX3ZjSGFkVnVlID0gT2JqZWN0Lmhhc093bihfX3ZjR2xvYmFsLCAnVnVlJyk7IGNvbnN0IF9fdmNPbGRWdWUgPSBfX3ZjR2xvYmFsLlZ1ZTsgY29uc3QgX192Y0hhZEVsZW1lbnRQbHVzID0gT2JqZWN0Lmhhc093bihfX3ZjR2xvYmFsLCAnRWxlbWVudFBsdXMnKTsgY29uc3QgX192Y09sZEVsZW1lbnRQbHVzID0gX192Y0dsb2JhbC5FbGVtZW50UGx1czsgY29uc3QgX192Y0hhZFBhZ2VWdWUgPSBPYmplY3QuaGFzT3duKF9fdmNQYWdlR2xvYmFsLCAnVnVlJyk7IGNvbnN0IF9fdmNPbGRQYWdlVnVlID0gX192Y1BhZ2VHbG9iYWwuVnVlOyBjb25zdCBfX3ZjSGFkUGFnZUVsZW1lbnRQbHVzID0gT2JqZWN0Lmhhc093bihfX3ZjUGFnZUdsb2JhbCwgJ0VsZW1lbnRQbHVzJyk7IGNvbnN0IF9fdmNPbGRQYWdlRWxlbWVudFBsdXMgPSBfX3ZjUGFnZUdsb2JhbC5FbGVtZW50UGx1czsgX192Y0dsb2JhbC5WdWUgPSBWdWU7IF9fdmNQYWdlR2xvYmFsLlZ1ZSA9IFZ1ZTs=';
  const elementBridge = 'data:text/javascript;base64,Y29uc3QgRWxlbWVudFBsdXMgPSBfX3ZjR2xvYmFsLkVsZW1lbnRQbHVzOyBfX3ZjUGFnZUdsb2JhbC5FbGVtZW50UGx1cyA9IEVsZW1lbnRQbHVzOyBjb25zdCBfX3ZjUmVzdG9yZUZyYW1ld29ya0dsb2JhbHMgPSAoKSA9PiB7IGlmIChfX3ZjSGFkVnVlKSBfX3ZjR2xvYmFsLlZ1ZSA9IF9fdmNPbGRWdWU7IGVsc2UgZGVsZXRlIF9fdmNHbG9iYWwuVnVlOyBpZiAoX192Y0hhZEVsZW1lbnRQbHVzKSBfX3ZjR2xvYmFsLkVsZW1lbnRQbHVzID0gX192Y09sZEVsZW1lbnRQbHVzOyBlbHNlIGRlbGV0ZSBfX3ZjR2xvYmFsLkVsZW1lbnRQbHVzOyBpZiAoX192Y0hhZFBhZ2VWdWUpIF9fdmNQYWdlR2xvYmFsLlZ1ZSA9IF9fdmNPbGRQYWdlVnVlOyBlbHNlIGRlbGV0ZSBfX3ZjUGFnZUdsb2JhbC5WdWU7IGlmIChfX3ZjSGFkUGFnZUVsZW1lbnRQbHVzKSBfX3ZjUGFnZUdsb2JhbC5FbGVtZW50UGx1cyA9IF9fdmNPbGRQYWdlRWxlbWVudFBsdXM7IGVsc2UgZGVsZXRlIF9fdmNQYWdlR2xvYmFsLkVsZW1lbnRQbHVzOyB9Ow==';
  const dependencies = [
    'https://cdn.jsdelivr.net/npm/vue@3.5.46/dist/vue.global.prod.js#sha256-wuS4iOy7EseyT9Xov2VIPOqrc8N7eUAveWgCOXftPoE=',
    'https://cdn.jsdelivr.net/npm/element-plus@2.14.8/dist/index.full.min.js#sha256-D/7wpbpse4CCbLyQwzY2KGIjP5bvtkEHnzgXXJyOebI=',
    'https://cdn.jsdelivr.net/npm/element-plus@2.14.8/dist/index.css#sha256-9vVHqUarXedNRDZ6BVb0lN1jDGdZmtT2amrCAKhegKY=',
    'https://cdn.jsdelivr.net/npm/element-plus@2.14.8/theme-chalk/dark/css-vars.css#sha256-KOclPpHatx0lmXDXwrIWdM7/op+kRvWWikCTMhUWFgA=',
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.mini.min.js#sha256-DLNT+DDXKIOFSSyD0newWN3qxmTKUc8Tk6of0+K3CTk=',
  ];
  for (const dependency of dependencies) assert.ok(userscriptSource.includes(dependency));
  const vueIndex = userscriptSource.indexOf(dependencies[0]);
  const vueBridgeIndex = userscriptSource.indexOf(vueBridge);
  const elementIndex = userscriptSource.indexOf(dependencies[1]);
  const elementBridgeIndex = userscriptSource.indexOf(elementBridge);
  assert.ok(vueIndex < vueBridgeIndex && vueBridgeIndex < elementIndex && elementIndex < elementBridgeIndex);
  assert.match(userscriptSource, /Vue\.createApp/);
  assert.doesNotMatch(userscriptSource, /vc-result-table|vc-table-scroll/);
  assert.match(userscriptSource, /GM_getValue\(themeKey, 'sun'\)/);
  assert.doesNotMatch(userscriptSource, /function panelMarkup/);
});

test('userscript points to the same stable GitHub file for update checks and downloads', () => {
  const metadata = userscriptSource.split('// ==/UserScript==', 1)[0];
  const fields = new Map([...metadata.matchAll(/^\/\/ @(version|updateURL|downloadURL)\s+(\S+)$/gm)]
    .map(([, name, value]) => [name, value]));
  const scriptUrl = 'https://raw.githubusercontent.com/xiaomingxinggit/VideoCollection/main/qianchuan-material-collector.user.js';
  assert.match(fields.get('version'), /^\d+\.\d+\.\d+$/);
  assert.equal(fields.get('updateURL'), scriptUrl);
  assert.equal(fields.get('downloadURL'), scriptUrl);
});

test('shared panel removes the launcher logo and supports drag with edge snapping', () => {
  assert.doesNotMatch(userscriptSource, /vc-launcher-orb/);
  assert.match(userscriptSource, /@pointerdown="startDrag\('launcher', \$event\)"/);
  assert.match(userscriptSource, /<header class="vc-header" @pointerdown="startDrag\('panel', \$event\)">/);
  assert.match(userscriptSource, /video-collection-liquid-position/);
  assert.match(userscriptSource, /syncing \? '同步中…' : '同步'/);
  assert.match(userscriptSource, /v-for="item in view\.workbookItems"/);
  assert.match(userscriptSource, /options\.subscribe\?\.\(\(\) => this\.sync\(\)\)/);

  const fit = (position) => JSON.parse(JSON.stringify(sharedUi.fitFloatingPosition(
    position,
    { width: 200, height: 100 },
    { width: 1000, height: 800 },
  )));
  assert.deepEqual(fit({ x: 20, y: 30 }), { x: 12, y: 12 });
  assert.deepEqual(fit({ x: 780, y: 680 }), { x: 788, y: 688 });
  assert.deepEqual(fit({ x: 400, y: 350 }), { x: 400, y: 350 });
  assert.deepEqual(fit({ x: 2000, y: -100 }), { x: 788, y: 12 });
});

test('floating controls fit short windows and only persist dragged positions', () => {
  assert.match(userscriptSource, /\.vc-launcher\s*\{\s*top: clamp\(\s*var\(--vc-floating-gap\),\s*200px,\s*calc\(100dvh - var\(--vc-floating-gap\) - 220px\)\s*\);/);
  assert.match(userscriptSource, /top: var\(--vc-floating-gap\);\s*width: [^;]+;\s*max-height: calc\(100dvh - 2 \* var\(--vc-floating-gap\)\);/);
  assert.match(userscriptSource, /\.vc-launcher,\s*\.vc-panel\s*\{ --vc-floating-gap: 12px; \}/);
  assert.match(userscriptSource, /:style="floatingStyle\('panel'\)"/);
  assert.match(userscriptSource, /positionKeyPrefix = 'video-collection-liquid-position:v2'/);
  assert.match(userscriptSource, /floatingStyle\(kind\) \{\s*const position = this\.positions\[kind\];\s*if \(!position\) return undefined;/);
  assert.equal([...userscriptSource.matchAll(/storeFloatingPosition\(positionKeys\[/g)].length, 1);
  assert.match(userscriptSource, /storeFloatingPosition\(positionKeys\[drag\.kind\], position\)/);
});

test('userscript bridges Vue into Element Plus and restores globals on skipped Compass pages', () => {
  const bridges = [...userscriptSource.matchAll(/@require\s+(data:text\/javascript;base64,\S+)/g)]
    .map((match) => Buffer.from(match[1].split(',')[1], 'base64').toString('utf8'))
    .filter((source) => source.includes('__vcGlobal'));
  assert.equal(bridges.length, 2);

  const pageVue = { page: 'vue' };
  const pageElementPlus = { page: 'element-plus' };
  const sandboxVue = { sandbox: 'vue' };
  const sandboxElementPlus = { sandbox: 'element-plus' };
  const pageWindow = { Vue: pageVue, ElementPlus: pageElementPlus };
  const sandbox = {
    pageVue,
    pageElementPlus,
    Vue: sandboxVue,
    ElementPlus: sandboxElementPlus,
    unsafeWindow: pageWindow,
    location: new URL('https://compass.jinritemai.com/shop/video/overview'),
    document: { body: null, addEventListener() {} },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`
    (() => {
      var Vue = { runtime: 'vue' };
      ${bridges[0]}
      globalThis.ElementPlus = { runtime: 'element-plus', vue: globalThis.Vue };
      ${bridges[1]}
      globalThis.__bridgeBeforeCleanup = {
        Vue: globalThis.Vue,
        ElementPlus: globalThis.ElementPlus,
        pageVue: unsafeWindow.Vue,
        pageElementPlus: unsafeWindow.ElementPlus,
      };
      globalThis.__bridgeResult = { Vue, ElementPlus };
      ${userscriptSource}
    })();
  `, sandbox);

  assert.equal(sandbox.__bridgeResult.ElementPlus.vue, sandbox.__bridgeResult.Vue);
  assert.equal(sandbox.__bridgeBeforeCleanup.Vue, sandbox.__bridgeResult.Vue);
  assert.equal(sandbox.__bridgeBeforeCleanup.ElementPlus, sandbox.__bridgeResult.ElementPlus);
  assert.equal(sandbox.__bridgeBeforeCleanup.pageVue, sandbox.__bridgeResult.Vue);
  assert.equal(sandbox.__bridgeBeforeCleanup.pageElementPlus, sandbox.__bridgeResult.ElementPlus);
  assert.equal(sandbox.Vue, sandboxVue);
  assert.equal(sandbox.ElementPlus, sandboxElementPlus);
  assert.equal(pageWindow.Vue, pageVue);
  assert.equal(pageWindow.ElementPlus, pageElementPlus);
});

test('userscript loads SheetJS between bridges and restores the page global', () => {
  const sheetDependency = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.mini.min.js#sha256-DLNT+DDXKIOFSSyD0newWN3qxmTKUc8Tk6of0+K3CTk=';
  const sheetBridges = [...userscriptSource.matchAll(/@require\s+(data:text\/javascript;base64,\S+)/g)]
    .map((match) => ({
      encoded: match[1],
      source: Buffer.from(match[1].split(',')[1], 'base64').toString('utf8'),
    }))
    .filter((item) => item.source.includes('__vcSheetPageGlobal'));
  assert.equal(sheetBridges.length, 2);
  const beforeIndex = userscriptSource.indexOf(sheetBridges[0].encoded);
  const libraryIndex = userscriptSource.indexOf(sheetDependency);
  const afterIndex = userscriptSource.indexOf(sheetBridges[1].encoded);
  assert.ok(beforeIndex < libraryIndex && libraryIndex < afterIndex);

  const pageXlsx = { page: 'xlsx' };
  const sandbox = { pageXlsx, unsafeWindow: { XLSX: pageXlsx } };
  vm.createContext(sandbox);
  vm.runInContext(`
    (() => {
      ${sheetBridges[0].source}
      var XLSX = { runtime: 'xlsx' };
      unsafeWindow.XLSX = XLSX;
      ${sheetBridges[1].source}
      globalThis.__sheetBridgeResult = { local: XLSX, page: unsafeWindow.XLSX };
    })();
  `, sandbox);
  assert.equal(sandbox.__sheetBridgeResult.local.runtime, 'xlsx');
  assert.equal(sandbox.__sheetBridgeResult.page, pageXlsx);
});

test('shared storage combines matching page snapshots into a workbook', () => {
  const qianchuan = {
    scope: 'advertiser-a',
    startDate: '2026-11-01',
    endDate: '2026-11-25',
    scanned: 200,
    rows: [{
      promotionType: '推直播间',
      materialId: 'm1',
      title: '=保留为标题',
      spendYuan: 1234.56,
      impressions: 45678,
      videoUrl: 'https://example.com/video.mp4?token=secret',
      headers: { cookie: 'secret' },
    }],
  };
  const compassSnapshot = {
    scope: 'shop-a',
    startDate: '2026-11-01',
    endDate: '2026-11-25',
    scanned: 100,
    rows: [{
      title: '自营视频', watchCount: 30001, signedUrl: 'https://example.com/?a_bogus=secret',
    }],
  };

  assert.equal(workbook.module.save('qianchuan', qianchuan), true);
  assert.equal(workbook.store.size, 1);
  assert.equal(workbook.module.summary().ready, false);
  assert.doesNotMatch(
    [...workbook.store.values()].join('\n'),
    /videoUrl|msToken|a_bogus|headers|advertiser-a|shop-a/,
  );
  assert.equal(workbook.module.save('compass', { ...compassSnapshot, endDate: '2026-11-24' }), true);
  assert.equal(workbook.store.size, 2);
  assert.equal(workbook.module.summary().ready, false);
  assert.match(workbook.module.summary().message, /日期不一致/);

  assert.equal(workbook.module.save('compass', compassSnapshot), true);
  const state = workbook.module.summary();
  assert.equal(state.ready, true);
  assert.deepEqual(JSON.parse(JSON.stringify(state.items.map((item) => item.state))), ['done', 'done']);
  const result = workbook.module.buildWorkbook(state);
  const sheetNames = ['千川素材', '千川低展现', '千川低消耗', '自营视频'];
  assert.deepEqual(result.SheetNames, sheetNames);
  assert.equal(result.Sheets['千川素材'].D2.v, 1234.56);
  assert.equal(result.Sheets['千川素材'].D2.t, 'n');
  assert.equal(result.Sheets['千川素材'].E2.v, 45678);
  assert.equal(result.Sheets['自营视频'].B2.v, 30001);
  assert.equal(result.Sheets['自营视频'].B2.t, 'n');

  const filename = workbook.module.downloadCombined();
  assert.equal(filename, '店铺未识别-抖店+千川-2026-12-02_14-30-05.xlsx');
  assert.equal(workbook.downloads.length, 1);
  assert.deepEqual(workbook.downloads[0].workbook.SheetNames, sheetNames);
  assert.deepEqual(JSON.parse(JSON.stringify(workbook.downloads[0].options)), { compression: true });
});

test('combined workbook rejects snapshots collected more than 24 hours apart', () => {
  const isolated = loadWorkbookModule();
  const period = { startDate: '2026-11-01', endDate: '2026-11-25' };
  assert.equal(isolated.module.save('qianchuan', {
    scope: 'advertiser-a', ...period, scanned: 0, rows: [],
  }), true);
  assert.equal(isolated.module.save('compass', {
    scope: 'shop-a', ...period, scanned: 0, rows: [],
  }), true);

  const key = 'video-collection:qianchuan:v1';
  const snapshot = JSON.parse(isolated.store.get(key));
  snapshot.collectedAt = new Date(Date.parse(snapshot.collectedAt) - (25 * 60 * 60 * 1000)).toISOString();
  isolated.store.set(key, JSON.stringify(snapshot));

  const state = isolated.module.summary();
  assert.equal(state.ready, false);
  assert.match(state.message, /超过 24 小时/);
  assert.throws(() => isolated.module.buildWorkbook(state), /超过 24 小时/);
});

test('Qianchuan snapshot maps both promotion types without persisting signed links', () => {
  const run = {
    account: 'advertiser-a',
    startTime: '2026-11-01 00:00:00',
    endTime: '2026-11-25 23:59:59',
    scans: [
      {
        mode: '2', offset: 10, spendCents: 123456, impressions: 45678,
        matches: new Map([['live', {
          id: 'live-1', name: '直播素材', spendCents: 123456, impressions: 45678,
          link: 'https://example.com/video.mp4?token=secret',
        }]]),
        lowImpressions: new Map(), lowSpend: new Map(),
      },
      {
        mode: '1', offset: 8, spendCents: 200000, impressions: 50000,
        matches: new Map([['product', {
          id: 'product-1', name: '商品素材', spendCents: 200000, impressions: 50000,
          link: 'https://example.com/product.mp4?token=secret',
        }]]),
        lowImpressions: new Map(), lowSpend: new Map(),
      },
    ],
  };
  const snapshot = JSON.parse(JSON.stringify(qianchuan.workbookSnapshot(run)));
  assert.equal(snapshot.scope, 'advertiser-a');
  assert.equal(snapshot.scanned, 18);
  assert.deepEqual(snapshot.rows.map((row) => row.promotionType), ['推直播间', '推商品']);
  assert.equal(snapshot.rows[0].spendYuan, 1234.56);
  assert.equal(snapshot.rows[0].impressions, 45678);
  assert.ok(snapshot.rows.every((row) => !Object.hasOwn(row, 'videoUrl')));
  assert.doesNotMatch(JSON.stringify(snapshot), /token=secret/);

  const csv = qianchuan.csvText(run);
  assert.match(csv, /"推直播间"/);
  assert.match(csv, /"推商品"/);
  assert.match(csv, /"合计"/);
});

test('Qianchuan scans later pages, applies three disjoint thresholds, and deduplicates within each promotion', () => {
  const run = qianchuan.planBatch(['2', '1'].map((mode) => ({ mode, keyForPeriod: () => mode })));
  const [live, product] = run.scans;
  const material = (id, spend, impressions) => ({
    Dimensions: { material_id: { Value: id }, material_name_v2: { Value: id } },
    Metrics: {
      stat_cost_for_roi2: { Value: spend },
      live_show_count_for_roi2_v2: { Value: impressions },
      product_show_count_for_roi2: { Value: impressions },
    },
  });
  const first = [
    material('zero-spend', 0, 21000),
    material('later-qualified', 950, 20500),
    material('low-spend', 999.99, 20001),
    material('both-boundaries', 1000, 20000),
    material('impression-boundary', 999.99, 20000),
    material('spend-boundary', 1000, 19999),
    material('low-impressions', 1000.01, 19999),
    material('both-low', 999.99, 19999),
  ];
  const second = [
    material('later-qualified', 1010, 20000),
    material('low-spend', 1800, 1000),
    material('late-low-impressions', 2400, 0),
    material('bad-impressions', 2600, -1),
    material('bad-spend', -1, 38000),
    material('non-integer-impressions', 2600, 999.5),
    material('non-finite-spend', Infinity, 38000),
  ];
  const total = first.length + second.length;
  qianchuan.addPage(run, live, { total, rows: first });
  assert.equal(live.complete, false);
  assert.equal(live.offset, first.length);
  qianchuan.addPage(run, live, { total, rows: second });
  assert.equal(live.complete, true);
  assert.equal(live.offset, total);
  qianchuan.addPage(run, product, { total: 1, rows: [material('low-spend', 1400, 30000)] });

  const snapshot = JSON.parse(JSON.stringify(qianchuan.workbookSnapshot(run)));
  assert.equal(snapshot.scanned, total + 1);
  assert.deepEqual(snapshot.rows.map(({ materialId, promotionType, bucket }) => [materialId, promotionType, bucket]), [
    ['both-boundaries', '推直播间', undefined],
    ['later-qualified', '推直播间', undefined],
    ['low-impressions', '推直播间', 'lowImpressions'],
    ['late-low-impressions', '推直播间', 'lowImpressions'],
    ['zero-spend', '推直播间', 'lowSpend'],
    ['low-spend', '推直播间', 'lowSpend'],
    ['low-spend', '推商品', undefined],
  ]);
  assert.equal(snapshot.rows[2].spendYuan, 1000.01);
  assert.equal(snapshot.rows[3].impressions, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(qianchuan.summarize(run))), {
    scanned: total + 1, matches: 3, lowImpressions: 2, lowSpend: 2, spendCents: 341000, impressions: 70000,
  });
  assert.doesNotMatch(qianchuan.csvText(run), /low-impressions|zero-spend/);
});

test('both collectors persist completed snapshots before automatic period sync', () => {
  for (const source of ['qianchuan', 'compass']) {
    const saveCall = `videoCollectionWorkbook.save('${source}'`;
    const saveIndex = userscriptSource.indexOf(saveCall);
    assert.notEqual(saveIndex, -1);
    const phaseIndex = userscriptSource.lastIndexOf("run.phase =", saveIndex);
    const syncIndex = userscriptSource.indexOf('syncAutomaticPeriod();', saveIndex);
    assert.ok(phaseIndex < saveIndex && saveIndex < syncIndex);
  }
});

test('an empty but complete snapshot still counts as collected', () => {
  const emptyWorkbook = loadWorkbookModule();
  assert.equal(emptyWorkbook.module.save('qianchuan', {
    scope: 'advertiser-a', startDate: '2026-11-01', endDate: '2026-11-25', scanned: 0, rows: [],
  }), true);
  assert.equal(emptyWorkbook.module.save('compass', {
    scope: 'shop-a', startDate: '2026-11-01', endDate: '2026-11-25', scanned: 0, rows: [],
  }), true);
  const state = emptyWorkbook.module.summary();
  assert.equal(state.ready, true);
  assert.deepEqual(JSON.parse(JSON.stringify(state.items.map((item) => item.text))), [
    '已采集 0 条 2026-11-01 至 2026-11-25',
    '已采集 0 条 2026-11-01 至 2026-11-25',
  ]);
});

test('invalid snapshots are rejected and a new account resets only its own source', () => {
  const isolated = loadWorkbookModule();
  const period = { startDate: '2026-11-01', endDate: '2026-11-25' };
  const qianchuan = {
    scope: 'advertiser-a', ...period, scanned: 1,
    rows: [{ promotionType: '推商品', materialId: 'm1', title: '素材', spendYuan: 1000, impressions: 20000 }],
  };
  const compassSnapshot = {
    scope: 'shop-a', ...period, scanned: 1,
    rows: [{ title: '视频', watchCount: 20001 }],
  };
  assert.equal(isolated.module.save('qianchuan', qianchuan), true);
  assert.equal(isolated.module.save('compass', compassSnapshot), true);
  assert.equal(isolated.module.summary().ready, true);

  assert.equal(isolated.module.begin('qianchuan', 'advertiser-b', period), true);
  assert.equal(isolated.module.summary().qianchuan, null);
  assert.equal(isolated.module.summary('compass').ready, true);
  assert.equal(isolated.module.read('compass').rows[0].watchCount, 20001);
  assert.equal(isolated.module.save('qianchuan', {
    ...qianchuan, scope: 'advertiser-b', startDate: '2026-02-30',
  }), false);
  assert.equal(isolated.module.read('qianchuan'), null);
  assert.equal(isolated.module.save('compass', {
    ...compassSnapshot, rows: [{ title: '坏数据', watchCount: '20001' }],
  }), false);
  assert.equal(isolated.module.read('compass'), null);
});

test('shared snapshot listeners refresh both page states and are removable', () => {
  const isolated = loadWorkbookModule();
  let calls = 0;
  const ids = isolated.module.subscribe(() => { calls++; });
  assert.equal(ids.length, 3);
  assert.ok([...isolated.listeners.values()].some((listener) => listener.key === isolated.module.shopStorageKey));
  for (const listener of isolated.listeners.values()) listener.callback();
  assert.equal(calls, 3);
  isolated.module.unsubscribe(ids);
  assert.equal(isolated.listeners.size, 0);
});

test('Compass replay changes only the required query parameters', () => {
  const source = new URL('https://compass.jinritemai.com/compass_api/shop/video/overview/video_list'
    + '?begin_date=2026%2F11%2F18+00%3A00%3A00&end_date=2026%2F11%2F24+00%3A00%3A00'
    + '&date_type=21&page_no=7&page_size=10&sort_field=pay_amt&is_asc=true'
    + '&account_type=1&range_type=0&activity_id=&_lid=fake-lid'
    + '&msToken=fake-ms-token&a_bogus=fake-a-bogus&fp=fake-fp&verifyFp=fake-verify');
  const sourcePeriod = { startDate: '2026-11-18', endDate: '2026-11-24' };
  const next = compass.replayUrl(source, 3,
    { startDate: '2026-11-01', endDate: '2026-11-25' }, sourcePeriod);
  const changed = new Set(['begin_date', 'end_date', 'date_type', 'page_no', 'sort_field', 'is_asc']);
  const untouched = (url) => [...url.searchParams].filter(([key]) => !changed.has(key));

  assert.deepEqual(untouched(next), untouched(source));
  assert.equal(next.searchParams.get('begin_date'), '2026/11/01 00:00:00');
  assert.equal(next.searchParams.get('end_date'), '2026/11/25 00:00:00');
  assert.equal(next.searchParams.get('date_type'), '4');
  assert.equal(next.searchParams.get('page_no'), '3');
  assert.equal(next.searchParams.get('page_size'), '10');
  assert.equal(next.searchParams.get('sort_field'), 'watch_cnt');
  assert.equal(next.searchParams.get('is_asc'), 'false');
  assert.equal(next.searchParams.get('msToken'), 'fake-ms-token');
  assert.equal(next.searchParams.get('a_bogus'), 'fake-a-bogus');

  const sameDates = compass.replayUrl(source, 1, sourcePeriod, sourcePeriod);
  assert.equal(sameDates.searchParams.get('date_type'), '21');
});

test('Compass response parser reads the HAR table contract', () => {
  const rows = [videoRow('v1', '测试视频', 45678)];
  const page = compass.readPage({
    status: 200,
    json: {
      st: 0,
      data: {
        module_data: {
          core_data_0: {
            compass_general_table_value: {
              data: rows,
              page_result: { page_no: 1, page_size: 10, total: 2697 },
            },
          },
        },
      },
    },
  });

  assert.equal(page.total, 2697);
  const item = compass.rowData(rows[0]);
  assert.equal(item.id, 'v1');
  assert.equal(item.title, '测试视频');
  assert.equal(item.watchCount, 45678);
});

class CompassListXhr extends EventTarget {
  status = 200;
  responseType = 'json';
  response = {
    st: 0,
    data: { module_data: { core_data_0: { compass_general_table_value: { data: [] } } } },
  };

  open() {}
  setRequestHeader() {}
  send() { this.dispatchEvent(new Event('loadend')); }
}

function queryCompassList(Xhr, endpoint = 'video_list') {
  const xhr = new Xhr();
  const query = new URLSearchParams({
    begin_date: '2026/11/01 00:00:00', end_date: '2026/11/25 00:00:00', page_no: '1', page_size: '10',
  });
  xhr.open('GET', `/compass_api/shop/video/overview/${endpoint}?${query}`, true);
  xhr.setRequestHeader('X-Example', 'unchanged');
  xhr.setRequestHeader('Cookie', 'ignored');
  xhr.send();
  return xhr;
}

test('Compass captures only the real page XHR video list', () => {
  const pageWindow = { XMLHttpRequest: class extends CompassListXhr {} };
  const collector = loadCompassModule({ pageWindow });
  queryCompassList(pageWindow.XMLHttpRequest, 'unrelated');
  assert.equal(collector.capturedTemplate(), undefined);

  queryCompassList(pageWindow.XMLHttpRequest);
  const captured = collector.capturedTemplate();
  assert.equal(captured.sequence, 1);
  assert.equal(captured.source.pathname, '/compass_api/shop/video/overview/video_list');
  assert.equal(JSON.stringify(captured.headers), '[["X-Example","unchanged"]]');
});

test('Compass reattaches before query interactions and captures nested XHR wrappers once', () => {
  const pageWindow = { XMLHttpRequest: class extends CompassListXhr {} };
  const document = new EventTarget();
  const collector = loadCompassModule({ pageWindow, document });
  const prototype = pageWindow.XMLHttpRequest.prototype;
  const calls = { open: 0, setRequestHeader: 0, send: 0 };
  for (const method of Object.keys(calls)) {
    const previous = prototype[method];
    prototype[method] = function (...args) {
      calls[method]++;
      return previous.apply(this, args);
    };
  }

  document.dispatchEvent(new Event('pointerdown'));
  const attachedSend = prototype.send;
  document.dispatchEvent(new Event('click'));
  assert.equal(prototype.send, attachedSend);
  queryCompassList(pageWindow.XMLHttpRequest);
  assert.deepEqual(calls, { open: 1, setRequestHeader: 2, send: 1 });
  assert.equal(collector.capturedTemplate().sequence, 1);
  assert.equal(JSON.stringify(collector.capturedTemplate().headers), '[["X-Example","unchanged"]]');

  pageWindow.XMLHttpRequest = class extends CompassListXhr {};
  document.dispatchEvent(new Event('keydown'));
  queryCompassList(pageWindow.XMLHttpRequest);
  assert.equal(collector.capturedTemplate().sequence, 2);
});

test('20,000 is excluded and stops a valid descending scan', () => {
  const run = runState();
  compass.addPage(run, {
    pageNo: 1,
    pageSize: 3,
    total: 5,
    rows: [videoRow('v1', '达标', 20001), videoRow('v2', '边界', 20000), videoRow('v3', '低于', 19999)],
  });

  assert.equal(run.matches.size, 1);
  assert.equal(run.firstOutside.position, 2);
  assert.equal(run.firstOutside.watchCount, 20000);
  assert.equal(run.complete, true);
});

test('out-of-order values disable the early boundary and force a full scan', () => {
  const run = runState();
  compass.addPage(run, {
    pageNo: 1,
    pageSize: 3,
    total: 5,
    rows: [videoRow('v1', '一', 30000), videoRow('v2', '二', 19000), videoRow('v3', '三', 25000)],
  });
  assert.equal(run.descending, false);
  assert.equal(run.firstOutside, null);
  assert.equal(run.complete, false);

  compass.addPage(run, {
    pageNo: 2,
    pageSize: 3,
    total: 5,
    rows: [videoRow('v4', '四', 18000), videoRow('v5', '五', 10000)],
  });
  assert.equal(run.complete, true);
  assert.equal(run.matches.size, 2);
});

test('month shortcut ends at yesterday and follows a recent page cutoff', () => {
  const datedCompass = loadCompassModule({ dateClass: fixedDate('2026-11-26T04:00:00Z') });
  const current = datedCompass.currentMonthPeriod();
  assert.equal(current.startDate, '2026-11-01');
  assert.equal(current.endDate, '2026-11-25');
  const recent = datedCompass.recentPageMonthPeriod({ startDate: '2026-11-01', endDate: '2026-11-24' });
  assert.equal(recent.startDate, '2026-11-01');
  assert.equal(recent.endDate, '2026-11-24');
});

test('previous month uses the complete calendar month in Shanghai across year and leap-day boundaries', () => {
  const cases = [
    ['2026-01-15T04:00:00Z', '2025-12-01', '2025-12-31'],
    ['2024-03-15T04:00:00Z', '2024-02-01', '2024-02-29'],
    ['2025-03-15T04:00:00Z', '2025-02-01', '2025-02-28'],
    ['2026-03-31T15:59:59Z', '2026-02-01', '2026-02-28'],
    ['2026-03-31T16:00:00Z', '2026-03-01', '2026-03-31'],
    ['2025-12-31T16:00:00Z', '2025-12-01', '2025-12-31'],
    ['2026-05-01T04:00:00Z', '2026-04-01', '2026-04-30'],
  ];
  for (const [now, startDate, endDate] of cases) {
    const actual = sharedUi.previousMonthPeriod(new Date(now));
    assert.deepEqual({ ...actual }, { startDate, endDate }, now);
  }
});

test('previous-month shortcut applies manual dates and does nothing while collection is running', () => {
  let component;
  const applied = [];
  const ui = loadSharedUiModule({
    Date: fixedDate('2026-11-26T04:00:00Z'),
    document: {
      createElement: () => ({ attachShadow: () => ({ append() {} }) }),
      body: { append() {} },
    },
    window: { addEventListener() {} },
    ElementPlus: {},
    Vue: {
      createApp(options) {
        component = options;
        return { use() {}, mount: () => ({ sync() {} }) };
      },
    },
  });
  ui.mount({
    hostId: 'test-previous-month',
    applyDates: (...args) => applied.push(args),
  });
  let syncCount = 0;
  const state = {
    view: { running: false },
    dateStart: '2026-11-01',
    dateEnd: '2026-11-25',
    activePreset: 'month',
    sync() { syncCount += 1; },
  };
  component.methods.usePreviousMonth.call(state);
  assert.equal(state.dateStart, '2026-10-01');
  assert.equal(state.dateEnd, '2026-10-31');
  assert.equal(state.activePreset, 'previousMonth');
  assert.deepEqual(applied, [['2026-10-01', '2026-10-31', false]]);
  assert.equal(syncCount, 1);

  state.view.running = true;
  state.dateStart = '2026-09-01';
  state.dateEnd = '2026-09-30';
  state.activePreset = '';
  component.methods.usePreviousMonth.call(state);
  assert.equal(state.dateStart, '2026-09-01');
  assert.equal(state.dateEnd, '2026-09-30');
  assert.equal(state.activePreset, '');
  assert.equal(applied.length, 1);
  assert.equal(syncCount, 1);
});

test('Compass CSV has only title and watch-count columns', () => {
  const run = runState();
  run.matches.set('v1', { title: '=公式标题', watchCount: 30001 });
  run.matches.set('v2', { title: '普通标题', watchCount: 40002 });
  const lines = compass.csvText(run).slice(1).split('\r\n');

  assert.equal(lines[0], '"标题","观看次数"');
  assert.equal(lines.length, 3);
  assert.equal(lines[1], '"普通标题","40002"');
  assert.equal(lines[2], '"\'=公式标题","30001"');
  assert.ok(lines.every((line) => (line.match(/","/g) ?? []).length === 1));
});

test('single-page Excel downloads split tagged Qianchuan rows and preserve legacy detail rows', () => {
  const isolated = loadWorkbookModule();
  const period = { startDate: '2026-11-01', endDate: '2026-11-25' };
  const qianchuanRows = [
    { promotionType: '推直播间', materialId: '1234567890123456789', title: '=原始标题 ww #标签', spendYuan: 100.5, impressions: 25000 },
    { promotionType: '推商品', materialId: '1234567890123456789', title: '=原始标题 ww #标签', spendYuan: 200.25, impressions: 30000 },
    { promotionType: '推商品', materialId: 'm2', title: '普通无记号标题', spendYuan: 50, impressions: 10000 },
    { promotionType: '推商品', materialId: 'm3', title: '高消耗低展现', spendYuan: 1000.01, impressions: 19999, bucket: 'lowImpressions' },
    { promotionType: '推直播间', materialId: 'm4', title: '高展现低消耗', spendYuan: 999.99, impressions: 20001, bucket: 'lowSpend' },
  ];
  assert.equal(
    isolated.module.downloadQianchuan({ ...period, rows: qianchuanRows }),
    '店铺未识别-千川-2026-12-02_14-30-05.xlsx',
  );
  const qianchuanWorkbook = isolated.downloads[0].workbook;
  const qianchuanSheets = ['千川素材', '千川低展现', '千川低消耗'];
  assert.deepEqual(qianchuanWorkbook.SheetNames, qianchuanSheets);
  const materials = qianchuanWorkbook.Sheets['千川素材'];
  const headers = ['推广类型', '素材 ID', '素材名称', '消耗（元）', '展现（次）'];
  for (const [index, bucket] of [undefined, 'lowImpressions', 'lowSpend'].entries()) {
    const sheet = qianchuanWorkbook.Sheets[qianchuanSheets[index]];
    assert.deepEqual(JSON.parse(JSON.stringify(sheet.__rows)), [
      headers,
      ...qianchuanRows.filter((row) => row.bucket === bucket)
        .map((row) => [row.promotionType, row.materialId, row.title, row.spendYuan, row.impressions]),
    ]);
  }
  assert.equal(materials.B2.t, 's');
  assert.equal(materials.C2.t, 's');
  assert.equal(materials.C2.f, undefined);
  assert.equal(materials.D2.z, '#,##0.00');
  assert.equal(materials.E2.z, '#,##0');

  const compassRows = [
    { title: '=自营视频 ww #标签', watchCount: 30001 },
    { title: '普通无记号视频', watchCount: 25000 },
  ];
  assert.equal(
    isolated.module.downloadCompass({ ...period, rows: compassRows }),
    '店铺未识别-抖店-2026-12-02_14-30-05.xlsx',
  );
  const compassWorkbook = isolated.downloads[1].workbook;
  assert.deepEqual(compassWorkbook.SheetNames, ['自营视频']);
  const videos = compassWorkbook.Sheets['自营视频'];
  assert.deepEqual(JSON.parse(JSON.stringify(videos.__rows)), [
    ['标题', '观看次数'],
    ...compassRows.map((row) => [row.title, row.watchCount]),
  ]);
  assert.equal(videos.A2.t, 's');
  assert.equal(videos.A2.f, undefined);
  assert.equal(videos.B2.z, '#,##0');
});

test('empty Excel exports retain detail headers without summary sheets', () => {
  const qianchuanWorkbook = workbook.module.buildQianchuanWorkbook({ rows: [] });
  assert.deepEqual(qianchuanWorkbook.SheetNames, ['千川素材', '千川低展现', '千川低消耗']);
  for (const sheet of Object.values(qianchuanWorkbook.Sheets)) {
    assert.deepEqual(JSON.parse(JSON.stringify(sheet.__rows)), [['推广类型', '素材 ID', '素材名称', '消耗（元）', '展现（次）']]);
  }
  const compassWorkbook = workbook.module.buildCompassWorkbook({ rows: [] });
  assert.deepEqual(compassWorkbook.SheetNames, ['自营视频']);
  assert.deepEqual(JSON.parse(JSON.stringify(compassWorkbook.Sheets['自营视频'].__rows)), [
    ['标题', '观看次数'],
  ]);
});

test('automatic Excel exports retain supplemental rows and archive metadata', async () => {
  const isolated = loadWorkbookModule({ globals: { crypto: require('node:crypto').webcrypto, TextEncoder } });
  const snapshot = isolated.module.createSnapshot('qianchuan', {
    ...emptySnapshot(null),
    rows: [{ promotionType: '推商品', materialId: 'm1', title: '低展现素材', spendYuan: 1200, impressions: 200, bucket: 'lowImpressions' }],
  });
  await isolated.module.downloadSnapshot('qianchuan', snapshot, '测试店铺');
  const { workbook: archived } = isolated.downloads[0];
  assert.deepEqual(archived.SheetNames, ['千川素材', '千川低展现', '千川低消耗']);
  assert.equal(archived.Sheets['千川素材'].__rows.length, 1);
  assert.equal(archived.Sheets['千川低展现'].C2.v, '低展现素材');
  assert.equal(archived.Sheets['千川低消耗'].__rows.length, 1);
  assert.equal(JSON.parse(archived.Custprops.VideoCollectionSync).file.rowCount, 1);
});

function storageGlobals(store) {
  return {
    GM_getValue: (key, fallback) => store.has(key) ? store.get(key) : fallback,
    GM_setValue: (key, value) => store.set(key, value),
    GM_deleteValue: (key) => store.delete(key),
  };
}

function emptySnapshot(shop) {
  return { scope: 'test-scope', shop, startDate: '2026-11-01', endDate: '2026-11-25', scanned: 0, rows: [] };
}

test('verified same-shop snapshots name each Excel export and the combined workbook', () => {
  const isolated = loadWorkbookModule();
  const shop = isolated.module.rememberShop('shop-a', '测试旗舰店');
  const snapshot = emptySnapshot(shop);
  assert.equal(isolated.module.save('qianchuan', snapshot), true);
  assert.equal(isolated.module.save('compass', snapshot), true);
  assert.equal(isolated.module.summary().ready, true);
  assert.equal(isolated.module.summary().shop.name, '测试旗舰店');
  assert.equal(isolated.module.downloadQianchuan(snapshot), '测试旗舰店-千川-2026-12-02_14-30-05.xlsx');
  assert.equal(isolated.module.downloadCompass(snapshot), '测试旗舰店-抖店-2026-12-02_14-30-05.xlsx');
  assert.equal(isolated.module.downloadCombined(), '测试旗舰店-抖店+千川-2026-12-02_14-30-05.xlsx');
});

test('different shop identities block combined exports even when names and dates match', () => {
  const isolated = loadWorkbookModule();
  isolated.module.save('qianchuan', emptySnapshot(isolated.module.rememberShop('shop-a', '同名店铺')));
  isolated.module.save('compass', emptySnapshot(isolated.module.rememberShop('shop-b', '同名店铺')));
  assert.equal(isolated.module.summary().ready, false);
  assert.match(isolated.module.summary().message, /店铺不同/);
  assert.throws(() => isolated.module.downloadCombined(), /店铺不同/);
  assert.equal(isolated.downloads.length, 0);
});

test('unknown shop identities never inherit the other page name', () => {
  const isolated = loadWorkbookModule();
  const known = isolated.module.rememberShop('shop-a', '已知店铺');
  isolated.module.save('qianchuan', emptySnapshot(known));
  isolated.module.save('compass', emptySnapshot(null));
  assert.equal(isolated.module.summary().ready, true);
  assert.equal(isolated.module.summary().shop, null);
  assert.match(isolated.module.summary().message, /确认属于同一店铺/);
  assert.equal(isolated.module.downloadCombined(), '店铺未识别-抖店+千川-2026-12-02_14-30-05.xlsx');
  assert.equal(isolated.module.downloadCompass(emptySnapshot(null)), '店铺未识别-抖店-2026-12-02_14-30-05.xlsx');
});

test('sync sends only the requested canonical snapshot to localhost without captured credentials', async () => {
  const requests = [];
  const isolated = loadWorkbookModule({ globals: {
    GM_xmlhttpRequest(request) {
      requests.push(request);
      const response = request.method === 'GET'
        ? { token: 'local-test-token' } : { file: { id: 'file-1', name: '测试文件.xlsx' } };
      request.onload({ status: 200, responseText: JSON.stringify(response) });
      return { abort() {} };
    },
  } });
  const shop = isolated.module.rememberShop('private-shop-id', '测试店铺');
  isolated.module.save('qianchuan', {
    ...emptySnapshot(shop), scope: 'private-advertiser-id',
    rows: [
      { promotionType: '推商品', materialId: 'm1', title: '视频 ww', spendYuan: 1000, impressions: 50000 },
      { promotionType: '推商品', materialId: 'm2', title: '低展现素材', spendYuan: 1200, impressions: 200, bucket: 'lowImpressions' },
      { promotionType: '推商品', materialId: 'm3', title: '低消耗素材', spendYuan: 200, impressions: 50000, bucket: 'lowSpend' },
    ],
  });
  const key = isolated.module.storageKeys.qianchuan;
  const stored = JSON.parse(isolated.store.get(key));
  stored.cookies = 'private-cookie';
  stored.shop.token = 'private-shop-token';
  stored.rows[0].signedUrl = 'https://example.test/?a_bogus=private-signature';
  isolated.store.set(key, JSON.stringify(stored));

  const file = await isolated.module.syncSource('qianchuan');
  assert.equal(file.id, 'file-1');
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, 'http://127.0.0.1:4177/api/sync/connection');
  assert.equal(requests[1].url, 'http://127.0.0.1:4177/api/sync/files');
  for (const request of requests) {
    assert.equal(request.anonymous, true);
    assert.equal(request.redirect, 'error');
    assert.equal(request.timeout, 20000);
    assert.equal(request.cookie, undefined);
  }
  assert.equal(requests[1].headers['X-Video-Collection-Token'], 'local-test-token');
  const payload = JSON.parse(requests[1].data);
  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.snapshots.length, 1);
  assert.equal(payload.snapshots[0].source, 'qianchuan');
  assert.equal(payload.snapshots[0].startDate, '2026-11-01');
  assert.equal(payload.snapshots[0].shop.name, '测试店铺');
  assert.equal(payload.snapshots[0].rows[0].spendYuan, 1000);
  assert.deepEqual(payload.snapshots[0].rows.map((row) => row.bucket), [undefined, 'lowImpressions', 'lowSpend']);
  assert.match(payload.snapshots[0].scope, /^v1:/);
  assert.doesNotMatch(requests[1].data, /private-|signedUrl|cookies|token/);
  assert.equal(isolated.downloads.length, 0);
});

test('sync rejects an uncollected source even if the other source is ready', async () => {
  let requestCount = 0;
  const isolated = loadWorkbookModule({ globals: { GM_xmlhttpRequest() { requestCount += 1; } } });
  await assert.rejects(isolated.module.syncSource('qianchuan'), /采集/);
  const shop = isolated.module.rememberShop('shop-one', '店铺一');
  isolated.module.save('qianchuan', emptySnapshot(shop));
  assert.equal(isolated.module.summary('qianchuan').ready, true);
  assert.equal(isolated.module.summary('compass').ready, false);
  await assert.rejects(isolated.module.syncSource('compass'), /采集/);
  assert.equal(requestCount, 0);
});

test('sync runs each source independently and retries after transport or server failure', async () => {
  const requests = [];
  const isolated = loadWorkbookModule({ globals: {
    GM_xmlhttpRequest(request) { requests.push(request); return { abort() {} }; },
  } });
  const shop = isolated.module.rememberShop('shop-one', '店铺一');
  const otherShop = isolated.module.rememberShop('shop-two', '店铺二');
  isolated.module.save('qianchuan', emptySnapshot(shop));
  isolated.module.save('compass', {
    ...emptySnapshot(otherShop), startDate: '2026-10-01', endDate: '2026-10-31',
    rows: [{ title: '视频 ww', watchCount: 60000 }],
  });
  const key = isolated.module.storageKeys.compass;
  const stored = JSON.parse(isolated.store.get(key));
  stored.collectedAt = '2026-11-29T06:30:05Z';
  isolated.store.set(key, JSON.stringify(stored));

  const first = isolated.module.syncSource('qianchuan');
  const duplicate = isolated.module.syncSource('qianchuan');
  const compassSync = isolated.module.syncSource('compass');
  assert.equal(requests.length, 2);
  requests[0].onerror();
  await assert.rejects(first, /无法连接本地服务/);
  await assert.rejects(duplicate, /无法连接本地服务/);

  requests[1].onload({ status: 200, responseText: '{"token":"test-token"}' });
  await Promise.resolve();
  const compassPayload = JSON.parse(requests[2].data);
  assert.equal(compassPayload.snapshots.length, 1);
  assert.equal(compassPayload.snapshots[0].source, 'compass');
  assert.equal(compassPayload.snapshots[0].shop.name, '店铺二');
  assert.equal(compassPayload.snapshots[0].startDate, '2026-10-01');
  assert.equal(compassPayload.snapshots[0].rows[0].watchCount, 60000);
  requests[2].onload({ status: 200, responseText: '{"file":{"id":"compass-file","name":"抖店.xlsx"}}' });
  assert.equal((await compassSync).id, 'compass-file');

  const retry = isolated.module.syncSource('qianchuan');
  requests[3].onload({ status: 200, responseText: '{"token":"new-token"}' });
  await Promise.resolve();
  requests[4].onload({ status: 422, responseText: '{"error":"视频标题无效，请重新采集。"}' });
  await assert.rejects(retry, /视频标题无效/);

  const success = isolated.module.syncSource('qianchuan');
  requests[5].onload({ status: 200, responseText: '{"token":"new-token"}' });
  await Promise.resolve();
  assert.equal(JSON.parse(requests[6].data).snapshots[0].source, 'qianchuan');
  requests[6].onload({ status: 200, responseText: '{"file":{"id":"same-file","name":"测试文件.xlsx"}}' });
  assert.equal((await success).id, 'same-file');
});

test('sync timeout aborts the request even when the manager fetch mode ignores its timeout', async () => {
  let onTimeout;
  let aborts = 0;
  let cleared = 0;
  const requests = [];
  const isolated = loadWorkbookModule({ globals: {
    setTimeout(callback, ms) { assert.equal(ms, 20000); onTimeout = callback; return 1; },
    clearTimeout() { cleared += 1; },
    GM_xmlhttpRequest(request) {
      requests.push(request);
      return { abort() { aborts += 1; } };
    },
  } });
  isolated.module.save('qianchuan', emptySnapshot(null));
  const pending = isolated.module.syncSource('qianchuan');
  onTimeout();
  await assert.rejects(pending, /同步超时/);
  assert.equal(aborts, 1);
  assert.equal(cleared, 1);

  const retry = isolated.module.syncSource('qianchuan');
  requests[1].onload({ status: 200, responseText: '{"token":"test-token"}' });
  await Promise.resolve();
  requests[2].onload({ status: 200, responseText: '{"file":{"id":"qianchuan-file","name":"千川.xlsx"}}' });
  assert.equal((await retry).id, 'qianchuan-file');
});

test('each panel enables sync for its own saved snapshot', () => {
  const isolated = loadWorkbookModule();
  const globals = storageGlobals(isolated.store);
  const qianchuanPanel = loadQianchuanModule(globals);
  const compassPanel = loadCompassModule({ globals });
  const qianchuanSnapshot = emptySnapshot(isolated.module.rememberShop('shop-a', '店铺一'));
  const compassSnapshot = {
    ...emptySnapshot(isolated.module.rememberShop('shop-b', '店铺二')),
    startDate: '2026-10-01', endDate: '2026-10-31',
  };
  assert.equal(qianchuanPanel.panelView().syncDisabled, true);
  assert.equal(compassPanel.panelView().syncDisabled, true);

  assert.equal(isolated.module.save('compass', compassSnapshot), true);
  const compassView = compassPanel.panelView();
  assert.equal(qianchuanPanel.panelView().syncDisabled, true);
  assert.equal(compassView.syncDisabled, false);
  assert.deepEqual(Array.from(compassView.workbookItems, item => item.state), ['waiting', 'done']);

  assert.equal(isolated.module.save('qianchuan', qianchuanSnapshot), true);
  assert.equal(compassPanel.panelView().syncDisabled, false);
  assert.equal(qianchuanPanel.panelView().syncDisabled, false);

  assert.equal(isolated.module.begin('compass', compassSnapshot.scope, compassSnapshot), true);
  assert.equal(qianchuanPanel.panelView().syncDisabled, false);
  assert.equal(compassPanel.panelView().syncDisabled, true);
});

test('shared sync button reports progress and success, then permits retry after an error', async () => {
  let component;
  let resolveRequest;
  let rejectRequest;
  let calls = 0;
  const ui = loadSharedUiModule({
    document: {
      createElement: () => ({ attachShadow: () => ({ append() {} }) }),
      body: { append() {} },
    },
    window: { addEventListener() {} },
    ElementPlus: {},
    Vue: { createApp(options) {
      component = options;
      return { use() {}, mount: () => ({ sync() {} }) };
    } },
  });
  ui.mount({
    hostId: 'test-sync',
    syncFiles: () => {
      calls += 1;
      return new Promise((resolve, reject) => { resolveRequest = resolve; rejectRequest = reject; });
    },
  });
  const state = { view: { syncDisabled: false }, syncing: false, disposed: false, workbookError: '', syncMessage: '' };
  const first = component.methods.syncFiles.call(state);
  assert.equal(state.syncing, true);
  assert.equal(state.syncMessage, '正在同步…');
  await component.methods.syncFiles.call(state);
  assert.equal(calls, 1);
  resolveRequest({ id: 'file' });
  await first;
  assert.equal(state.syncing, false);
  assert.match(state.syncMessage, /已同步/);
  const retry = component.methods.syncFiles.call(state);
  rejectRequest(new Error('服务未启动'));
  await retry;
  assert.equal(state.syncing, false);
  assert.equal(state.workbookError, '服务未启动');
  assert.equal(state.syncMessage, '');
  state.view.syncDisabled = true;
  await component.methods.syncFiles.call(state);
  assert.equal(calls, 2);
  assert.match(component.template, /@click="syncFiles"/);
  assert.match(component.template, /view\.syncDisabled \|\| syncing/);
  assert.doesNotMatch(component.template, /总 Excel|@click="downloadCombined"/);
});

test('shop lookup resolves names learned later without persisting raw IDs or credentials', () => {
  const isolated = loadWorkbookModule();
  const rawId = '123456789012345678901234567890';
  const identity = isolated.module.shopIdentity(rawId);
  assert.equal(identity.name, '');
  assert.equal(isolated.module.save('compass', {
    ...emptySnapshot({ ...identity, id: rawId, token: 'fake-secret', signedUrl: 'https://example.test/?a_bogus=fake-signature' }),
    headers: { cookie: 'fake-cookie' },
  }), true);
  isolated.module.rememberShop(rawId, '后来识别的店铺');
  assert.equal(isolated.module.resolveShop(identity).name, '后来识别的店铺');
  assert.equal(isolated.module.resolveShop(isolated.module.read('compass').shop).name, '后来识别的店铺');
  assert.equal(isolated.module.shopIdentity('another-shop').name, '');
  assert.deepEqual(Object.keys(isolated.module.read('compass').shop).sort(), ['key', 'name']);
  const saved = [...isolated.store.values()].join('\n');
  assert.ok(!saved.includes(rawId));
  assert.doesNotMatch(saved, /fake-secret|fake-cookie|fake-signature|token|signedUrl|headers/);
  assert.equal(isolated.module.downloadCompass(isolated.module.read('compass')), '后来识别的店铺-抖店-2026-12-02_14-30-05.xlsx');
});

test('Excel filenames sanitize reserved characters and limit shop names by Unicode code point', () => {
  const isolated = loadWorkbookModule();
  const shop = isolated.module.rememberShop('shop-a', '店<>:"/\\|?*\u0000\u001f\u007f尾. ');
  assert.equal(isolated.module.downloadCompass(emptySnapshot(shop)), `店${'_'.repeat(12)}尾-抖店-2026-12-02_14-30-05.xlsx`);
  const longShop = isolated.module.rememberShop('shop-b', '😀'.repeat(81));
  assert.equal(isolated.module.downloadQianchuan(emptySnapshot(longShop)), `${'😀'.repeat(80)}-千川-2026-12-02_14-30-05.xlsx`);
});

test('Excel filenames use Beijing dates across UTC day and year boundaries with midnight as 00', () => {
  const cases = [
    ['2026-12-02T15:59:59Z', '2026-12-02_23-59-59'],
    ['2026-12-02T16:00:00Z', '2026-12-03_00-00-00'],
    ['2026-12-31T16:00:00Z', '2027-01-01_00-00-00'],
  ];
  for (const [now, timestamp] of cases) {
    const isolated = loadWorkbookModule({ dateClass: fixedDate(now) });
    const shop = isolated.module.rememberShop('shop-a', '测试店铺');
    assert.equal(isolated.module.downloadCompass(emptySnapshot(shop)), `测试店铺-抖店-${timestamp}.xlsx`);
  }
});

test('each Excel download uses the current click time instead of the collection period or saved timestamp', () => {
  let now = '2026-12-02T06:30:05Z';
  const dateClass = class extends Date {
    constructor(...args) {
      super(...(args.length ? args : [now]));
    }

    static now() {
      return Date.parse(now);
    }
  };
  const isolated = loadWorkbookModule({ dateClass });
  const snapshot = {
    ...emptySnapshot(isolated.module.rememberShop('shop-a', '测试店铺')),
    startDate: '2024-01-01', endDate: '2024-01-31', collectedAt: '2024-02-01T00:00:00Z',
  };
  for (const source of ['qianchuan', 'compass']) {
    isolated.module.save(source, snapshot);
    const saved = isolated.module.read(source);
    saved.collectedAt = snapshot.collectedAt;
    isolated.store.set(isolated.module.storageKeys[source], JSON.stringify(saved));
  }
  for (const [method, source] of [
    ['downloadQianchuan', '千川'], ['downloadCompass', '抖店'], ['downloadCombined', '抖店+千川'],
  ]) {
    now = '2026-12-02T06:30:05Z';
    assert.equal(isolated.module[method](snapshot), `测试店铺-${source}-2026-12-02_14-30-05.xlsx`);
    now = '2026-12-02T06:30:06Z';
    assert.equal(isolated.module[method](snapshot), `测试店铺-${source}-2026-12-02_14-30-06.xlsx`);
    assert.equal(isolated.downloads.at(-1).filename, `测试店铺-${source}-2026-12-02_14-30-06.xlsx`);
  }
});

function shopInfoResponse(account = 'advertiser-a', id = 'shop-a', name = '测试旗舰店') {
  return { status_code: 0, data: { accountInfo: { advId: account, advName: '广告账户名称' }, shopInfo: { shopId: id, shopName: name } } };
}

function fetchResponse(json, status = 200) {
  return { status, clone: () => ({ json: async () => json }) };
}

class ShopInfoXhr extends EventTarget {
  status = 200;
  responseType = 'json';
  response = null;

  open() {}
  setRequestHeader() {}
  send() { this.dispatchEvent(new Event('loadend')); }
}

test('Qianchuan fetch captures only successful shop information for the current account', async () => {
  const store = new Map();
  let result;
  const collector = loadQianchuanModule({ ...storageGlobals(store), fetch: async () => result });
  const url = 'https://qianchuan.jinritemai.com/ad/api/v1/account/user/info?aavid=advertiser-a';
  const cases = [
    { url: url.replace('advertiser-a', 'advertiser-b'), json: shopInfoResponse('advertiser-b') },
    { url, json: shopInfoResponse('advertiser-b') },
    { url, json: { ...shopInfoResponse(), status_code: 1 } },
    { url, json: shopInfoResponse(), status: 403 },
    { url, json: shopInfoResponse(), init: { method: 'POST' } },
    { url: url.replace('qianchuan.jinritemai.com', 'example.test'), json: shopInfoResponse() },
  ];
  for (const item of cases) {
    result = fetchResponse(item.json, item.status);
    await collector.page.fetch(item.url, item.init);
    await new Promise(setImmediate);
    assert.equal(collector.currentShop(), null);
    assert.equal(store.size, 0);
  }
  result = fetchResponse(shopInfoResponse());
  await collector.page.fetch(new Request(url));
  await new Promise(setImmediate);
  assert.equal(collector.currentShop().name, '测试旗舰店');
  assert.equal(collector.panelView().shopName, '测试旗舰店');
  assert.doesNotMatch([...store.values()].join('\n'), /advertiser-a|shop-a|广告账户名称/);
});

test('Qianchuan XHR captures shop names and keeps exports bound to the collected shop', () => {
  const collector = loadQianchuanModule({ XMLHttpRequest: class extends ShopInfoXhr {} });
  const query = (response, account = 'advertiser-a') => {
    const xhr = new collector.page.XMLHttpRequest();
    xhr.response = response;
    xhr.open('GET', `/ad/api/v1/account/user/info?aavid=${account}`, true);
    xhr.send();
  };
  query(shopInfoResponse('advertiser-b'), 'advertiser-b');
  assert.equal(collector.currentShop(), null);
  query(shopInfoResponse('advertiser-b'));
  assert.equal(collector.currentShop(), null);
  query(shopInfoResponse());
  assert.equal(collector.currentShop().name, '测试旗舰店');
  const run = collector.planBatch([]);
  query(shopInfoResponse('advertiser-a', 'shop-b', '另一家店铺'));
  assert.equal(collector.currentShop().name, '另一家店铺');
  assert.equal(collector.workbookSnapshot(run).shop.name, '测试旗舰店');
});

test('late Qianchuan shop responses cannot overwrite the active account or a newer response', async () => {
  const pending = [];
  const collector = loadQianchuanModule({ fetch: () => new Promise((resolve) => pending.push(resolve)) });
  const request = (account) => collector.page.fetch(`https://qianchuan.jinritemai.com/ad/api/v1/account/user/info?aavid=${account}`);
  const oldRequest = request('advertiser-a');
  collector.page.location.search = '?aavid=advertiser-b';
  const newRequest = request('advertiser-b');
  pending[1](fetchResponse(shopInfoResponse('advertiser-b', 'shop-b', '新账户店铺')));
  await newRequest;
  await new Promise(setImmediate);
  pending[0](fetchResponse(shopInfoResponse()));
  await oldRequest;
  await new Promise(setImmediate);
  assert.equal(collector.currentShop().name, '新账户店铺');
  const earlier = request('advertiser-b');
  const later = request('advertiser-b');
  pending[3](fetchResponse(shopInfoResponse('advertiser-b', 'shop-c', '最新店铺')));
  await later;
  await new Promise(setImmediate);
  pending[2](fetchResponse(shopInfoResponse('advertiser-b', 'shop-b', '过时店铺')));
  await earlier;
  await new Promise(setImmediate);
  assert.equal(collector.currentShop().name, '最新店铺');
});

function queryCompassShop(Xhr, id, { status = 200, st = 0, method = 'GET', url = '/business_api/home/unify_track' } = {}) {
  const xhr = new Xhr();
  xhr.status = status;
  xhr.response = { st, data: { shop_id: id } };
  xhr.open(method, url, true);
  xhr.setRequestHeader('X-Example', 'unchanged');
  xhr.send();
  return xhr;
}

function queryCompassAccount(Xhr, id, name, st = 0) {
  const xhr = new Xhr();
  xhr.response = { st, code: st, data: { account_id: id, account_name: name } };
  xhr.open('GET', '/ecomauth/loginv1/get_account_info', true);
  xhr.send();
  return xhr;
}

test('Compass uses its matching account name regardless of which shop response arrives first', () => {
  for (const accountFirst of [true, false]) {
    const isolated = loadWorkbookModule();
    const shared = isolated.module.rememberShop('shop-a', '千川店铺名');
    const pageWindow = { XMLHttpRequest: class extends CompassListXhr { send() {} } };
    const collector = loadCompassModule({ pageWindow, globals: storageGlobals(isolated.store) });
    const shopRequest = queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a');
    const accountRequest = queryCompassAccount(pageWindow.XMLHttpRequest, 'shop-a', '罗盘店铺名');
    const [first, second] = accountFirst ? [accountRequest, shopRequest] : [shopRequest, accountRequest];
    first.dispatchEvent(new Event('loadend'));
    assert.equal(collector.panelView().shopName, accountFirst ? '' : '千川店铺名');
    queryCompassList(pageWindow.XMLHttpRequest).dispatchEvent(new Event('loadend'));
    const earlyRun = accountFirst ? null : collector.planBatch();
    if (earlyRun) assert.equal(earlyRun.shop.name, '千川店铺名');
    second.dispatchEvent(new Event('loadend'));

    assert.equal(collector.currentShop().key, shared.key);
    assert.equal(collector.panelView().shopName, '罗盘店铺名');
    const snapshot = collector.workbookSnapshot(earlyRun ?? collector.planBatch());
    assert.equal(isolated.module.downloadCompass(snapshot), '罗盘店铺名-抖店-2026-12-02_14-30-05.xlsx');
    assert.equal(isolated.module.shopIdentity('shop-a').name, '千川店铺名');
  }
});

test('Compass ignores failed and older account name responses', () => {
  const pageWindow = { XMLHttpRequest: class extends CompassListXhr { send() {} } };
  const collector = loadCompassModule({ pageWindow });
  queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a').dispatchEvent(new Event('loadend'));
  const failed = queryCompassAccount(pageWindow.XMLHttpRequest, 'shop-a', '失败店铺名', 1);
  failed.dispatchEvent(new Event('loadend'));
  assert.equal(collector.panelView().shopName, '');

  const earlier = queryCompassAccount(pageWindow.XMLHttpRequest, 'shop-a', '旧店铺名');
  const later = queryCompassAccount(pageWindow.XMLHttpRequest, 'shop-a', '新店铺名');
  later.dispatchEvent(new Event('loadend'));
  earlier.dispatchEvent(new Event('loadend'));
  assert.equal(collector.panelView().shopName, '新店铺名');
});

test('Compass identifies shops from tracking XHR and resolves a name learned by Qianchuan later', () => {
  const isolated = loadWorkbookModule();
  const pageWindow = { XMLHttpRequest: class extends CompassListXhr {} };
  const collector = loadCompassModule({ pageWindow, globals: storageGlobals(isolated.store) });
  queryCompassList(pageWindow.XMLHttpRequest);
  assert.equal(collector.currentShop(), null);
  assert.equal(collector.panelView().shopName, '');
  queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a');
  assert.equal(collector.currentShop().name, '');
  const run = collector.planBatch();
  const verified = isolated.module.rememberShop('shop-a', '已确认店铺');
  assert.equal(collector.currentShop().key, verified.key);
  assert.equal(collector.panelView().shopName, '已确认店铺');
  assert.equal(isolated.module.downloadCompass(collector.workbookSnapshot(run)), '已确认店铺-抖店-2026-12-02_14-30-05.xlsx');
  assert.doesNotMatch([...isolated.store.values()].join('\n'), /shop-a/);
});

test('Compass switching shops clears completed rows and query templates without renaming old exports', () => {
  const isolated = loadWorkbookModule();
  isolated.module.rememberShop('shop-a', '原店铺');
  isolated.module.rememberShop('shop-b', '新店铺');
  const pageWindow = { XMLHttpRequest: class extends CompassListXhr {} };
  const collector = loadCompassModule({ pageWindow, globals: storageGlobals(isolated.store) });
  queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a');
  queryCompassAccount(pageWindow.XMLHttpRequest, 'shop-a', '罗盘原店铺');
  queryCompassList(pageWindow.XMLHttpRequest);
  const run = collector.planBatch();
  run.phase = 'complete';
  run.matches.set('video-a', { title: '原店铺视频', watchCount: 30001 });
  collector.setBatch(run);
  isolated.module.save('compass', collector.workbookSnapshot(run));
  assert.ok(isolated.module.read('compass'));
  queryCompassShop(pageWindow.XMLHttpRequest, 'shop-b');
  assert.equal(collector.currentShop().name, '新店铺');
  queryCompassAccount(pageWindow.XMLHttpRequest, 'shop-a', '过时的原店铺');
  assert.equal(collector.currentShop().name, '新店铺');
  queryCompassAccount(pageWindow.XMLHttpRequest, 'shop-b', '罗盘新店铺');
  assert.equal(collector.currentShop().name, '罗盘新店铺');
  assert.equal(collector.capturedTemplate(), undefined);
  assert.equal(collector.capturedBatch(), undefined);
  assert.equal(isolated.module.read('compass'), null);
  assert.equal(collector.workbookSnapshot(run).shop.name, '罗盘原店铺');
  assert.equal(collector.workbookSnapshot(run).scope, run.scope);
});

test('Compass shop changes pause an active scan and require a fresh video query', () => {
  const pageWindow = { XMLHttpRequest: class extends CompassListXhr {} };
  const collector = loadCompassModule({ pageWindow });
  queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a');
  queryCompassList(pageWindow.XMLHttpRequest);
  const run = collector.planBatch();
  collector.setBatch(run);
  queryCompassShop(pageWindow.XMLHttpRequest, 'shop-b');
  assert.equal(run.pauseRequested, true);
  assert.equal(run.restartRequired, true);
  assert.match(run.error, /店铺已切换/);
  assert.equal(collector.capturedTemplate(), undefined);
  assert.notEqual(collector.currentShop().key, run.shop.key);
});

test('Compass rejects unrelated or failed shop responses instead of reusing an old name', () => {
  const isolated = loadWorkbookModule();
  isolated.module.rememberShop('shop-a', '原店铺');
  const pageWindow = { XMLHttpRequest: class extends CompassListXhr {} };
  const collector = loadCompassModule({ pageWindow, globals: storageGlobals(isolated.store) });
  queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a', { method: 'POST' });
  queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a', { url: 'https://example.test/business_api/home/unify_track' });
  assert.equal(collector.currentShop(), null);
  for (const options of [{ status: 403 }, { st: 1 }, {}]) {
    queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a');
    assert.equal(collector.currentShop().name, '原店铺');
    queryCompassShop(pageWindow.XMLHttpRequest, options.status || options.st ? 'shop-a' : undefined, options);
    assert.equal(collector.currentShop(), null);
    assert.equal(collector.panelView().shopName, '');
  }
});

test('Compass hides pending shop identity and ignores older tracking responses', () => {
  const isolated = loadWorkbookModule();
  isolated.module.rememberShop('shop-a', '原店铺');
  isolated.module.rememberShop('shop-b', '过时店铺');
  isolated.module.rememberShop('shop-c', '当前店铺');
  const pageWindow = { XMLHttpRequest: class extends CompassListXhr { send() {} } };
  const collector = loadCompassModule({ pageWindow, globals: storageGlobals(isolated.store) });
  const initial = queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a');
  initial.dispatchEvent(new Event('loadend'));
  assert.equal(collector.currentShop().name, '原店铺');
  const earlier = queryCompassShop(pageWindow.XMLHttpRequest, 'shop-b');
  assert.equal(collector.currentShop(), null);
  const later = queryCompassShop(pageWindow.XMLHttpRequest, 'shop-c');
  later.dispatchEvent(new Event('loadend'));
  assert.equal(collector.currentShop().name, '当前店铺');
  earlier.dispatchEvent(new Event('loadend'));
  assert.equal(collector.currentShop().name, '当前店铺');
});

test('Compass blocks collection while shop identity is pending and rejects late lists from the old shop', async () => {
  const pageWindow = { XMLHttpRequest: class extends CompassListXhr { send() {} } };
  const collector = loadCompassModule({ pageWindow });
  queryCompassShop(pageWindow.XMLHttpRequest, 'shop-a').dispatchEvent(new Event('loadend'));
  queryCompassList(pageWindow.XMLHttpRequest).dispatchEvent(new Event('loadend'));
  assert.ok(collector.capturedTemplate());
  assert.equal(collector.panelView().startDisabled, false);
  const oldList = queryCompassList(pageWindow.XMLHttpRequest);
  const shopRequest = queryCompassShop(pageWindow.XMLHttpRequest, 'shop-b');
  assert.equal(collector.panelView().startDisabled, true);
  await collector.startCollection();
  assert.equal(collector.capturedBatch(), undefined);
  shopRequest.dispatchEvent(new Event('loadend'));
  assert.equal(collector.capturedTemplate(), undefined);
  oldList.dispatchEvent(new Event('loadend'));
  assert.equal(collector.capturedTemplate(), undefined);
  assert.equal(collector.panelView().startDisabled, true);
  queryCompassList(pageWindow.XMLHttpRequest).dispatchEvent(new Event('loadend'));
  assert.ok(collector.capturedTemplate());
  assert.equal(collector.panelView().startDisabled, false);
});

function identityRecoveryFixture(entries, { initialName = '测试旗舰店' } = {}) {
  let headerName = initialName;
  let now = Date.parse('2026-12-02T06:30:05Z');
  class RecoveryDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const pending = [];
  const store = new Map();
  class IdentityXhr extends EventTarget {
    status = 200;
    responseType = 'json';
    response = null;
    headers = [];
    open(method, url) { this.method = method; this.url = url; }
    setRequestHeader(name, value) { this.headers.push([name, value]); }
    send(body) { this.body = body; pending.push(this); }
    abort() { this.status = 0; this.dispatchEvent(new Event('loadend')); }
  }
  const pageWindow = {
    XMLHttpRequest: IdentityXhr,
    performance: { getEntriesByType: () => entries.map((entry) => ({ initiatorType: 'xmlhttprequest', ...entry })) },
  };
  const collector = loadCompassModule({
    pageWindow,
    dateClass: RecoveryDate,
    document: {
      body: null,
      addEventListener() {},
      querySelector(selector) {
        assert.equal(selector, '#compass-shop-header [class*="userName-"]');
        return { textContent: headerName };
      },
    },
    globals: storageGlobals(store),
  });
  return {
    collector, pending, store, pageWindow,
    advance(milliseconds) { now += milliseconds; },
    setHeader(name) { headerName = name; },
    respond(request, data, status = 200) {
      request.status = status;
      request.response = data;
      request.responseText = JSON.stringify(data);
      request.dispatchEvent(new Event('load'));
      request.dispatchEvent(new Event('loadend'));
    },
  };
}

async function recoveryTurn() {
  for (let index = 0; index < 12; index += 1) await Promise.resolve();
}

test('Compass recovers missed identity hooks using only the latest observed same-origin identity endpoints', async () => {
  const host = 'https://compass.jinritemai.com';
  const fixture = identityRecoveryFixture([
    { name: `${host}/business_api/home/unify_track?observation=old`, startTime: 1 },
    { name: `${host}/ecomauth/loginv1/get_account_info?testSignature=ephemeral-account`, startTime: 2 },
    { name: `${host}/business_api/home/unify_track?testSignature=ephemeral-shop`, startTime: 3 },
    { name: 'https://untrusted.test/business_api/home/unify_track?testSignature=never-replay', startTime: 4 },
    { name: `${host}/business_api/home/delete_account?testSignature=never-replay`, startTime: 5 },
    { name: `${host}/business_api/home/unify_track?testSignature=never-replay`, startTime: 6, initiatorType: 'img' },
    { name: 'https://test-user:test-password@compass.jinritemai.com/business_api/home/unify_track', startTime: 7 },
  ]);
  const oldList = queryCompassList(fixture.pageWindow.XMLHttpRequest);
  fixture.respond(oldList, { st: 0, data: { module_data: { core_data_0: {
    compass_general_table_value: { data: [] },
  } } } });
  assert.ok(fixture.collector.capturedTemplate());
  fixture.pending.length = 0;
  const recovered = fixture.collector.refreshIdentity();
  await recoveryTurn();
  assert.equal(fixture.pending.length, 1);
  assert.equal(new URL(fixture.pending[0].url).pathname, '/business_api/home/unify_track');
  assert.equal(new URL(fixture.pending[0].url).searchParams.get('testSignature'), 'ephemeral-shop');
  fixture.respond(fixture.pending[0], { st: 0, data: { shop_id: 'private-recovered-shop' } });
  await recoveryTurn();
  assert.equal(fixture.pending.length, 2);
  assert.equal(new URL(fixture.pending[1].url).pathname, '/ecomauth/loginv1/get_account_info');
  fixture.respond(fixture.pending[1], { st: 0, code: 0, data: {
    account_id: 'private-recovered-shop', account_name: '测试旗舰店',
  } });
  await recovered;
  assert.equal(fixture.collector.currentShop().name, '测试旗舰店');
  assert.equal(fixture.collector.capturedTemplate(), undefined, 'identity recovery must require a new video query');
  assert.equal(fixture.collector.panelView().startDisabled, true);
  for (const request of fixture.pending) {
    assert.equal(request.method, 'GET');
    assert.equal(new URL(request.url).origin, host);
    assert.deepEqual(request.headers, []);
  }
  assert.doesNotMatch([...fixture.store.values()].join('\n'), /private-recovered-shop|testSignature|ephemeral-|never-replay/);
  await fixture.collector.refreshIdentity();
  assert.equal(fixture.pending.length, 2, 'a recovered identity does not cause another replay');
});

test('Compass discards identity recovery responses when the visible shop changes during the request', async () => {
  const host = 'https://compass.jinritemai.com';
  const fixture = identityRecoveryFixture([
    { name: `${host}/business_api/home/unify_track`, startTime: 1 },
    { name: `${host}/ecomauth/loginv1/get_account_info`, startTime: 2 },
  ]);
  const recovered = fixture.collector.refreshIdentity();
  const settled = Promise.resolve(recovered).catch((error) => error);
  await recoveryTurn();
  fixture.setHeader('切换后的旗舰店');
  fixture.respond(fixture.pending[0], { st: 0, data: { shop_id: 'old-private-shop' } });
  await recoveryTurn();
  if (fixture.pending[1]) fixture.respond(fixture.pending[1], { st: 0, data: {
    account_id: 'old-private-shop', account_name: '测试旗舰店',
  } });
  await settled;
  assert.equal(fixture.collector.currentShop(), null);
  assert.equal(fixture.collector.panelView().shopName, '');
  assert.doesNotMatch([...fixture.store.values()].join('\n'), /old-private-shop|测试旗舰店/);
});

test('Compass rejects mismatched recovered account IDs and permits a fresh retry only after reset', async () => {
  const host = 'https://compass.jinritemai.com';
  const fixture = identityRecoveryFixture([
    { name: `${host}/business_api/home/unify_track`, startTime: 1 },
    { name: `${host}/ecomauth/loginv1/get_account_info`, startTime: 2 },
  ]);
  const recovered = fixture.collector.refreshIdentity();
  const rejected = assert.rejects(recovered, /身份|名称|店铺/);
  await recoveryTurn();
  fixture.respond(fixture.pending[0], { st: 0, data: { shop_id: 'expected-private-shop' } });
  await recoveryTurn();
  fixture.respond(fixture.pending[1], { st: 0, data: {
    account_id: 'different-private-shop', account_name: '测试旗舰店',
  } });
  await rejected;
  assert.equal(fixture.collector.currentShop(), null);
  assert.equal(fixture.collector.panelView().startDisabled, true);
  await assert.rejects(fixture.collector.refreshIdentity(), /身份|名称|店铺/);
  assert.equal(fixture.pending.length, 2, 'a failed recovery does not replay continuously');
  fixture.collector.resetIdentityRecovery();
  const retry = fixture.collector.refreshIdentity();
  await recoveryTurn();
  fixture.respond(fixture.pending[2], { st: 0, data: { shop_id: 'expected-private-shop' } });
  await recoveryTurn();
  fixture.respond(fixture.pending[3], { st: 0, data: {
    account_id: 'expected-private-shop', account_name: '测试旗舰店',
  } });
  assert.equal(await retry, true);
  assert.equal(fixture.collector.currentShop().name, '测试旗舰店');
  assert.doesNotMatch([...fixture.store.values()].join('\n'), /expected-private-shop|different-private-shop/);
});

test('a late identity recovery cannot erase a newer identity captured from the page', async () => {
  const host = 'https://compass.jinritemai.com';
  const fixture = identityRecoveryFixture([
    { name: `${host}/business_api/home/unify_track`, startTime: 1 },
    { name: `${host}/ecomauth/loginv1/get_account_info`, startTime: 2 },
  ]);
  const recovered = fixture.collector.refreshIdentity();
  const rejected = assert.rejects(recovered, /身份|变化|店铺/);
  await recoveryTurn();
  fixture.respond(fixture.pending[0], { st: 0, data: { shop_id: 'old-private-shop' } });
  await recoveryTurn();
  const oldAccountResponse = fixture.pending[1];
  fixture.setHeader('新的测试旗舰店');
  const currentShop = queryCompassShop(fixture.pageWindow.XMLHttpRequest, 'new-private-shop');
  fixture.respond(currentShop, { st: 0, data: { shop_id: 'new-private-shop' } });
  const currentAccount = queryCompassAccount(fixture.pageWindow.XMLHttpRequest, 'new-private-shop', '新的测试旗舰店');
  fixture.respond(currentAccount, { st: 0, data: {
    account_id: 'new-private-shop', account_name: '新的测试旗舰店',
  } });
  assert.equal(fixture.collector.currentShop().name, '新的测试旗舰店');
  fixture.respond(oldAccountResponse, { st: 0, data: {
    account_id: 'old-private-shop', account_name: '测试旗舰店',
  } });
  await rejected;
  assert.equal(fixture.collector.currentShop().name, '新的测试旗舰店');
});

test('Compass recovers a shop request with a lost loadend after 15 seconds and ignores its late response', async () => {
  const host = 'https://compass.jinritemai.com';
  const fixture = identityRecoveryFixture([
    { name: `${host}/business_api/home/unify_track`, startTime: 1 },
    { name: `${host}/ecomauth/loginv1/get_account_info`, startTime: 2 },
  ]);
  const lostRequest = queryCompassShop(fixture.pageWindow.XMLHttpRequest, 'stale-private-shop');
  assert.equal(await fixture.collector.refreshIdentity(), false);
  fixture.advance(14999);
  assert.equal(await fixture.collector.refreshIdentity(), false);
  assert.equal(fixture.pending.length, 1, 'a normal in-flight shop request is not duplicated');
  fixture.advance(2);
  const recovered = fixture.collector.refreshIdentity();
  await recoveryTurn();
  assert.equal(fixture.pending.length, 2, 'a request whose loadend was lost no longer blocks recovery');
  fixture.respond(lostRequest, { st: 0, data: { shop_id: 'stale-private-shop' } });
  assert.equal(fixture.collector.currentShop(), null, 'the expired response cannot resolve the new pending identity');
  fixture.respond(fixture.pending[1], { st: 0, data: { shop_id: 'current-private-shop' } });
  await recoveryTurn();
  assert.equal(fixture.pending.length, 3);
  fixture.respond(fixture.pending[2], { st: 0, data: {
    account_id: 'current-private-shop', account_name: '测试旗舰店',
  } });
  assert.equal(await recovered, true);
  assert.equal(fixture.collector.currentShop().name, '测试旗舰店');
  assert.equal(fixture.collector.panelView().startDisabled, true, 'collection waits for a fresh video query');
  assert.doesNotMatch([...fixture.store.values()].join('\n'), /stale-private-shop|current-private-shop/);
});

test('Compass accepts a normally completed pending identity without performing recovery requests', async () => {
  const host = 'https://compass.jinritemai.com';
  const fixture = identityRecoveryFixture([
    { name: `${host}/business_api/home/unify_track`, startTime: 1 },
    { name: `${host}/ecomauth/loginv1/get_account_info`, startTime: 2 },
  ]);
  const shopRequest = queryCompassShop(fixture.pageWindow.XMLHttpRequest, 'current-private-shop');
  assert.equal(await fixture.collector.refreshIdentity(), false);
  fixture.advance(14000);
  const accountRequest = queryCompassAccount(fixture.pageWindow.XMLHttpRequest, 'current-private-shop', '测试旗舰店');
  fixture.respond(accountRequest, { st: 0, data: {
    account_id: 'current-private-shop', account_name: '测试旗舰店',
  } });
  fixture.respond(shopRequest, { st: 0, data: { shop_id: 'current-private-shop' } });
  assert.equal(await fixture.collector.refreshIdentity(), true);
  assert.equal(fixture.pending.length, 2, 'only the page-generated requests were sent');
  assert.equal(fixture.collector.currentShop().name, '测试旗舰店');
});
