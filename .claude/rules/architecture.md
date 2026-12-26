---
description: 系统架构总览 — 分层结构、鉴权、缓存体系、数据流向、关键设计决策（NestJS 版）
---

# 系统架构

## 分层结构

```
amber-web/ (React 18 + Vite)           amber-server/ (NestJS 11 + Prisma 7)
├── Gallery/                        ├── main.ts          ← bootstrap：cookieParser / api 前缀 / ValidationPipe / dev 反代
│   ├── Gallery.tsx (主控)          ├── app.module.ts    ← Config / ServeStatic / APP_GUARD 装配
│   ├── FileCard.tsx                ├── config/          ← app.config.ts（registerAs('app')）/ env.validation.ts（Joi）
│   ├── FolderCard.tsx              ├── common/
│   └── FilterBar.tsx               │   ├── guards/auth.guard.ts
├── Modal.tsx (全屏播放器)          │   ├── decorators/public.decorator.ts
├── ImageViewer.tsx                 │   └── utils/{media-scan,trash}.util.ts
└── hooks/ (useToast, useMediaQuery)└── modules/{auth,list,list-item,media,favorites,playback,prisma}
```

**核心原则**：前端不直接访问文件系统，列表/缩略图走 `/api`，原始媒体走 `/media-files` 静态服务。

## 鉴权架构

```
请求 → 全局 AuthGuard（APP_GUARD）
        ├─ Reflector 读 @Public() → 放行（login / check）
        ├─ 读 cookie tv_token
        └─ 校验 token → 失败抛 UnauthorizedException
```

- 密码校验：`AuthService.passwordMatches()` 用 `timingSafeEqual`。
- 签发/校验：`getToken()` / `check(token)`，cookie 为 httpOnly + sameSite=lax。
- ⚠️ 现状缺陷：`auth.guard.ts` 调用的是 `getToken()` 而非 `check(token)`，任意非空 cookie 都能通过；改动鉴权相关代码时必须先修这一点。

## 缓存体系

| 缓存 | 位置 | TTL | 失效方式 |
|------|------|-----|----------|
| 文件列表 | `common/utils/media-scan.util.ts` → `cachedFiles` | 5 min（`fileCacheTTL`） | 过期自动 / `clearFileCache()` |
| 收藏元数据 | `FavoritesService.cachedMetadata` → `<仓库根>/.metadata.json` | 无 | 变更后写盘（内存副本继续使用，无自动失效） |
| 播放统计 | `PlaybackService.cachedStats` → `src/.playback.json` 或 `dist/.playback.json` | 无 | 前端已关闭上报 |
| 缩略图 | `<仓库根>/.thumbs/`（`app.config.thumbDir`） | 永不过期 | 无淘汰机制 |

**规则**：GET 只读缓存；POST（rename / dislike / flatten / favorite）后调 `clearFileCache()`。

## 数据流向

### 查询（读）
```
MEDIA_ROOT 磁盘 → scanDir()（递归，跳过隐藏目录）→ 内存缓存(5min)
  → ListService.buildViewItems()（folder / flat）→ sort → paginate
  → JSON → Gallery.loadItems() → 卡片渲染
```

### 变更（写）
```
POST → DTO 校验 → Service → 文件系统操作 → clearFileCache()
  → 前端重新请求列表（缓存失效后重新扫描）
```

### 静态资源
```
/media-files/*  → ServeStaticModule(rootPath = MEDIA_ROOT)，Cache-Control 86400
/api/media/thumb?path= → MediaService（sharp / ffmpeg）→ .thumbs/ 命中或生成
```

## Path 安全架构

```
用户输入 relativePath
  → safeResolveRel(mediaRoot, rel)
    → path.normalize(path.join(mediaRoot, rel))
    → 断言 abs 未逃逸 mediaRoot
  → 通过：绝对路径 / 失败：抛 Error
```

**已知弱点**：当前用 `abs.startsWith(mediaRoot)`，同前缀兄弟目录（`/media-backup`）会误判通过；应改用 `path.relative()` 判断。

## 关键设计决策

- **文件系统即数据源**：无媒体表；收藏 `.metadata.json`、播放 `.playback.json`、缩略图 `.thumbs/`。
- **Prisma 只是接线未承载业务**：schema 仍是脚手架 `User/Post`，`PrismaService` 在 `onModuleInit` 里 `$connect()`，因此 Postgres 连接是启动前置条件。
- **缩略图按需生成**：key = `SHA1(absolutePath|mtimeMs)`，tmp+rename 落盘，24h 缓存头。
- **单密码鉴权**：`ACCESS_PASSWORD` + JWT cookie `tv_token`；`/media-files` 由静态模块直出，无 guard。
- **前端路由**：URL query params（`?type=&dir=`），无页面级 React Router 路由。
- **状态管理**：鉴权用 `useAuthStore`（Zustand），Gallery 数据用 React local state。
