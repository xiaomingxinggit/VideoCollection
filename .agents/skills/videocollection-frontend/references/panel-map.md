# 面板代码地图

需要定位前端实现时读取。以下锚点位于仓库根目录的
[qianchuan-material-collector.user.js](../../../../qianchuan-material-collector.user.js)。
函数名可能在两站 IIFE 中重复，先通过 `origin` 确认所属站点。

## 按任务定位

| 修改目标 | 搜索锚点 | 注意事项 |
| --- | --- | --- |
| 共享面板入口 | `const videoCollectionLiquidUi`、`function mount(options)` | 一个共享 Vue 模板服务两个站点 |
| 样式与材质 | `const liquidCss`、`.vc-shell`、`.vc-shell.dark` | 在 Shadow DOM 内调整主题变量及 Element Plus 映射 |
| 面板结构与绑定 | `const template`、`view.kpis` | 先检查 view/config 是否已经支持所需变化 |
| UI 状态刷新 | `view()`、`banner()`、`sync()` | `revision` 触发读取站点 `options.getView()` |
| 千川配置与视图 | `const origin = 'https://qianchuan.jinritemai.com'`、`panelView()`、`mountPanel()` | 站点 IIFE 内保留独立 hooks 和状态 |
| 罗盘配置与视图 | `const origin = 'https://compass.jinritemai.com'`、`panelView()`、`mountPanel()` | 同名函数必须结合站点作用域定位 |
| 日期交互 | `applyDates()`、`useRecentDays(days)`、`useMonth()`、`applyPanelDates` | 区分共享 UI 回调和站点日期处理 |
| 主题与位置存储 | `themeKey`、`positionKeyPrefix`、`loadTheme()`、`floatingPositionKey` | 位置按 hostId 和 launcher/panel 区分 |
| 拖拽与视口适配 | `fitFloatingPosition`、`startDrag`、`moveDrag`、`endDrag`、`handleViewportResize` | 同时考虑启动按钮和面板几何 |
| 焦点与关闭 | `openPanel()`、`closePanel()`、`@keydown.esc` | 打开后的焦点目标受开始按钮禁用状态影响 |
| 资源与生命周期 | `resourceText`、`attachShadow`、`beforeUnmount`、`__vcRestoreFrameworkGlobals` | 保留样式隔离、全局变量恢复和订阅清理 |
| Excel 与同步状态 | `videoCollectionWorkbook`、`syncDisabled`、`syncing`、`workbookError` | 同步状态来自快照配对结果，保留单页 Excel 与错误反馈 |

## 容易误改的边界

- `mount()` 把 Element Plus CSS 中的 `:root` 适配为 `:host`，深色 CSS 中的
  `html.dark` 适配为 `.vc-shell.dark`；直接注入原始全局 CSS 会破坏隔离。
- `sync()` 只在 `periodAutomatic` 且未运行时同步日期，防止刷新覆盖手动输入。
  两站 `applyPanelDates()` 在采集中提前返回，有效日期变化会清空旧 batch。
- `startDrag()` 排除 `.vc-header-actions`；`moveDrag()` 区分微小指针移动与拖拽；
  `endDrag()` 清理监听器，并抑制启动按钮拖拽结束后的误点击。
- `openPanel()` 优先聚焦可用的开始按钮，否则聚焦关闭按钮；关闭后恢复启动按钮焦点。
- `mounted()` 订阅跨页快照变化，`beforeUnmount()` 取消订阅并清理视口与指针监听器。
- `app.mount()` 后通过 `finally` 恢复框架全局变量，不让宿主页面持有被替换的对象。
- 面板只展示进度和统计，不显示结果明细预览；导出继续使用完整采集快照。
- 同步使用 `summary().ready`：双方快照完成、日期一致、采集时间相差不超过
  `maxPairAgeMs`（24 小时）。空但已完成的快照仍有效，不用行数代替完成状态。

## 导出按钮与旧文案

当前两站的 `downloadLabel` 均为“导出 Excel”，对应 `download` 回调调用
`videoCollectionWorkbook.downloadQianchuan()` 或 `downloadCompass()`。
原“总 Excel”按钮从 1.7.15 起改为“同步”，模板调用 `syncFiles()`，通过站点
`options.syncFiles` 接入 `videoCollectionWorkbook.syncCombined()`。该函数只发送
白名单采集快照到本地 `127.0.0.1:4177` 服务；`syncing` 防止重复点击，
`syncMessage` 和 `workbookError` 分别提供成功/失败反馈。
`downloadCombined()` 仍是保留的跨页工作簿导出函数，不再是面板按钮回调。

接收与计算页面在 `web/`，顶部“同步文件”打开按统计期间选择的紧凑列表，
“加入计算”后复用原结果表。手动上传保留独立入口。服务保存到忽略目录
`web/.sync-data`；同步下载 XLSX 的 `Custprops.VideoCollectionSync` 保留来源
身份及期间，手动上传时复用这些信息，避免与同步记录重复计算。

旧指南、千川的部分状态文案及保留的 `downloadCsv()` / CSV 测试仍提到 CSV。
修改导出操作区时先核对当前模板和回调；不要仅凭旧文案将按钮改回 CSV。
除非任务要求调整导出行为，否则保留现有调用链；CSV 测试通过不代表单页 Excel
按钮或工作簿内容已经验证。

## 检查入口

自动化测试位于 [tests/userscript.test.cjs](../../../../tests/userscript.test.cjs)。
修改前先查看相关测试，尤其拖拽几何、日期边界、请求回放和导出配对行为。
命令与通用实页检查见 [验证指南](../../../../docs/agents/validation.md)。
导出按钮按上文核对的当前 Excel 调用链验收；旧 CSV 检查仅覆盖仍保留的 CSV 路径。
