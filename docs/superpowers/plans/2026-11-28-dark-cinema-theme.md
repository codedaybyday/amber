# 暗色电影感主题（纯 CSS 换肤）实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把前端从浅色 Material 蓝主题整体换成「暗色电影感」（深黑 `#0b0b10` + 金色 `#f5b942`），并适配手机端，同时把散落的硬编码色值收敛进 `:root` CSS 变量。

**Architecture:** 纯 CSS 换肤，不引库、不改组件结构与交互逻辑。核心是替换 `client/src/styles.css` 的 `:root` 设计 token，再逐区域把组件 inline style 里的硬编码色值替换为变量引用或统一 class。全屏查看器/缩略图本就走黑底，改动集中在列表、标签、控件层。

**Tech Stack:** React 18 + Vite + TypeScript；全局 `styles.css` + 组件 inline `style={{}}`（项目规范，不引入 CSS Modules / styled-components / Tailwind）。

**Spec:** `docs/superpowers/specs/2026-11-28-dark-cinema-theme-design.md`

## 测试策略说明（偏离 TDD）

本计划是纯 CSS 换肤，无运行时行为变化，颜色是已由 mockup 确认的视觉决策，**不新增颜色单元测试**。每任务的验证 = **现有 vitest 回归不破坏** + **`build`/`lint` 通过** + **视觉抽查**（预期观感写在步骤里）。这是对 CSS 任务的合理调整；若某任务意外改动到 DOM 结构/文本，回归测试会立即暴露。

## Global Constraints

- 验证命令（均在仓库根目录执行）：
  - `pnpm -C client test`（client vitest，现有 3 个测试文件必须全绿）
  - `pnpm -C client build`（vite build，含 tsc 类型检查）
  - `pnpm -C client lint`
- token 变量名以 Task 1 定义为准，后续任务一律引用，禁止再写裸色值。
- 断点沿用 `--breakpoint-mobile: 700px`；不新增断点变量。
- 组件用 `React.useState` / `React.useEffect` 命名空间风格；禁止 `any`。
- 每任务完成后独立 `git commit`（conventional commits，`feat(theme): ...` 或 `style: ...`）。

## Review Focus

1. **暗底文字对比度**：`#666`/`#999` 直接映射到暗色 token 后，次级文字可能看不清 → 各区域视觉抽查时核对次级文字可读。
2. **金色做文字色时的可读性**：`#f5b942` 在 `#0b0b10` 上对比度足够，但在浅金底 `rgba(245,185,66,.10)` 上若文字也是金，会糊 → active 标签视觉抽查。
3. **手机端底部操作栏溢出**：按钮多（返回/全选/删除/重命名/全不选）在 375px 下可能换行溢出 → Task 4 视觉抽查 `flex-wrap` 与字号。
4. **全屏查看器白色控件残留**：`Modal.tsx` 有 `rgba(255,255,255,...)` 控件，暗色下未统一会突兀 → Task 5 视觉抽查全屏态。
5. **hover 光晕不适用于触屏**：手机无 hover，金色描边/光晕不能只靠 `:hover` 呈现，选中态/收藏必须有非 hover 的可见态 → Task 3、4 视觉抽查触屏态。

---

### Task 1: 替换 `:root` 设计 token 与全局 class

**Files:**
- Modify: `client/src/styles.css:1-44`（`:root` 变量块）
- Modify: `client/src/styles.css:38-54`（`body`、`header`、`.app`、`.loading`）
- Modify: `client/src/styles.css:105-260`（`.tabs*`、`.tab`、`.tab.active`、`.card`、`.name`、`.modal*`、`.image-controls button` 等全局 class 内的硬编码色值）

**Interfaces:**
- Produces（后续任务引用这些变量，不再写裸色值）：
  - 色：`--color-bg` `--color-bg-subtle` `--color-bg-hover` `--color-border` `--color-border-light` `--color-text` `--color-text-secondary` `--color-text-muted` `--color-primary` `--color-danger` `--color-warning` `--color-success`
  - 新增：`--glow-primary`、`--color-overlay`（沿用）
  - 圆角：`--radius-sm` `--radius-md` `--radius-lg`；阴影：`--shadow-sm/md/lg`

- [ ] **Step 1: 替换 `:root` 变量值为暗色电影感 token**

按 spec 的 Token 表改值：`--color-bg`→`#0b0b10`、`--color-bg-subtle`→`#15151c`、`--color-bg-hover`→`#1f1f28`、`--color-border`→`#24242e`、`--color-border-light`→`#2a2a34`、`--color-text`→`#f2f2f6`、`--color-text-secondary`→`#8a8a96`、`--color-text-muted`→`#6a6a76`、`--color-primary`→`#f5b942`、`--color-danger`→`#c0392b`、`--radius-sm/md/lg`→`8/9/12px`；新增 `--glow-primary: rgba(245,185,66,.35)`。`--color-warning`/`--color-success` 保留或微调为暗底可读值。

- [ ] **Step 2: 更新 `body` 默认前景/背景色，及全局 class 中的硬编码色值**

`body` 的 `color`/`background` 改用 `var(--color-text)`/`var(--color-bg)`；`.tabs` 背景与 `box-shadow`、`.tab.active`（`#111`→暗底反色）、`.card` 背景/边框、`.name` 文字色、`.image-controls button` 背景等改用对应变量。

- [ ] **Step 3: 验证**

Run: `pnpm -C client build` + `pnpm -C client lint`
Expected: build 与 lint 通过。

- [ ] **Step 4: 视觉抽查**

Run: `pnpm dev`（或 `pnpm -C client dev`）打开 `http://localhost:5173`
Expected: 整个界面底色变深黑、文字变浅、标签/卡片不再是浅色 Material 蓝。

- [ ] **Step 5: Commit**

```bash
git add client/src/styles.css
git commit -m "feat(theme): 暗色电影感 token 与全局 class"
```

---

### Task 2: 收敛 Gallery 列表区组件硬编码色值

**Files:**
- Modify: `client/src/components/Gallery/FileCard.tsx`（卡片、选中态、收藏按钮、信息条 inline style）
- Modify: `client/src/components/Gallery/FolderCard.tsx`
- Modify: `client/src/components/Gallery/FilterBar.tsx`
- Modify: `client/src/components/Gallery/Tabs.tsx:44-124`（顶部标签栏，非底部操作栏）
- Modify: `client/src/components/BreadcrumbNav.tsx`

**Interfaces:**
- Consumes: Task 1 定义的 `--color-*`、`--radius-*`、`--glow-primary`。

- [ ] **Step 1: 替换 FileCard 内硬编码色值**

把 `#1976d2`（选中态描边/底）→`var(--color-primary)`、收藏按钮 `rgba(255,255,255,0.8)`/`#fff` 底 → 暗色半透明底 + `var(--color-text)`，信息条 `rgba(0,0,0,0.6)` 保留（缩略图上遮罩），`#333` 文字 → `var(--color-text)`。

- [ ] **Step 2: 替换 FolderCard / FilterBar / Tabs 标签栏 / BreadcrumbNav 硬编码色值**

`#fff` 背景 → `var(--color-bg)`/`var(--color-bg-subtle)`，`#1976d2`/`#2196f3` → `var(--color-primary)`，`#eee`/`#ddd`/`#e0e0e0` 边框 → `var(--color-border)`/`var(--color-border-light)`，`#333`/`#666`/`#999` 文字 → `var(--color-text)`/`var(--color-text-secondary)`/`var(--color-text-muted)`。

- [ ] **Step 3: 验证**

Run: `pnpm -C client test` + `pnpm -C client build` + `pnpm -C client lint`
Expected: 测试全绿、build 与 lint 通过。

- [ ] **Step 4: 视觉抽查**

Expected: 列表页卡片、标签栏、面包屑在暗色下无残留白色块、无蓝色 accent 残留。

- [ ] **Step 5: Commit**

```bash
git add client/src/components/Gallery client/src/components/BreadcrumbNav.tsx
git commit -m "feat(theme): 收敛列表区组件色值到 token"
```

---

### Task 3: 卡片视觉细化（选中态 / 角标 / 光晕）

**Files:**
- Modify: `client/src/components/Gallery/FileCard.tsx`（选中态描边、勾选圆点、收藏角标、时长角标、信息条）
- Modify: `client/src/styles.css`（`.card` hover 光晕、`.card .media-wrap`）

**Interfaces:**
- Consumes: Task 1 的 `--color-primary`、`--glow-primary`、`--radius-lg`。

- [ ] **Step 1: 选中态改为金色描边 + 金色勾选圆点**

选中卡片 `border: 2px solid var(--color-primary)`；选中勾选元素由 checkbox 改为视觉统一的金色圆点 `✓`（保持原 `onToggleSelect` 交互不变，仅改呈现）。

- [ ] **Step 2: 收藏/时长角标与信息条**

收藏角标用 `var(--color-primary)`（金色 `⭐`/`☆`）；`▶` 时长角标用暗色半透明底；信息条改底部渐变 `linear-gradient(transparent, rgba(0,0,0,.78))`。

- [ ] **Step 3: 卡片 hover 光晕**

`.card:hover` 加 `box-shadow: 0 0 0 3px var(--glow-primary)`，替代原位移阴影。

- [ ] **Step 4: 验证**

Run: `pnpm -C client test` + `pnpm -C client build`
Expected: 测试全绿、build 通过。

- [ ] **Step 5: 视觉抽查（含触屏态）**

Expected: 选中态金色描边清晰、勾选圆点可见（不依赖 hover）；收藏/时长角标在暗色卡片上可读。

- [ ] **Step 6: Commit**

```bash
git add client/src/components/Gallery/FileCard.tsx client/src/styles.css
git commit -m "feat(theme): 卡片选中态与角标视觉细化"
```

---

### Task 4: 手机端底部操作栏与断点微调

**Files:**
- Modify: `client/src/components/Gallery/Tabs.tsx:126-269`（`bottom-action-bar` 内所有按钮 inline style）
- Modify: `client/src/styles.css:133-162`（`.bottom-action-bar` 及其 `@media` 断点）

**Interfaces:**
- Consumes: Task 1 的 `--color-bg-subtle`、`--color-border`、`--color-primary`、`--color-danger`。

- [ ] **Step 1: 底部操作栏容器改为深色浮起**

容器 `background: var(--color-bg-subtle)`、`border-top: 1px solid var(--color-border)`、圆角 `14px`、`margin` 使其浮起（移动端）。

- [ ] **Step 2: 按钮统一语义色**

「返回」`--color-primary` 金色填充 + 深字；「删除」`--color-danger`；「重命名」「全选」深灰；「打平」用 `--color-success`。移除各按钮 `#1976d2`/`#4caf50`/`#ff9800`/`#d32f2f`/`#ccc` 硬编码。

- [ ] **Step 3: 断点微调**

`@media (max-width:700px)` 下确认 `flex-wrap: wrap` 生效、按钮字号/内边距适配 375px，避免溢出。

- [ ] **Step 4: 验证**

Run: `pnpm -C client test` + `pnpm -C client build`
Expected: 测试全绿、build 通过。

- [ ] **Step 5: 视觉抽查（375px 宽度）**

Expected: 底部栏深色浮起、金色「返回」主按钮醒目、按钮不溢出、选中态按钮语义色正确。

- [ ] **Step 6: Commit**

```bash
git add client/src/components/Gallery/Tabs.tsx client/src/styles.css
git commit -m "feat(theme): 手机端底部操作栏暗色化"
```

---

### Task 5: 全屏查看器 / 登录页 / Toast / Dialog 暗色化

**Files:**
- Modify: `client/src/components/Modal.tsx`（全屏控件、进度条、`rgba(255,255,255,...)` 控件）
- Modify: `client/src/components/ImageViewer.tsx`
- Modify: `client/src/components/Login.tsx`（或 `styles.css` 的 `.login-*` 类）
- Modify: `client/src/components/Toast/ToastContainer.tsx`（`TOAST_COLORS`）
- Modify: `client/src/components/Toast/ConfirmDialog.tsx`
- Modify: `client/src/components/RenameDialog.tsx`
- Modify: `client/src/components/SkeletonLoader.tsx`（`styles.css` 的 `.skeleton-*`）

**Interfaces:**
- Consumes: Task 1 的全部 token。

- [ ] **Step 1: 全屏查看器控件统一金色**

`Modal.tsx`/`ImageViewer.tsx` 中 `rgba(255,255,255,...)` 控件底 → 暗色半透明 `rgba(21,21,28,.6)`，高亮/进度条 accent → `var(--color-primary)`。

- [ ] **Step 2: 登录页暗色化**

`.login-container` 渐变（`#e3f2fd` 蓝底）→ 深色底 + 金色 accent 光斑；`.login-input`/`.login-submit` 用暗色 token 与 `--color-primary`。

- [ ] **Step 3: Toast / ConfirmDialog / RenameDialog / SkeletonLoader 统一**

`TOAST_COLORS` 五色微调为暗底可读值（success/danger/warning/info/loading）；`ConfirmDialog`/`RenameDialog` 的 `#fff`/`#333`/`#666`/`#ddd`/`#f5f5f5` → 对应 token；`.skeleton-*` 背景 → 暗色 token。

- [ ] **Step 4: 验证（含回归）**

Run: `pnpm -C client test` + `pnpm -C client build` + `pnpm -C client lint`
Expected: `Login.test.tsx` 仍全绿、build 与 lint 通过。

- [ ] **Step 5: 视觉抽查**

Expected: 全屏查看器无白色控件残留、登录页暗色金色、Toast/Dialog 暗色统一、骨架屏暗色。

- [ ] **Step 6: Commit**

```bash
git add client/src/components
git commit -m "feat(theme): 查看器/登录/Toast/Dialog 暗色化"
```

---

### Task 6: 全量回归与收尾

**Files:**
- Modify: `docs/superpowers/specs/2026-11-28-dark-cinema-theme-design.md`（如实现中有偏离，回填最终 token 值）

- [ ] **Step 1: 全量回归**

Run: `pnpm test` + `pnpm type-check` + `pnpm lint` + `pnpm build`
Expected: 全部通过（client vitest + server jest 均绿）。

- [ ] **Step 2: 端到端视觉抽查（桌面 + 375px + 全屏查看器 + 登录）**

Expected: 无浅色残留、无蓝色 accent 残留、金色高光统一、手机端底部栏与卡片正常。

- [ ] **Step 3: Commit（如有文档回填）**

```bash
git add docs/superpowers/specs
git commit -m "docs: 回填暗色主题最终 token"
```
