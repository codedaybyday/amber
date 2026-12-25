# 暗色电影感主题（纯 CSS 换肤）设计文档

日期：2026-11-28
状态：待批准

## Intent & Why

前端界面「粗糙、无统一设计系统」，希望有质感、有辨识度。方向定为 **暗色电影感**（深黑底 + 金色高光），并**适配手机端**。落地方式选 **纯 CSS 换肤**（不引入 UI 库）。

## Goals

- 把现有浅色 Material 蓝主题整体替换为暗色电影感：深黑 `#0b0b10` 底、金色 `#f5b942` 高光。
- 覆盖全部界面：列表页、标签栏、卡片、全屏查看器、登录页、Toast、ConfirmDialog、骨架屏。
- 适配手机端（沿用 `--breakpoint-mobile: 700px`）：2 列网格、底部浮起操作栏、暗底上的可读性。
- 把散落在组件 inline style 里的硬编码色值收敛进 `:root` CSS 变量，形成统一 token。

## Non-goals / Anti-goals

- 不引入 UI 库（不引 Mantine / shadcn/ui / Tailwind）。
- 不改组件结构、不改交互逻辑（长按选择、手势、无限滚动、选中态逻辑）。
- 不做明暗多主题切换开关（只做暗色这一套）。
- **Anti-goal**：金色不能滥用导致廉价感；不能破坏手机端手写交互。

## Constraints

- 项目规范（`.claude/rules/react-components.md`）明确：样式用 inline style 对象 + 全局 CSS，不引入 CSS Modules / styled-components。本方案沿用。
- 硬编码色值大量存在于组件 inline style（Modal 33 处、Tabs 18、FilterBar 13、FileCard 10……），需逐一收敛。
- 全屏查看器、缩略图生成路径本来就偏黑，天然契合暗色主题，改动集中在列表/控件层。

## Approaches

- **A. 纯 CSS 换肤（已选）**：项目已有完整 `:root` 变量体系，换肤 = 换变量值 + 清硬编码 + 补断点。最快见效、零破坏手写交互。
- **B. Mantine（排除）**：方向定为暗色电影感后，Mantine 默认质感偏「通用现代」，金色高光需额外定制，性价比低。
- **C. shadcn/ui + Tailwind（排除）**：需引入 Tailwind + 重写全局 CSS + 收敛全部 inline style，重构量远超「换肤」诉求。

## Design（关键决定）

### Token（`:root` 变量替换 + 新增）

| 变量 | 旧值 | 新值（暗色电影感） |
|---|---|---|
| `--color-bg` | `#fff` | `#0b0b10` |
| `--color-bg-subtle` | `#fafafa` | `#15151c` |
| `--color-bg-hover` | `#f5f5f5` | `#1f1f28` |
| `--color-border` | `#eee` | `#24242e` |
| `--color-border-light` | `#e0e0e0` | `#2a2a34` |
| `--color-text` | `#333` | `#f2f2f6` |
| `--color-text-secondary` | `#666` | `#8a8a96` |
| `--color-text-muted` | `#999` | `#6a6a76` |
| `--color-primary` | `#1976d2` | `#f5b942`（金色） |
| `--color-danger` | `#d32f2f` | `#c0392b`（暗底调亮） |
| `--radius-sm/md/lg` | `4/6/8px` | `8/9/12px` |
| 新增 `--glow-primary` | — | `rgba(245,185,66,.35)`（金色光晕） |

### 组件视觉

- **卡片**：正方形、圆角 12px、底部渐变信息条（文件名 + 大小）、`▶` 时长角标、金色 `⭐` 收藏角标。
- **选中态**：2px 金色描边 + 左上角金色勾选圆点。
- **标签栏**：active 标签金色文字 + 浅金底（`rgba(245,185,66,.10)`）；sticky 保持。
- **底部操作栏（手机端）**：深色浮起 `#15151c`、圆角 14px、金色「返回」主按钮、红色「删除」、其余深灰。
- **按钮 hover**：金色光晕（`box-shadow: 0 0 0 3px var(--glow-primary)`）替代原位移阴影。
- **登录页**：背景改为深色 + 金色 accent；全屏查看器保持黑底，控件统一金色。

## What's left to the builder

- 逐处收敛 inline style 硬编码色值到变量（哪些归入已有 token、哪些新建 token，由实现时判断）。
- 手机端断点下的具体数值微调（间距、字号、卡片密度）。
- 金色在文字 / 边框 / 背景三种用法上的具体落地，确保可读性与「不廉价」的平衡。
