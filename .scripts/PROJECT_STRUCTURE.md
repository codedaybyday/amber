# 📁 项目结构详解

> ⚠️ **历史快照（2026-03，Express 版）**：其中的 `server/` 目录已于 2026-11 删除，当前结构以根 [README.md](../README.md) 为准。本文仅作记录。

本文档提供项目文件结构的完整说明。

```
tv-server/
│
├── 📋 项目配置文件
├── .catpaw/
│   └── rules/                          # CatPaw 规则和最佳实践
│       ├── MAIN.md                     # 规则索引
│       ├── project-architecture.md     # 项目架构
│       ├── frontend-standards.md       # 前端标准
│       ├── backend-standards.md        # 后端标准
│       ├── common-patterns.md          # 常见模式
│       └── development-workflow.md     # 开发工作流
│
├── .github/
│   └── workflows/                      # GitHub Actions 工作流
│       ├── lint.yml                    # Lint & Type Check 工作流
│       └── build.yml                   # Build & Deploy 工作流
│
├── .husky/                             # Git 钩子
│   ├── pre-commit                      # 提交前检查
│   └── commit-msg                      # 提交消息验证
│
├── .scripts/                           # 工程化脚本和文档
│   ├── ENGINEERING.md                  # 工程化最佳实践（详细）
│   ├── ENGINEERING_SUMMARY.md          # 工程化改进总结
│   ├── DEVELOPMENT_CHECKLIST.md        # 开发检查清单
│   ├── PROJECT_STRUCTURE.md            # 本文件
│   └── validate-env.js                 # 环境验证脚本
│
├── .vscode/                            # VSCode 配置
│   ├── settings.json                   # 编辑器设置
│   └── extensions.json                 # 推荐扩展
│
├── server/                             # 后端服务 (Node.js + Express)
│   ├── 📄 index.js                     # 主应用文件（1000+ 行）
│   ├── package.json                    # 后端依赖配置
│   ├── .eslintrc.json                  # ESLint 规则
│   ├── .prettierrc.json                # Prettier 格式规则
│   ├── jsconfig.json                   # JS/TS 配置
│   ├── .thumbs/                        # 缩略图缓存（git 忽略）
│   ├── .trash/                         # 回收站（git 忽略）
│   └── .metadata.json                  # 元数据（git 忽略）
│
├── client/                             # 前端应用 (React + TypeScript)
│   ├── src/
│   │   ├── 📄 App.tsx                  # 根组件
│   │   ├── 📄 main.tsx                 # 应用入口
│   │   ├── 📄 styles.css               # 全局样式
│   │   │
│   │   ├── components/                 # 可复用组件
│   │   │   ├── Gallery/                # 图库功能模块
│   │   │   │   ├── Gallery.tsx         # 主容器组件
│   │   │   │   ├── FileGallery.tsx     # 文件展示组件
│   │   │   │   ├── FileCard.tsx        # 文件卡片
│   │   │   │   ├── FolderCard.tsx      # 文件夹卡片
│   │   │   │   ├── Tabs.tsx            # 标签栏
│   │   │   │   ├── FilterBar.tsx       # 筛选栏
│   │   │   │   ├── types.ts            # 类型定义
│   │   │   │   └── index.ts            # 导出
│   │   │   │
│   │   │   ├── 📄 Modal.tsx            # 媒体查看器
│   │   │   ├── 📄 ImageViewer.tsx      # 图片查看器
│   │   │   ├── 📄 RenameDialog.tsx     # 重命名对话框
│   │   │   ├── 📄 BreadcrumbNav.tsx    # 面包屑导航
│   │   │   ├── 📄 SkeletonLoader.tsx   # 骨架屏
│   │   │   │
│   │   │   └── Toast/                  # 通知系统
│   │   │       ├── ToastContainer.tsx  # Toast 容器
│   │   │       └── ConfirmDialog.tsx   # 确认对话框
│   │   │
│   │   ├── hooks/                      # 自定义 React Hooks
│   │   │   └── useToast.ts             # Toast 和 Confirm Hook
│   │   │
│   │   └── types/                      # 全局类型定义（如需要）
│   │
│   ├── __tests__/                      # 单元测试
│   │   └── App.test.tsx                # 示例测试
│   │
│   ├── dist/                           # 构建输出（git 忽略）
│   ├── package.json                    # 前端依赖配置
│   ├── .eslintrc.json                  # ESLint 规则
│   ├── .prettierrc.json                # Prettier 格式规则
│   ├── tsconfig.json                   # TypeScript 配置
│   ├── vite.config.ts                  # Vite 配置
│   ├── vitest.config.ts                # Vitest 配置
│   ├── index.html                      # HTML 入口
│   └── .gitignore                      # 前端 git 忽略（通常无需）
│
├── 📄 package.json                     # 工作空间配置
├── pnpm-workspace.yaml                 # pnpm 工作空间定义
├── .lintstagedrc.json                  # lint-staged 配置
├── .eslintignore                       # ESLint 忽略文件
├── .gitignore                          # Git 忽略文件
├── .env.example                        # 环境变量示例
│
├── 📖 文档
├── README.md                           # 项目概述
├── QUICK_START.md                      # 快速启动指南 ⭐
├── CONTRIBUTING.md                     # 贡献指南 ⭐
└── LICENSE                             # 许可证

```

## 📝 关键文件说明

### 项目配置

| 文件 | 用途 |
|-----|------|
| `package.json` | 工作空间 npm 配置，定义全局命令 |
| `pnpm-workspace.yaml` | pnpm 工作空间定义 |
| `.env.example` | 环境变量模板 |

### ESLint 和 Prettier

| 文件 | 位置 | 用途 |
|-----|------|------|
| `.eslintrc.json` | `client/`, `server/` | ESLint 规则配置 |
| `.prettierrc.json` | `client/`, `server/` | Prettier 格式规则 |
| `.eslintignore` | 根目录 | 全局 ESLint 忽略规则 |
| `.lintstagedrc.json` | 根目录 | lint-staged 配置 |

### Git 和版本控制

| 文件 | 用途 |
|-----|------|
| `.husky/pre-commit` | 提交前自动检查 |
| `.husky/commit-msg` | 提交消息验证 |
| `.gitignore` | Git 忽略规则 |

### GitHub Actions

| 文件 | 触发条件 | 功能 |
|-----|---------|------|
| `.github/workflows/lint.yml` | Push、PR | 代码检查 |
| `.github/workflows/build.yml` | Push、Tag | 构建和发布 |

### TypeScript/JavaScript

| 文件 | 位置 | 用途 |
|-----|------|------|
| `tsconfig.json` | `client/` | 前端 TypeScript 配置 |
| `jsconfig.json` | `server/` | 后端 JavaScript 配置 |

### 测试和构建

| 文件 | 位置 | 用途 |
|-----|------|------|
| `vitest.config.ts` | `client/` | Vitest 配置 |
| `vite.config.ts` | `client/` | Vite 打包配置 |

### 文档

| 文件 | 用途 |
|-----|------|
| `README.md` | 项目概述 |
| `QUICK_START.md` | 快速启动（新手友好）⭐ |
| `CONTRIBUTING.md` | 贡献指南（开发流程）⭐ |
| `.scripts/ENGINEERING.md` | 工程化详细文档 |
| `.scripts/ENGINEERING_SUMMARY.md` | 工程化改进总结 |
| `.scripts/DEVELOPMENT_CHECKLIST.md` | 开发检查清单 |
| `.scripts/PROJECT_STRUCTURE.md` | 本文件 |

### VSCode 配置

| 文件 | 用途 |
|-----|------|
| `.vscode/settings.json` | 编辑器设置（自动格式化等） |
| `.vscode/extensions.json` | 推荐安装的扩展 |

## 🚀 快速导航

### 🟩 前端开发

**主要文件：**
- `client/src/App.tsx` - 根组件和路由
- `client/src/components/Gallery/Gallery.tsx` - 主容器组件
- `client/src/styles.css` - 全局样式

**配置文件：**
- `client/tsconfig.json` - TypeScript 配置
- `client/vite.config.ts` - 开发配置
- `client/.eslintrc.json` - 代码检查

**开发命令：**
```bash
pnpm run dev:client    # 启动开发服务器
pnpm -C client lint    # 检查代码
pnpm -C client test    # 运行测试
```

### 🟦 后端开发

**主要文件：**
- `server/index.js` - 整个后端应用（单文件设计）

**配置文件：**
- `server/package.json` - 依赖配置
- `server/.eslintrc.json` - 代码检查

**开发命令：**
```bash
pnpm run dev:server    # 启动开发服务器
pnpm -C server lint    # 检查代码
```

### 🔧 工程化工具

**关键文件：**
- `.scripts/validate-env.js` - 环境验证
- `.scripts/ENGINEERING.md` - 详细文档
- `.scripts/DEVELOPMENT_CHECKLIST.md` - 开发清单

**工作流文件：**
- `.github/workflows/lint.yml` - CI/CD 检查
- `.github/workflows/build.yml` - 构建和发布
- `.husky/pre-commit` - 提交前检查

### 📚 文档

**新手必读：**
1. `README.md` - 项目概述
2. `QUICK_START.md` - 5 分钟快速启动
3. `CONTRIBUTING.md` - 开发流程

**详细参考：**
- `.scripts/ENGINEERING.md` - 工程化配置
- `.scripts/DEVELOPMENT_CHECKLIST.md` - 开发清单

## 📊 文件统计

```
代码文件：
├── 前端代码：~2000 行（TypeScript + React）
├── 后端代码：~1000 行（Node.js）
└── 配置文件：~50 个

文档：
├── 快速启动：QUICK_START.md
├── 贡献指南：CONTRIBUTING.md
├── 工程化文档：.scripts/ENGINEERING.md
├── 开发清单：.scripts/DEVELOPMENT_CHECKLIST.md
└── 项目规则：.catpaw/rules/
```

## 🎯 常见文件操作

### 添加新组件

```
client/src/components/
└── MyNewComponent/
    ├── MyNewComponent.tsx
    ├── types.ts（如需要）
    ├── MyNewComponent.test.tsx
    └── index.ts
```

### 修改 API 端点

编辑 `server/index.js` 中的相应路由。

### 更新样式

编辑 `client/src/styles.css` 或组件的 CSS。

### 添加配置文件

配置文件通常放在相应包的根目录（`client/` 或 `server/`）。

## 🔒 重要提示

### ❌ 不要删除

- `package.json` - 工作空间配置
- `.husky/` - Git 钩子
- `.github/workflows/` - CI/CD 配置

### ⚠️ 谨慎修改

- `tsconfig.json` - 影响类型检查
- `.eslintrc.json` - 影响代码质量
- `vite.config.ts` - 影响前端构建

### 🗑️ Git 忽略文件

以下文件/目录 git 会忽略（见 `.gitignore`）：
- `node_modules/` - 依赖
- `dist/` - 构建产物
- `.env` - 环境变量
- `server/.thumbs/` - 缓存
- `server/.trash/` - 回收站
- `coverage/` - 测试覆盖率

## 📞 获取帮助

| 问题 | 参考 |
|-----|------|
| 快速启动 | `QUICK_START.md` |
| 开发流程 | `CONTRIBUTING.md` |
| 工程化工具 | `.scripts/ENGINEERING.md` |
| 代码规范 | `.catpaw/rules/` |
| 开发检查清单 | `.scripts/DEVELOPMENT_CHECKLIST.md` |

---

💡 **提示**: 这个文档可以帮助新开发者快速理解项目结构。
