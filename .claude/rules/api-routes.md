---
alwaysApply: false
description: API 路由编写规范 — 编辑 server/src/routes/ 下文件时生效
paths: server/src/routes/**
---

# API 路由规范

## 路由文件模板

```typescript
import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { validate } from '../middleware/validate.js'

const router = Router()

// 1. 先定义 Zod schema
const myBody = z.object({ ... })

// 2. 再写 handler
router.post(
  '/my-endpoint',
  validate({ body: myBody }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    // ...
    res.json({ ok: true })
  })
)

export { router as myRouter }
```

## 强制要求

1. **Zod 校验** — 所有输入（query / body / params）必须用 `validate()` 中间件 + Zod schema，不允许在 handler 内手动校验
2. **asyncHandler 包裹** — 每个 async handler 必须包裹在 `asyncHandler()` 中，确保抛出的错误被 errorHandler 捕获
3. **Path 安全** — 接受用户输入的路径参数时，必须调用 `safeResolveRel()`，它会校验路径不逃逸 `MEDIA_ROOT`
4. **缓存失效** — 变更类操作（rename / delete / flatten / favorite 切换）后必须调用 `clearFileCache()` 使文件列表缓存失效
5. **Metadata 变更** — favorite 变更后还需 `clearMetadataCache()`；playback 统计数据通过 `savePlayStats()` 持久化

## 常见陷阱

- **`req.query` 已被 Express 自动解码** — 不要再调用 `decodeURIComponent()`，否则含 `%` 的路径会被破坏
- **`req.body` 是原始 JSON** — 通过 `validate()` 后，body 中的路径值未经 URL 编解码，直接使用即可
- **路由注册** — 新路由文件创建后，必须在 `server/src/routes/index.ts` 中 import 并 `router.use()`

## 响应格式

```typescript
// 成功
res.json({ ok: true, ...data })

// 错误（由 errorHandler 统一处理，抛 AppError 子类即可）
throw new NotFoundError('文件不存在')
```
