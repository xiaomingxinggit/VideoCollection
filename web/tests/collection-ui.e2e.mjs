import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { createSyncServer } from '../server/sync-server.mjs';

test('client configures Chrome separately, resumes collection after reload, preserves archives on reset and loads Excel only for local uploads', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'collection-ui-'));
  const entered = Promise.withResolvers();
  let attempts = 0;
  const server = await createSyncServer({ dataDir, collectorOptions: {
    connect: async () => ({ page: { isClosed: () => false }, async close() {} }),
    async collectTarget({ signal, source, target, period, onIdentity }) {
      await onIdentity({ name: target || '演示店', accountId: '123', shopId: '123' });
      if (++attempts === 1) { entered.resolve(); await wait(15000, undefined, { signal }); }
      return {
        schemaVersion: 1, source, complete: true, ...period, scope: 'v1:demo',
        shop: { key: 'v1:demo', name: '演示店' }, collectedAt: new Date().toISOString(),
        scanned: 1, rows: [{ title: '示例视频 ww', watchCount: 35000 }],
      };
    },
  } });
  t.after(async () => {
    await server.closeCollector();
    server.close();
    await rm(dataDir, { recursive: true, force: true });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
  page.setDefaultTimeout(5000);
  let workbookRequests = 0;
  page.on('request', request => {
    if (/^\/assets\/workbook-[\w-]+\.js$/.test(new URL(request.url()).pathname)) workbookRequests++;
  });
  const button = name => page.getByRole('button', { name, exact: true });
  await page.clock.setFixedTime(new Date('2026-12-31T16:30:00Z'));
  await page.goto('http://127.0.0.1:' + server.address().port);
  await button('数据采集').click();
  assert.equal(await button('全部采集').getAttribute('aria-pressed'), 'true');
  await page.getByText('4 个账户', { exact: true }).waitFor();
  await page.getByText('3 家店铺', { exact: true }).waitFor();
  assert.equal(await page.getByLabel('采集范围').count(), 0);
  assert.equal(await button('本月').isDisabled(), true);
  assert.equal(await button('上月').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.getByLabel('开始日期').inputValue(), '2026-12-01');
  for (const platform of ['全部采集', '千川素材', '罗盘自营视频']) {
    await button(platform).click();
    assert.equal(await page.getByText(/Chrome 连接|手动配对|自动配对/).count(), 0);
    assert.equal(await page.getByLabel(/扩展 Token/).count(), 0);
  }
  // Reopen the shared dialog before Chrome delivers the previous close event.
  await page.getByRole('dialog').evaluate(dialog => {
    const closed = new Promise(resolve => dialog.addEventListener('close', () => resolve(), { once: true }));
    dialog.requestClose();
    document.querySelector('button[aria-label="系统设置"]').click();
    return closed;
  });
  await page.getByRole('dialog', { name: '系统设置' }).waitFor();
  await button('Chrome 连接').click();
  const extension = page.getByRole('link', { name: '安装 Playwright 扩展', exact: true });
  const storeUrl = 'https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm';
  assert.equal(await extension.getAttribute('href'), storeUrl);
  assert.equal(await extension.getAttribute('target'), '_blank');
  assert.ok(await extension.evaluate(link => link.relList.contains('noopener') && link.relList.contains('noreferrer')));
  const tokenField = page.getByLabel('扩展 Token（选填）');
  assert.equal(await tokenField.getAttribute('type'), 'password');
  assert.equal(await page.getByLabel('Chrome 配置目录').inputValue(), 'Default');
  await page.getByLabel('Chrome 配置目录').fill('Default ');
  assert.equal(await button('测试连接').isDisabled(), true);
  await button('考核目标').click();
  await button('Chrome 连接').click();
  assert.equal(await page.getByLabel('Chrome 配置目录').inputValue(), 'Default ');
  await button('保存设置').click();
  await page.getByText('连接设置已保存。').waitFor();
  if (process.platform === 'win32') {
    await tokenField.fill('test_'.repeat(8));
    await button('保存设置').click();
    await page.getByText('自动配对', { exact: true }).waitFor();
    assert.equal(await tokenField.inputValue(), '');
    await page.keyboard.press('Escape');
    await button('系统设置').click();
    await button('Chrome 连接').click();
    await page.getByLabel('清除已保存的 Token').check();
    assert.equal(await tokenField.isDisabled(), true);
    await button('保存设置').click();
    await page.getByText('手动配对', { exact: true }).waitFor();
  }
  await button('测试连接').click();
  await page.getByText('扩展连接成功。').waitFor();
  await page.keyboard.press('Escape');
  assert.ok(await button('系统设置').evaluate(el => el === document.activeElement));
  await button('数据采集').click();
  await button('罗盘自营视频').click();
  await page.getByLabel('采集范围').selectOption('current');
  await page.getByLabel('开始日期').fill('2026-01-01');
  await page.getByLabel('结束日期').fill('2026-01-31');
  await button('开始采集').click();
  await Promise.race([entered.promise, wait(5000, null, { ref: false }).then(() => assert.fail('未进入采集'))]);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), '数据采集');
  await page.reload();
  await button('数据采集').click();
  await button('暂停').click();
  await button('继续').waitFor();
  assert.equal(await page.getByLabel('结束日期').inputValue(), '2026-01-31');
  assert.equal(await page.getByLabel('开始日期').isDisabled(), true);
  await button('继续').click();
  await page.getByRole('link', { name: '下载本批' }).waitFor();
  await button('重置任务').click();
  await page.keyboard.press('Escape');
  await button('重置任务').click();
  await button('确认重置').click();
  await button('开始采集').waitFor();
  await page.keyboard.press('Escape');
  await button('文件列表').click();
  await button('加入计算').click();
  await page.getByText('2026-01-01 至 2026-01-31').waitFor();
  assert.equal(attempts, 2);

  const { files: [file] } = await (await page.request.get(new URL('/api/sync/files', page.url()).href)).json();
  const download = await page.request.get(new URL('/api/sync/files/' + file.id + '/download', page.url()).href);
  assert.ok(download.ok());
  const upload = { name: file.name, mimeType: download.headers()['content-type'], buffer: await download.body() };
  await button('上传文件').click();
  await page.getByRole('checkbox', { name: /本地文件统计期间/ }).check();
  assert.equal(workbookRequests, 0);
  await page.getByLabel('Excel 文件').setInputFiles(upload);
  await page.getByRole('alert').filter({ hasText: '请勿重复导入' }).waitFor();
  assert.equal(workbookRequests, 1);
  await button('清空').click();
  await page.getByLabel('Excel 文件').setInputFiles(upload);
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByText('2026-01-01 至 2026-01-31').waitFor();
  assert.equal(workbookRequests, 1);

  await button('夜间模式').click();
  await page.setViewportSize({ width: 375, height: 650 });
  await button('数据采集').click();
  await button('开始采集').waitFor();
  assert.ok(await page.locator('dialog[open]').evaluate(el => el.scrollWidth <= el.clientWidth));
});
