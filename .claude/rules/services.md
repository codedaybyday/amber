---
alwaysApply: false
description: 服务层编写规范 — 编辑 server/src/services/ 下文件时生效
paths: server/src/services/**
---

# 服务层规范

## 模块职责

| 服务 | 文件 | 职责 |
|------|------|------|
| scanner | `scanner.ts` | 递归扫描 MEDIA_ROOT，过滤媒体文件，内存缓存 |
| thumbnail | `thumbnail.ts` | 按需生成缩略图（图片用 sharp，视频用 ffmpeg） |
| trash | `trash.ts` | 软删除：移动文件到 MEDIA_TRASH |
| favorite | `favorite.ts` | 读写 .metadata.json，管理收藏列表 |
| playback | `playback.ts` | 读写 .playback.json，记录播放次数与热力图 |

## 缓存模式

所有带缓存的服务遵循同一模式：

```typescript
// 1. 模块级私有缓存变量
let cachedXxx: SomeType | null = null

// 2. 异步加载函数（幂等，失败返回空/默认值）
async function loadXxx(): Promise<SomeType> { ... }

// 3. 公开的获取函数（懒加载）
export async function getCachedXxx(): Promise<SomeType> {
  if (!cachedXxx) cachedXxx = await loadXxx()
  return cachedXxx
}

// 4. 公开的清除函数（供路由层在变更后调用）
export function clearXxxCache() { cachedXxx = null }
```

## Scanner 特殊注意事项

- **`getCachedFiles()`** 5 分钟 TTL 自动过期，变更操作后主动调 `clearFileCache()`
- **`safeResolveRel(rel)`** 是 path 安全校验的唯一入口，不要在服务层绕过它直接拼接路径
- 扫描时跳过隐藏目录（`.` 开头）和包含「扫码」关键词的路径
- 文件 ID = `Buffer.from(absolutePath).toString('base64')`，解码可还原绝对路径

## 缩略图服务

- 缓存目录：`server/.thumbs/`
- 缓存 key：`SHA1(relativePath + mtime)` — 文件内容变更时自动重新生成
- 图片：`sharp` 转 JPEG，最大宽度 400px
- 视频：`ffmpeg-static` 取第 1 秒帧，fallback 到系统 ffmpeg
- HTTP 响应头：`Cache-Control: public, max-age=86400`

## 播放统计服务

- 数据文件：`server/.playback.json`（已 gitignore）
- 结构：`Map<string, { playCount: number, heatmap: number[] }>`
- `heatmap[i]` = 第 i 秒被观看的次数（1 秒粒度）
- `savePlayStats()` 自动裁剪尾部连续的 0，减小文件体积
- 并发安全：上次写入覆盖前次（last write wins），对热力图计数器可接受

## 错误处理

- 文件 I/O 错误用 try/catch + `console.warn`/`console.error`，不让服务层异常传播到路由层
- 加载失败返回空/默认值，不抛异常（如 `loadPlayStats` 失败返回 `new Map()`）
