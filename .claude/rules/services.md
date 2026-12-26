---
alwaysApply: false
description: 服务层编写规范 — 编辑 amber-server/src/modules/*/*.service.ts 与 common/utils 时生效
paths: amber-server/src/modules/**/*.service.ts
---

# 服务层规范（NestJS）

## 模块职责

| 服务 | 文件 | 职责 |
|------|------|------|
| `ListService` | `modules/list/list.service.ts` | 目录/flat 视图构建、排序、分页、收藏列表 |
| `ListItemService` | `modules/list-item/list-item.service.ts` | 重命名、删除、拍平目录 |
| `MediaService` | `modules/media/media.service.ts` | 缩略图生成（sharp / ffmpeg-static），缓存命名 |
| `FavoritesService` | `modules/favorites/favorites.service.ts` | 读写 `.metadata.json`，内存缓存 |
| `PlaybackService` | `modules/playback/playback.service.ts` | 读取 `.playback.json`（写入未迁移） |
| `AuthService` | `modules/auth/auth.service.ts` | 密码比对、JWT 签发与校验 |
| `PrismaService` | `modules/prisma/prisma.service.ts` | Prisma Client 生命周期（`onModuleInit` 连接） |
| 工具 | `common/utils/media-scan.util.ts` | `scanDir` / `getCachedFiles` / `clearFileCache` / `safeResolveRel` |
| 工具 | `common/utils/trash.util.ts` | `moveToTrash` / `ensureTrashDir`（当前删除路径未使用） |

## 依赖注入

- 服务用 `@Injectable()`，通过构造函数注入其它 service / 配置。
- 配置统一 `@Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>`，禁止直接 `process.env`。
- 模块内 `exports` 需要把被外部使用的 service 导出，并在目标模块里 `imports` 对应模块。

## 缓存模式

```typescript
// 字段声明
declare cachedXxx?: Xxx | null;

// 惰性加载（幂等，失败回落默认值）
async getCachedXxx(): Promise<Xxx> {
  if (!this.cachedXxx) this.cachedXxx = await this.loadXxx();
  return this.cachedXxx!;
}

// 变更后写盘；需要强制刷新时再置空
```

模块级缓存（`media-scan.util.ts` 的 `cachedFiles`）用 `clearFileCache()` 失效，任何文件系统变更后必须调用。

## 扫描与路径

- `scanDir()` 递归、跳过 `.` 开头目录与非图片/视频扩展名；**不要**在通用工具里加业务关键词过滤。
- `safeResolveRel(mediaRoot, rel)` 是唯一路径入口；当前实现为 `startsWith` 前缀校验，存在同前缀误判，改动时用 `path.relative()`。
- 文件 ID = `Buffer.from(absolutePath).toString('base64')`，解码后必须再次校验在 `MEDIA_ROOT` 内。

## 缩略图

- 目录：`app.config.thumbDir`（`<仓库根>/.thumbs/`）
- key：`SHA1(absolutePath + '|' + mtimeMs)` — 文件变更后自动重新生成
- 图片：`sharp` resize width 640，JPEG q80；视频：`ffmpeg-static` 取第 1 秒帧，失败回落系统 `ffmpeg`
- 写入统一 tmp + `rename`，避免读到半截文件
- 无并发限制与淘汰机制；批量请求时注意 CPU 峰值

## 错误处理

- 读取类失败回落空值（`new Map()` / 空 Set），不阻断列表。
- 写入类失败要能让调用方知道：不要在 service 里 `catch` 后静默返回成功。
- 删除语义现状：`list-item.service.ts` 使用 `fs.unlink` 永久删除（且目录会 `EISDIR` 失败），`trash.util.ts` 的软删除逻辑被注释掉；恢复软删除时同时改文档与 README。
