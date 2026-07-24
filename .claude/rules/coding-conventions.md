---
description: 项目全局编码规范 — TypeScript / React / 命名 / 错误处理
---

# 编码规范

## TypeScript

- **禁止 `any`**：除非确实无法推断（如第三方库无类型），否则优先使用 `unknown`、`never`、或具体的联合类型
- **不绕过 strict**：`strict: true` 已开启，不允许 `// @ts-ignore` 或 `as` 强制转换来绕过类型检查
- **类型优先于 interface**：跨文件复用的类型用 `type` 导出；仅在需要 declaration merging 时用 `interface`
- **数组泛型**：使用 `string[]` 而非 `Array<string>`

## React

- **函数组件 + Hooks**：所有新组件必须是函数组件，不引入 class 组件
- **Hooks 风格**：使用 `React.useState` / `React.useEffect` 命名空间风格（与现有代码一致）
- **Refs**: 可变值用 `useRef`，不放在 state 中
- **副作用清理**: 每个 `useEffect` 必须返回清理函数（订阅、定时器等）

## 命名

| 类别 | 风格 | 示例 |
|------|------|------|
| 文件 | kebab-case | `file-card.tsx`, `error-handler.ts` |
| 组件 | PascalCase | `FileCard`, `FilterBar` |
| 函数/变量 | camelCase | `getCachedFiles`, `selectedIndex` |
| 常量 | UPPER_SNAKE_CASE | `MEDIA_ROOT`, `NAV_COOLDOWN` |
| 类型/接口 | PascalCase | `MediaItem`, `PlayStats` |

## 导入顺序

```typescript
// 1. React 核心
import React from 'react'

// 2. 第三方库
import { z } from 'zod'
import path from 'path'

// 3. 项目内部模块（父目录）
import { asyncHandler } from '../middleware/asyncHandler.js'

// 4. 同目录模块
import { config } from './config.js'
```

## 错误处理

- **async 函数**：必须 `try/catch` 或将 Promise 链以 `.catch()` 结尾
- **Express handler**：统一用 `asyncHandler()` 包裹，错误由 errorHandler 中间件兜底
- **fetch 调用**：每个 `fetch()` 必须 `.catch(() => {})`，不能让网络错误导致未处理的 rejection

## 包管理

- **只用 pnpm**：`pnpm install`、`pnpm add`、`pnpm run` — 禁止 `npm` 和 `yarn`
- workspace 依赖安装到根目录：`pnpm install -w`
