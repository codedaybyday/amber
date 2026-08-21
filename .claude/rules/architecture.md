---
description: 系统架构总览 — 分层结构、缓存体系、数据流向、关键设计决策
---

# 系统架构

## 分层结构

```
client/ (React 18 + Vite)          server/ (Express + TypeScript)
├── Gallery/                        ├── routes/        ← API 端点
│   ├── Gallery.tsx (主控)          ├── services/      ← 业务逻辑 + 缓存
│   ├── FileCard.tsx                ├── middleware/     ← validate / asyncHandler / errorHandler / auth
│   └── FilterBar.tsx               └── index.ts       ← 入口，创建 HTTP server
├── Modal.tsx (全屏播放器)
├── ImageViewer.tsx
└── hooks/ (useToast, useMediaQuery)
```

**核心原则：前端不直接访问文件系统，所有数据通过 `/api` 获取，媒体文件通过 `/media` 静态服务。**

## 缓存体系（3 层独立缓存）

| 缓存 | 位置 | TTL | 失效方式 |
|------|------|-----|----------|
| 文件列表 | `scanner.ts` → `cachedFiles` | 5 min | 过期自动刷新 / `clearFileCache()` |
| 收藏元数据 | `favorite.ts` → `cachedMetadata` | 无（手动） | `clearMetadataCache()` |
| 播放统计 | `playback.ts` → `cachedStats` | 无（手动） | `clearPlayStatsCache()` |

**缓存失效规则：**
- 查询操作（GET）→ 只读缓存，不失效
- 变更操作（POST rename/delete/flatten/favorite）→ 调对应的 `clear*` 函数
- 文件列表缓存 TTL 5 分钟，变更后立即 `clearFileCache()` 强制下次请求重新扫描

## 数据流向

### 鉴权流
```
请求 → requireAuth → 路由 → ...
```

### 查询流（读）
```
磁盘文件 → scanner.scanDir() → 内存缓存 (5min TTL)
  → routes/items.ts → filter/sort/paginate → JSON response
  → Gallery.loadItems() → state → 渲染卡片
```

### 变更流（写）
```
前端 POST → routes/files.ts → 文件系统操作 → clearFileCache()
  → 前端重新 loadItems() → scanner 重新扫描 → 新数据
```

### 播放追踪流（异步）
```
Modal timeupdate → POST /api/playback/tick (每秒一次)
  → playback.ts getOrCreateStats() → 更新 heatmap 数组
  → savePlayStats() → 写入 .playback.json
```

## Path 安全架构

所有接受用户输入路径的端点必须经过 `safeResolveRel()`：
```
用户输入 (relativePath)
  → safeResolveRel(rel)
    → path.join(config.mediaRoot, rel)
    → path.normalize()
    → 校验 startsWith(config.mediaRoot)
  → 通过：返回绝对路径 / 失败：抛出 Error
```

**坑：Express 已自动解码 `req.query`，不要再调 `decodeURIComponent()`；`req.body` JSON 值未经编解码，直接使用。**

## 关键设计决策

- **无数据库**：文件系统是唯一数据源，`.metadata.json` 存收藏，`.playback.json` 存播放统计
- **缩略图按需生成**：首次请求时 sharp/ffmpeg 生成，缓存在 `server/.thumbs/`，key = SHA1(path + mtime)
- **软删除**：`/api/dislike` 将文件移到 `MEDIA_TRASH`，永不物理删除
- **前端路由**：基于 URL query params（`?type=&dir=`），无 React Router 页面路由
- **状态管理**：鉴权状态用 `useAuthStore`（Zustand）；Gallery 数据仍用 React local state + URL params
