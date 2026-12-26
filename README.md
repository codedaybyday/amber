# 琥珀 Amber — 私人媒体库

琥珀（Amber）是一个极简的本地私人媒体库应用：后端递归扫描本地目录，通过 HTTP 提供图片/视频与缩略图；前端提供瀑布流画廊、无限滚动、文件夹导航与全屏查看器。没有业务数据库，文件系统就是数据源（收藏与播放统计落 JSON 文件）。

> **架构变更说明（2026-11）**：原 Express 版后端 `server/` 已删除，仓库只保留 NestJS 版 `amber-server/`。历史代码可通过归档标签 `archive/express-server` 找回：`git checkout archive/express-server -- server`。

## 架构概览

pnpm workspace monorepo，两个包：

| 包 | 技术栈 | 说明 |
|----|--------|------|
| `amber-server/` | NestJS 11 + TypeScript(strict) + Prisma 7 | 唯一的后端，监听 `4000` |
| `amber-web/` | React 18 + Vite 5 + TypeScript + Zustand | 前端画廊，`5173`；生产构建后由后端托管 |

前端已完全对接 v2 接口（`amber-web/src/lib/api.ts` 中 `v2 = true`），媒体静态前缀为 **`/media-files`**（旧的 `/media` 已随 Express 版移除）。

## 功能特性

- 🖼️ **瀑布流画廊** — CSS columns 布局，图片/视频混合，无限滚动分页
- 📁 **文件夹导航** — 面包屑路径，`folder`（逐层）/ `flat`（递归平铺）两种模式
- 🎬 **全屏播放器** — 图片查看器 + 视频播放器，播放进度记忆（localStorage）
- ⭐ **收藏** — 持久化在根目录 `.metadata.json`
- 🖼️ **缩略图按需生成** — `sharp`（图片）/ `ffmpeg-static`（视频），缓存于 `.thumbs/`，key = `SHA1(absolutePath + mtime)`
- 🔐 **单密码鉴权** — `ACCESS_PASSWORD` + JWT 签名 cookie（`tv_token`，httpOnly），全局 `AuthGuard` + `@Public()`
- ✏️ **文件操作** — 重命名、删除、把子目录内容拍平到父目录
- 📊 **播放统计** — 后端仅保留占位接口，前端已关闭热力图上报（见「已知问题」）

## 快速开始

### 环境要求

- Node.js >= 18（推荐 20.x）
- pnpm >= 8.12
- PostgreSQL（amber-server 启动时 Prisma 会连接；当前数据库尚未承载业务数据，但连接是启动前置条件）

### 安装与配置

```bash
cp amber-server/.env.example amber-server/.env   # 填 MEDIA_ROOT / ACCESS_PASSWORD / DATABASE_URL
pnpm install -w                            # 安装 workspace 依赖
pnpm -C amber-server exec prisma generate     # 生成 Prisma Client（首次或 schema 变更后）
pnpm validate                              # 环境自检
```

### 启动

```bash
pnpm run dev              # 后端 (NestJS :4000) + 前端 (Vite :5173)
pnpm run dev:server       # 仅后端
pnpm run dev:server:watch # 仅后端，watch 模式
pnpm run dev:client       # 仅前端
```

访问 **http://localhost:5173**。

> 开发期后端 `main.ts` 还把非 `/api`、非 `/media-files` 的请求反代到 `192.168.1.101:5173`，Vite 也把 `/api` 反代到 `192.168.1.101:4000`。这两处是**硬编码局域网 IP**，换网络环境时必须改（见「已知问题」）。

### 生产

```bash
pnpm build     # amber-web/dist + amber-server/dist
pnpm start     # node amber-server/dist/main
```

`NODE_ENV=production` 时 `ServeStaticModule` 会把 `amber-web/dist` 挂到 `/`（排除 `/api{*path}`）。

## 配置（amber-server/.env）

| 变量 | 必填 | 默认 | 说明 |
|------|------|------|------|
| `MEDIA_ROOT` | ✅ | — | 媒体根目录，递归扫描 |
| `ACCESS_PASSWORD` | ✅ | — | 访问密码；Joi 校验缺失即终止启动 |
| `DATABASE_URL` | ✅（运行时） | — | PostgreSQL 连接串；Prisma `onModuleInit` 会 `$connect()` |
| `MEDIA_TRASH` | | `<仓库根>/.trash` | 回收站目录（当前删除逻辑未使用，见已知问题） |
| `PORT` | | `4000` | 后端端口 |
| `SESSION_SECRET` | | 每次启动随机 | JWT 签名密钥；未配置时重启会使旧 cookie 失效 |
| `NODE_ENV` | | `development` | 生产环境额外托管前端静态资源 |

配置读取：`ConfigModule.forRoot({ envFilePath: ['.env'], load: [appConfig] })`，业务侧通过 `@Inject(appConfig.KEY)` 使用。**`.env` 相对启动目录**，所以要用 `pnpm -C amber-server start` 这种方式启动。

## 目录结构

```
amber/
├── amber-server/                  # NestJS 后端（唯一）
│   ├── prisma/                 # schema（当前仍是脚手架 User/Post 模板）
│   ├── src/
│   │   ├── main.ts             # bootstrap：cookieParser / 全局前缀 api / ValidationPipe / dev 反代
│   │   ├── app.module.ts       # 装配 Config、ServeStatic、全局 AuthGuard
│   │   ├── config/             # app.config.ts（类型化配置）+ env.validation.ts（Joi）
│   │   ├── common/             # guards/auth.guard.ts、utils/media-scan.util.ts、utils/trash.util.ts
│   │   └── modules/            # auth / list / list-item / media / favorites / playback / prisma
├── amber-web/                     # React 前端
│   └── src/
│       ├── components/         # Gallery / Modal / ImageViewer / Login / Toast / RenameDialog …
│       ├── lib/api.ts          # 接口地址（v2）
│       └── store/auth.ts       # Zustand 鉴权状态
├── docs/                       # 指南与历史记录（Express 时代的文档已标注归档）
├── .scripts/                   # validate-env.js（环境自检）
└── .claude/rules/              # 架构 / 路由 / 服务层 / React 组件规范（已按 NestJS 更新）
```

## API

全局前缀 `/api`；除 `@Public()` 标注外均需 `tv_token` cookie。

| 方法 | 路径 | 公开 | 说明 |
|------|------|------|------|
| POST | `/api/auth/login` | ✅ | 校验密码，写 httpOnly cookie |
| GET | `/api/auth/check` | ✅ | 返回 `{ authenticated }` |
| GET | `/api/list` | ❌ | 媒体列表（`dir` / `mode=folder|flat` / `type=all|image|video` / `sortBy` / `sortOrder` / `offset` / `limit`） |
| GET | `/api/list/favorites` | ❌ | 收藏列表（同样支持分页与 folder/flat） |
| GET | `/api/media/thumb?path=` | ❌ | 缩略图（按需生成 + 24h 缓存头） |
| GET | `/media-files/...` | ❌ | 原始媒体静态文件（`Cache-Control: max-age=86400`） |
| POST | `/api/list-item/rename` | ❌ | 重命名，`{ path, newName }` |
| POST | `/api/list-item/dislike` | ❌ | 删除，`{ id | ids | path | paths }` |
| POST | `/api/list-item/flatten-dir` | ❌ | 子目录内容上移一层，`{ dirPath }` |
| POST | `/api/favorites` | ❌ | 收藏开关，`{ path, isFavorite }` |
| GET | `/api/playback/start` | ❌ | **占位**，空实现（播放追踪未迁移） |

## 缓存与数据文件

| 数据 | 位置 | TTL | 失效 |
|------|------|-----|------|
| 文件列表 | `common/utils/media-scan.util.ts` 模块级 `cachedFiles` | 5 min（`fileCacheTTL`） | 过期自动 / 变更操作后 `clearFileCache()` |
| 收藏元数据 | `FavoritesService.cachedMetadata` → 根目录 `.metadata.json` | 手动 | 写盘后仍用内存副本；无自动失效 |
| 播放统计 | `PlaybackService` → `amber-server/src/.playback.json`（dev）/ `amber-server/dist/.playback.json`（prod） | 手动 | 当前前端已关闭上报 |
| 缩略图 | 根目录 `.thumbs/`（`app.config.thumbDir`） | 永不过期 | 无清理机制 |

## 安全要点

- **路径校验**：所有用户输入的相对路径经 `safeResolveRel(mediaRoot, rel)`，`normalize` 后校验未逃逸 `MEDIA_ROOT`。
- **鉴权**：全局 `AuthGuard`，登录态由 JWT cookie 承载；`/media-files` 静态资源无 guard（由 `ServeStaticModule` 直出，依赖前端接口鉴权）。
- **输入校验**：DTO + 全局 `ValidationPipe`（`whitelist: true`，自动 `transform`）。
- **重命名/删除/拍平**：均限制在 `MEDIA_ROOT` 内。

## 已知问题（待修复）

按严重度排列，详情对应代码位置：

1. **鉴权未校验 token**：`common/guards/auth.guard.ts` 调用 `authService.getToken()`（无条件下发新 token）而非 `check(token)`，任意 `tv_token` 值都能通过。→ 应改为 `check()`。
2. **删除为永久删除且目录删不掉**：`list-item.service.ts` 中 `fs.unlink(abs)` 替代了 `moveToTrash`，目录会抛 `EISDIR`；同时 `list-item.controller.ts` 的 `dislike` 没有 `await`，客户端拿不到真实结果。
3. **拍平目录可能丢文件**：同名目标被跳过但源目录仍被 `rm` 删除。
4. **路径前缀校验不严谨**：`startsWith(mediaRoot)` 对同前缀兄弟目录（如 `/media-backup`）失效。
5. **`ACCESS_PASSWORD` 被声明为 `Joi.number()`**：含字母的密码启动即失败；`DATABASE_URL` 未纳入 Joi 校验。
6. **Prisma 未承载业务**：schema 还是脚手架 `User/Post`，`ListService.testdb()` 是遗留调试方法；当前只为连接而依赖 Postgres。
7. **dev 代理与 Vite 代理硬编码 `192.168.1.101`**；且后端代理在 production 也挂载。
8. **播放统计文件路径依赖 `__dirname`**：源码运行与编译运行落到不同目录（`src/.playback.json` vs `dist/.playback.json`）。
9. **缩略图无并发限制、无淘汰**；扫描为串行 `fs.stat`，大库首次请求较慢。
10. **测试覆盖薄弱**：仅 client 3 个测试文件 + amber-server 脚手架 spec，核心 service 无单测。

## 常用命令

```bash
pnpm run dev / dev:server / dev:client
pnpm build / build:client / build:server
pnpm start
pnpm lint / lint:fix / format
pnpm type-check
pnpm test / test:watch / test:server / test:coverage
pnpm validate
pnpm clean
```

## 文档

- [文档索引](docs/INDEX.md)
- [快速开始](docs/QUICK_START.md)
- [FFmpeg 安装指南](docs/INSTALL_FFMPEG.md)
- [性能优化（历史记录，Express 版）](docs/PERFORMANCE_OPTIMIZATION.md)
- 架构与编码规范：`.claude/rules/`
- 贡献流程：[CONTRIBUTING.md](CONTRIBUTING.md)

## License

MIT
