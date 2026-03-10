# 工程化最佳实践指南

本文档总结了项目采用的工程化能力。

## 📋 目录

- [代码质量](#代码质量)
- [版本控制](#版本控制)
- [自动化工作流](#自动化工作流)
- [开发流程](#开发流程)
- [测试](#测试)
- [故障排查](#故障排查)

## 代码质量

### ESLint & Prettier

所有代码都遵循一致的规范。

#### 前端 (TypeScript + React)

```bash
# 检查代码风格
pnpm -C client lint

# 自动修复风格问题
pnpm -C client lint:fix

# 格式化代码
pnpm -C client format
```

**配置文件：**
- `.eslintrc.json` - ESLint 规则
- `.prettierrc.json` - 格式化规则

#### 后端 (Node.js)

```bash
# 检查代码风格
pnpm -C server lint

# 自动修复风格问题
pnpm -C server lint:fix

# 格式化代码
pnpm -C server format
```

**配置文件：**
- `server/.eslintrc.json`
- `server/.prettierrc.json`

#### 全局命令

从项目根目录运行：

```bash
# 检查所有代码
pnpm lint

# 修复所有风格问题
pnpm lint:fix

# 格式化所有文件
pnpm format

# TypeScript 类型检查
pnpm type-check
```

### TypeScript 严格模式

项目启用了 TypeScript 严格检查：

```typescript
// ✅ 好：完整的类型注解
function loadItems(offset: number, limit: number): Promise<MediaItem[]> {
  // ...
}

// ❌ 差：缺少返回类型或使用 any
function loadItems(offset, limit) {
  // ...
}
```

**关键设置：**
- `strict: true` - 启用所有严格检查
- `noUnusedLocals: true` - 禁止未使用的本地变量
- `noUnusedParameters: true` - 禁止未使用的参数
- `noImplicitReturns: true` - 函数必须显式返回

## 版本控制

### Git 钩子 (Husky)

项目配置了自动化的 Git 钩子：

#### Pre-commit 钩子

提交前自动运行 `lint-staged`：

- ESLint 检查 TypeScript/JavaScript 文件
- Prettier 格式化代码
- 自动修复常见问题

```bash
# 自动触发（提交时运行）
git add src/App.tsx
git commit -m "feat(app): update component"
# ↓ 自动运行 lint-staged
# ↓ 如果检查通过，提交成功
```

#### Commit-msg 钩子

验证提交消息格式：

**格式要求：**

```
<type>(<scope>): <subject>

<body (可选)>

<footer (可选)>
```

**类型列表：**
- `feat` - 新功能
- `fix` - 错误修复
- `perf` - 性能优化
- `refactor` - 代码重构
- `style` - 代码风格
- `docs` - 文档更新
- `test` - 测试相关
- `chore` - 维护任务

**示例：**

```bash
# ✅ 正确
git commit -m "feat(gallery): add folder aggregation mode

- Implement groupByFolder state
- Add mode toggle UI
- Update cache key generation"

# ❌ 错误
git commit -m "fixed stuff"
git commit -m "wip"
```

如果提交消息格式不正确，Git 钩子会拒绝提交。

### 配置文件

- `.lintstagedrc.json` - lint-staged 配置
- `.husky/pre-commit` - 提交前检查
- `.husky/commit-msg` - 提交消息验证

## 自动化工作流

### GitHub Actions

项目配置了两个主要的 GitHub Actions 工作流：

#### 1. Lint & Type Check (lint.yml)

**触发时机：**
- 推送到 `master`, `main`, `develop` 分支
- 创建 Pull Request

**执行步骤：**
1. 安装依赖
2. 运行 ESLint
3. 类型检查
4. 格式化检查

**Matrix 测试：** Node.js 18.x 和 20.x

#### 2. Build & Deploy (build.yml)

**触发时机：**
- 推送到 `master` 或 `main` 分支
- 创建 Release 标签 (`v*`)
- 手动触发（`workflow_dispatch`）

**执行步骤：**
1. 安装依赖
2. Lint 检查
3. 类型检查
4. 构建前端
5. 上传构建产物
6. 创建 Release（如果是标签）

**工作流文件位置：**
- `.github/workflows/lint.yml`
- `.github/workflows/build.yml`

## 开发流程

### 1. 初始化环境

```bash
# 验证环境
node .scripts/validate-env.js

# 复制环境配置
cp .env.example .env

# 安装依赖
pnpm install -w
```

### 2. 启动开发

```bash
# 同时启动后端和前端
pnpm run dev

# 或分别启动
pnpm run dev:server   # 终端 1
pnpm run dev:client   # 终端 2
```

### 3. 编码规范

**命名约定：**

```typescript
// 组件名使用 PascalCase
export function MyComponent() {}

// 函数/变量使用 camelCase
const myFunction = () => {}
const myVariable = 42

// 常量使用 UPPER_SNAKE_CASE
const MAX_ITEMS = 100
const CACHE_TTL = 30 * 1000
```

**代码组织：**

```
client/src/
├── components/          # 可复用组件
│   ├── Gallery/        # 功能组件（子组件分组）
│   ├── Modal.tsx       # 单个组件
│   └── index.ts        # 导出
├── hooks/              # 自定义 hooks
├── types/              # 全局类型定义
└── styles.css          # 全局样式
```

### 4. 代码审查清单

**提交前检查：**

```bash
# 1. 检查代码风格
pnpm lint

# 2. 类型检查
pnpm type-check

# 3. 本地测试
pnpm -C client test

# 4. 运行应用验证功能
pnpm run dev
```

## 测试

### 前端单元测试 (Vitest)

```bash
# 运行测试
pnpm -C client test

# 观察模式（开发时自动重跑）
pnpm -C client test -- --watch

# UI 界面
pnpm -C client test:ui

# 覆盖率报告
pnpm -C client test:coverage
```

**测试文件位置：**

```
client/src/
├── __tests__/          # 测试文件夹
│   └── App.test.tsx
```

**编写测试示例：**

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MyComponent from '../MyComponent';

describe('MyComponent', () => {
  it('should render correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('should handle click events', () => {
    const handleClick = vi.fn();
    render(<MyComponent onClick={handleClick} />);
    screen.getByRole('button').click();
    expect(handleClick).toHaveBeenCalled();
  });
});
```

**配置文件：**
- `client/vitest.config.ts` - Vitest 配置

## 故障排查

### ESLint 问题

**问题：** 提交被拒绝，显示 ESLint 错误

```bash
# 方案 1: 自动修复
pnpm lint:fix

# 方案 2: 查看详细错误
pnpm lint

# 方案 3: 跳过预提交钩子（不推荐）
git commit --no-verify
```

### Prettier 格式问题

```bash
# 查看格式差异
pnpm -C client format --check

# 应用格式
pnpm format
```

### TypeScript 类型错误

```bash
# 检查类型错误
pnpm type-check

# 查看详细信息
pnpm -C client type-check
```

### 环境验证

```bash
# 检查项目配置
node .scripts/validate-env.js

# 输出示例：
# ✅ Node.js version         [OK] v18.17.0
# ✅ pnpm installed          [OK] Available
# ✅ Server package.json     [OK] ✓
# ✅ Client package.json     [OK] ✓
# ✅ FFmpeg available        [OK] Bundled (ffmpeg-static)
# ✅ Sharp installed         [OK] Available
```

## 更新依赖

```bash
# 检查过时包
pnpm outdated

# 更新所有包（在工作空间中）
pnpm up -r

# 更新特定包
pnpm add -r some-package@latest
```

## 构建和部署

### 本地构建

```bash
# 构建所有项目
pnpm build

# 或分步构建
pnpm -C client build     # 前端
pnpm -C server start     # 后端提供静态资源
```

### 生产部署

详见主文档中的部署检查表。

---

**Last Updated:** 2026-03-10

**相关文档：**
- [project-architecture.md](.catpaw/rules/project-architecture.md)
- [backend-standards.md](.catpaw/rules/backend-standards.md)
- [frontend-standards.md](.catpaw/rules/frontend-standards.md)
- [README.md](README.md)
