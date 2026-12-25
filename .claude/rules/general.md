---
alwaysApply: true
description: 项目通用规范 — 语言与文档、编码与格式化、依赖、Git 与提交、质量门禁、架构安全、评审与协作（所有改动生效）
---

# 项目通用规范

> 本规则对所有改动生效，是项目规范的**单一事实来源**；领域细则见 `.claude/rules/` 下其它文件，贡献流程见 `CONTRIBUTING.md`，速查见 `CLAUDE.md`。
> 当文档与工具配置（ESLint / Prettier / Husky / commit-msg）不一致时，**以工具配置为事实来源，并同步修正文档**——不要长期容忍「文档说一套、代码做一套」。

## 1. 语言与文档

- **面向用户的回复、提交说明、项目文档统一使用简体中文**；代码、命令、路径、标识符、技术术语保留英文。
- 文档按用途归类，随代码同仓库维护：
  - `.claude/rules/`：通用规范与领域细则（随代码自动生效）
  - `docs/superpowers/specs/`：设计文档，标注日期与状态（草稿 / 待批准 / 已落地）
  - `docs/superpowers/plans/`：实现计划，按任务勾选完成状态
  - `docs/INDEX.md`：文档索引，新增规范或重要文档必须登记
- 设计/方案先落地文档再写代码；实现偏离设计时在文档中回填最终决策，不留下过期计划。
- 删除或迁移模块时，同步标注历史文档为「历史快照」，避免误导（参见 `docs/ENGINEERING_STATUS.md`）。

## 2. 编码与格式化

- **统一使用分号**（`semi: true`）、单引号、2 空格缩进；client `printWidth: 100`，server-v2 沿用 Prettier 默认值。配置位于 `client/.eslintrc.json`、`client/.prettierrc.json`、`server-v2/eslint.config.mjs`、`server-v2/.prettierrc`。
- TypeScript `strict: true`；禁止 `any`、`@ts-ignore`、`as` 绕过类型检查；跨文件类型优先 `type` 导出。
- 命名与组件/Hooks 风格遵循 [coding-conventions.md](coding-conventions.md) 与 [react-components.md](react-components.md)。
- **先格式化再提交**：`pnpm lint:fix` + `pnpm format`；ESLint **0 error** 是硬要求，warning 须评估，新代码不得刻意新增 warning（未用变量、无意义 `console`、`any`、空 catch 块等）。
- CSS 视觉 token 收敛在 `client/src/styles.css` 的 `:root`，组件样式沿用 inline style + 全局 CSS，不引入 CSS Modules / styled-components / Tailwind；移动端沿用 `--breakpoint-mobile: 700px`。

## 3. 依赖与工具链

- **只用 pnpm**（当前 `pnpm@8.12.0`），禁止 `npm` / `yarn`；工作区包含 `client/` 与 `server-v2/`，根目录安装使用 `pnpm install -w`。
- 修改 Prisma schema 后执行 `pnpm -C server-v2 exec prisma generate`；生成产物不入库。
- 环境变量只放 `.env`（已忽略），模板维护在 `.env.example`；启动前用 `pnpm validate` 自检。

## 4. Git 分支与提交

- 分支从主分支切出，命名 `feature/<name>` / `fix/<name>`。
- 提交消息由 `.husky/commit-msg` 强制校验：`type(scope): subject`，允许 `feat / fix / perf / refactor / style / docs / test / chore`；subject 用祈使句、首字母小写、不超过 50 字符。
- **一次提交一个关注点**：功能/修复、纯格式化、文档更新分开提交；提交前用 `git status` 与 `git diff --stat` 自查，不夹带 `.DS_Store`、构建产物、临时脚本或无关文件。
- `.husky/pre-commit` 通过 `lint-staged` 对暂存文件执行 `eslint --fix` + `prettier --write`；钩子脚本必须保持可执行权限（`100755`），**提交前先自行跑完质量门禁**，确保钩子不会在提交时意外重写代码。
- **禁止使用 `git commit --no-verify` 绕过钩子**；仅在明确故障恢复场景临时使用，并事后补齐检查、在记录中说明原因。

## 5. 质量门禁与测试

提交与 PR 合并前必须通过：

| 检查 | 命令 | 要求 |
|---|---|---|
| Lint | `pnpm lint` | 前后端均 0 error |
| 测试 | `pnpm test` | client Vitest + server-v2 Jest 全绿 |
| 构建 | `pnpm build` | client Vite + server-v2 Nest 构建通过 |
| 类型检查 | `pnpm type-check` | 0 error（存量债务见第 8 节，新代码不得新增） |
| 环境自检 | `pnpm validate` | 配置齐全 |

- 测试位置：前端 `client/src/**/*.test.ts(x)`（Vitest），后端 `server-v2/src/**/*.spec.ts`（Jest）。
- 新增功能、bug 修复与行为变更需补测试；纯 CSS/视觉改动可偏离 TDD，但须说明替代验证方式（现有测试回归 + 构建 + 桌面 / 375px 移动端 / 全屏态视觉抽查），参考 `docs/superpowers/plans/2026-11-28-dark-cinema-theme.md`。
- 不提交调试日志、临时 `console.log` 或注释掉的实验代码；提交前确认 `git diff --check` 无空白错误。

## 6. 架构与安全底线

- 前端不直接访问文件系统，列表/缩略图走 `/api`，原始媒体走 `/media-files`；路由状态使用 URL query params。
- 所有用户路径必须经 `safeResolveRel(mediaRoot, rel)` 校验；禁止手拼绝对路径或重复 `decodeURIComponent`。
- DTO 用 `class-validator` 装饰器，校验交给全局 `ValidationPipe`；配置用 `@Inject(appConfig.KEY)` 注入，禁止直接读 `process.env`。
- 全局 `AuthGuard` 默认保护所有路由，仅 `@Public()` 端点放行；`/media-files` 静态服务不受 guard 约束。
- 文件系统变更（rename / delete / flatten / favorite）后必须调用 `clearFileCache()`。
- 已知安全/实现缺陷见 `CLAUDE.md` 与 [architecture.md](architecture.md)（`AuthGuard` 误调 `getToken()`、`safeResolveRel` 前缀误判等）；触碰相关模块前先修复，不得在已知缺陷上叠加功能。

## 7. 评审与协作

- PR 描述应包含：背景与动机、改动范围、验证命令及结果、影响面与兼容性、回滚方式、关联设计/计划文档。
- 评审重点关注：路径与鉴权安全、缓存失效、类型与错误处理、暗色主题下的对比度与移动端适配、文档与配置是否同步。
- 变更涉及规范本身时，评审必须确认配置、脚本、文档三者一致，并在 `docs/INDEX.md` 更新索引。
- AI 协作：先读规范与相关领域规则再动手；使用简体中文回复；保持最小必要改动；验证通过后再提交；不擅自跳过钩子或改动无关文件。

## 8. 规范维护与存量债务

- 规范变更流程：修改本规则 → 同步 `.claude/rules/*` 与对应工具配置 → 更新 `CONTRIBUTING.md` / `CLAUDE.md` / `docs/INDEX.md` 引用 → 用独立提交记录。
- **存量债务登记**（在独立任务中清理，不夹带在功能提交里）：
  - `pnpm type-check`：client 存在未使用导入/变量与 `FolderCard.tsx` 引用旧类型（`Folder`/`Item`）等存量错误。
  - `pnpm lint`：前后端已无 error，仍有 `no-console`、`no-unused-vars`、`react-hooks/exhaustive-deps`、`no-floating-promises`、`no-unsafe-argument` 等存量 warning，按模块逐步收敛。
