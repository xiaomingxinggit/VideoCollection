# AGENTS.md

- **回答方式**　默认用简明中文和 Markdown 表格，第一行数据给结论。简单问题一行即可。用户指定格式时，按其要求输出。
- **工作方式**　先确认目标、现状和完成条件，说明影响结果的假设。只有不同理解会实质改变交付时才提问。做满足需求的最小改动，保留用户已有工作，通过实际使用入口验证结果并如实报告。
- **遇到阻塞**　逻辑冲突或安全漏洞阻碍实现时，暂停受影响的改动，说明原因并给出可行替代方案。

## 技能按需使用

按当前任务选用下列技能。只在进入对应步骤时读取正文，再按正文指引查阅相关资料。

| 任务 | 技能入口 |
| --- | --- |
| 编写、审查、修复或重构代码 | [Karpathy 编程指南](.agents/skills/karpathy-guidelines/SKILL.md) |
| 设计、实现或验收界面 | [界面设计与 HIG 验收](.agents/skills/project-ui/SKILL.md) |
| 为新项目确定 Git 仓库边界，或恢复任务所需的上游技能 | [项目初始化与技能恢复](.agents/skills/project-setup/SKILL.md) |
| 交付变更摘要、比较方案或编写分步说明 | [交付排版](.agents/skills/project-delivery/SKILL.md) |

## VideoCollection 项目适配

本仓库的 Web 和 Electron 客户端共用 `web/` 下的 React、TypeScript、Node 本机服务与 SheetJS。千川和罗盘由客户端发起任务，通过 Playwright 扩展连接已登录的 Chrome。维护采集逻辑时遵循各站身份校验、任务页隔离和归档边界。

配置与技能保存在本仓库。修改用户级 Codex 配置、全局指令或全局技能须有明确的相应任务。不要提交 HAR、导出、账户数据或凭证；不要记录 cookies、签名、token 或完整签名 URL。

| 本项目任务 | 按需读取 |
| --- | --- |
| 修改采集、依赖、请求、存储或导出 | [架构与数据边界](docs/agents/architecture.md) |
| 选择检查、验证采集行为、界面或导出 | [验证指南](docs/agents/validation.md) |
| 编辑仓库文件、准备提交或发布 | [代码与交付约定](docs/agents/contributing.md) |
| 开发现有客户端的布局、控件、主题或交互 | [界面设计与 HIG 验收](.agents/skills/project-ui/SKILL.md) 和 [Web 与桌面适配](.agents/skills/project-ui/references/web-desktop.md) |
