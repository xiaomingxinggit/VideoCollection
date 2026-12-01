# 技能来源与恢复方法

先检查当前任务引用的技能路径及所需资料是否完整。项目使用相对链接时，恢复到该链接指向的项目目录。优先从本项目的版本控制记录恢复对应版本，也可从用户级已有副本或下表上游目录取得原始技能，放入目标项目的 `.agents/skills/<技能名>/`。用户指定其他安装范围时遵循其选择。

| 技能名 | 使用场景 | 上游目录 |
| --- | --- | --- |
| `karpathy-guidelines` | 编码、审查、重构 | [multica-ai/andrej-karpathy-skills · skills/karpathy-guidelines](https://github.com/multica-ai/andrej-karpathy-skills/tree/main/skills/karpathy-guidelines) |
| `apple-design` | Apple 风格的交互、动效与排版 | [emilkowalski/skills · skills/apple-design](https://github.com/emilkowalski/skills/tree/main/skills/apple-design) |
| `apple-liquid-glass` | 玻璃材质、边缘折射与可读性回退 | [xenitV1/liquid-glass-skill · 8cf508b · MIT](https://github.com/xenitV1/liquid-glass-skill/tree/8cf508b2e5474c80d4ad6a649186f505b8548307) |
| `apple-hig-review` | 布局规划、线框原型、HIG 审查与 UI 验收 | [dickwu/apple-design-skill · ab027f0](https://github.com/dickwu/apple-design-skill/tree/ab027f02f51572fcf494cbc182dd26b888a1d2bd) |

从上游恢复时复制版本控制中的内容及适用许可，保留已有的本地修改和资源相对路径。技术选型以当前 [React 原生组件约定](../../project-ui/references/react.md) 为准；技能恢复不安装应用组件库，也不恢复历史版本中已退出的技术要求。完成后核对技能名，确认入口及所需参考文件均可读取。

恢复 `apple-liquid-glass` 时保留 `LICENSE`、材质 assets 与示例。正文开头引用当前的 [React 原生组件约定](../../project-ui/references/react.md) 和 [材质接入](../../project-ui/references/materials.md)，声明项目约定优先于上游示例。布局与流程路由到项目的 `project-ui`，避免沿用上游对本仓库未提供的移动端规划技能的引用。

HIG 技能在项目内保存完整的 `SKILL.md`、`references/`、`scripts/` 与 `LICENSE`。上游名称同样为 `apple-design`，项目安装名和前置元数据 `name` 使用 `apple-hig-review`，描述覆盖布局规划、线框原型、审查与验收。更新或恢复时保留项目的 [验收约定](../../apple-hig-review/references/project-conventions.md)及技能正文对它的引用。

若项目验收约定也已缺失，先从本项目版本历史恢复。历史无副本时，根据根规则的中文表格要求、项目 UI 约定和适用的 WCAG 标准重建，明确完整评审与局部复验的读取范围、Web 与原生的验收边界，再在技能正文开头引用并声明其优先级。项目内技能、项目验收约定与相对引用均可用后，恢复完成。

`project-ui`、`project-setup`、`project-delivery` 及 HIG 的项目约定是本仓库维护的规则，从项目历史和当前用户要求恢复，不用上游默认内容覆盖。恢复后检查本地相对链接，并试读当前任务的路由，确认不会引入已经停用的组件方案或扩大目标平台。
