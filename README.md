# 📺 TV Server — 媒体浏览器

一个极简的本地媒体浏览应用：后端递归扫描本地目录，通过 HTTP 提供图片/视频；前端提供瀑布流画廊、无限滚动、文件夹导航与全屏播放器。无数据库，文件系统即数据源。

## 架构概览

本仓库是一个 pnpm workspace monorepo，包含三个独立包：

| 包 | 技术栈 | 说明 |
|----|--------|------|
| `server/` | Express + TypeScript | 当前稳定后端，端口 `4000` |
| `server-v2/` | NestJS + TypeScript | 后端重写版本（新架构，开发中），同样监听 `4000` |
| `client/` | React 18 + Vite + TypeScript | 前端画廊，端口 `5173`，代理 `/api`、`/media` 到后端 |

> `client` 通过 `src/lib/api.ts` 的 `v2` 开关同时对接两个后端：默认走 `server`（`/api/items`、`/api/thumb`…），开启后走 `server-v2`（`/api/list`、`/api/media/thumb`…）。当前分支默认使用 `server`，可切换 `server-v2` 体验新架构。

## 功能特性

- 🖼️ **瀑布流画廊** — CSS columns 布局，图片/视频混合展示，无限滚动加载
- 📁 **文件夹导航** — 面包屑路径，folder / flat / recursive 多种浏览模式
- 🎬 **全屏播放器** — 图片查看器 + 视频播放器（Modal），支持播放进度记忆
- ⭐ **收藏** — 收藏状态持久化在 `.metadata.json`
- 🗑️ **软删除** — `dislike` 将文件移入 `MEDIA_TRASH`，永不物理删除
- 🖼️ **缩略图按需生成** — 首次请求时由 `sharp`（图片）/ `ffmpeg`（视频）生成，缓存于 `.thumbs/`，key = `SHA1(path + mtime)`
- 🔐 **单密码鉴权** — 环境变量 `ACCESS_PASSWORD`，JWT 签名 session cookie；`/api` 与 `/media` 均需 `requireAuth`
- 📊 **播放统计** — 心跳追踪播放进度，生成热力图（heatmap），持久化于 `.playback.json`
- 🛡️ **安全加固** — `helmet`、`rate-limit`、Path 遍历防护（`safeResolveRel`）
- ✏️ **文件操作** — 重命名、软删除、将子目录文件拍平到当前目录

## 技术栈

- **后端**：Node.js + Express 4 / NestJS 11 + TypeScript（`strict`）
- **前端**：React 18 + Vite 5 + TypeScript + React Router 7 + Zustand
- **媒体处理**：`sharp`、`ffmpeg-static`（自动打包）、`jsonwebtoken`
- **校验**：后端 `zod` / 前端 `class-validator` + `class-transformer`（server-v2）
- **包管理**：pnpm 8.12 workspace
- **质量门禁**：Husky + lint-staged + ESLint + Prettier + Vitest + GitHub Actions

## 快速开始

### 1. 环境要求

- Node.js >= 18（推荐 20.x）
- pnpm >= 8.12
- FFmpeg（`ffmpeg-static` 已随依赖打包，无需单独安装）

### 2. 配置环境变量

复制模板并修改（根目录与 `server/` 各有一份，见下文配置说明）：

```bash
cp .env.example .env          # 用于 validate 脚本读取
cp server/.env.example server/.env
```

**必须** 修改 `MEDIA_ROOT` 指向你的媒体目录。

### 3. 安装依赖

```bash
pnpm install -w          # 安装整个 workspace
```

### 4. 启动开发服务器

**同时启动前后端（推荐）**：

```bash
pnpm run dev             # server + client
# 或切换到 NestJS 新后端：
pnpm run dev2            # server-v2 + client
```

**分别启动**：

```bash
pnpm run dev:server      # 仅后端（Express）→ :4000
pnpm run dev:server-v2   # 仅后端（NestJS）→ :4000
pnpm run dev:client      # 仅前端 → :5173
```

打开浏览器访问 **http://localhost:5173**

## 配置说明

### 环境变量

| 变量 | 默认 | 说明 |
|------|------|------|
| `MEDIA_ROOT` | （必填） | 媒体根目录，递归扫描 |
| `ACCESS_PASSWORD` | （必填） | 访问密码，未配置启动报错 |
| `MEDIA_TRASH` | `server/.trash` | 软删除目标目录 |
| `PORT` | `4000` | 后端端口 |
| `SESSION_SECRET` | 自动随机 | JWT 签名密钥，未配置每次启动重新生成 |
| `CORS_ORIGIN` | — | 允许的跨域来源（Express 版） |
| `VITE_API_URL` | `http://localhost:4000` | 前端 API 地址（Vite 读取） |
| `NODE_ENV` | `development` | 运行环境 |

> server-v2 使用 `joi` 在启动时校验环境（`abortEarly: true`，缺失必填项直接终止启动）。

### 目录结构

```
tv-server/
├── server/                 # Express 后端（稳定版）
│   ├── index.ts            # 入口：创建 HTTP server
│   └── src/
│       ├── app.ts          # Express 应用装配
│       ├── config.ts       # 配置加载
│       ├── middleware/     # auth / validate / asyncHandler / errorHandler / notFound
│       ├── routes/         # items / favorites / media / files / playback / auth
│       ├── services/       # scanner / thumbnail / favorite / playback / trash
│       └── utils/          # errors
├── server-v2/              # NestJS 后端（重写版）
│   └── src/
│       ├── modules/        # auth / list / list-item / media / playback / favorites
│       ├── common/guards/  # AuthGuard（全局）
│       └── config/         # app.config + env.validation
├── client/                # React 前端
│   └── src/
│       ├── components/     # Gallery / Modal / Login / BreadcrumbNav / RenameDialog / Toast
│       ├── hooks/          # useToast / useMediaQuery
│       ├── lib/            # api.ts（双后端适配）
│       └── store/          # auth.ts（Zustand）
├── docs/                  # 设计文档、工具指南、性能优化总结
├── .scripts/              # validate-env.js 等脚本
└── .claude/rules/         # architecture.md / coding-conventions.md
```

## API 概览

所有 `/api` 与 `/media` 请求均需鉴权。mutation 接口成功后清除服务端缓存，前端重新拉取。

### Express 版（`server`）

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/login` | 密码登录，下发 session cookie |
| POST | `/api/auth/logout` | 登出 |
| GET | `/api/auth/check` | 校验登录态 |
| GET | `/api/items` | 媒体列表（分页、排序、folder/flat 模式） |
| GET | `/api/favorites` | 收藏列表（树形/扁平） |
| GET | `/api/thumb?path=` | 缩略图（按需生成 + 缓存） |
| GET | `/media/...` | 媒体文件静态服务 |
| POST | `/api/rename` | 重命名 |
| POST | `/api/dislike` | 软删除到回收站 |
| POST | `/api/flatten-dir` | 子目录文件拍平 |
| POST | `/api/favorite` | 切换收藏 |
| POST | `/api/playback/start` | 开始播放追踪 |
| POST | `/api/playback/tick` | 播放进度心跳（每秒） |
| GET | `/api/playback/stats` | 播放统计 / 热力图 |

### NestJS 版（`server-v2`）

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/login` | 登录 |
| GET | `/api/auth/check` | 校验登录态 |
| GET | `/api/list` | 媒体列表 |
| GET | `/api/list/favorites` | 收藏列表 |
| GET | `/api/media/thumb` | 缩略图 |
| POST | `/api/list-item/rename` | 重命名 |
| POST | `/api/list-item/dislike` | 软删除 |
| POST | `/api/list-item/flatten-dir` | 拍平目录 |
| POST | `/api/favorites` | 切换收藏 |
| GET | `/api/playback/start` | 播放追踪 |

## 缓存体系（3 层独立缓存）

| 缓存 | 位置 | TTL | 失效方式 |
|------|------|-----|----------|
| 文件列表 | `scanner.ts` → `cachedFiles` | 5 min | 过期自动 / `clearFileCache()` |
| 收藏元数据 | `favorite.ts` → `cachedMetadata` | 手动 | `clearMetadataCache()` |
| 播放统计 | `playback.ts` → `cachedStats` | 手动 | `clearPlayStatsCache()` |

**规则**：查询（GET）只读缓存；变更（POST rename/delete/flatten/favorite）调对应 `clear*` 函数；文件列表 TTL 5 分钟，变更后立即清除强制重扫。

## 常用命令

```bash
pnpm run dev            # 同时启动 server + client
pnpm run dev2           # 同时启动 server-v2 + client
pnpm run dev:server     # 仅 Express 后端
pnpm run dev:server-v2  # 仅 NestJS 后端
pnpm run dev:client     # 仅前端
pnpm run build          # 生产构建 → client/dist/
pnpm run lint           # ESLint（前后端）
pnpm run lint:fix       # 自动修复 lint
pnpm run format         # Prettier 格式化
pnpm run test           # 运行 Vitest 测试（client/）
pnpm run validate       # 校验环境配置
pnpm run clean          # 清理构建与缓存产物
```

## 安全要点

- **Path 遍历防护**：所有用户提供的路径必须经过 `safeResolveRel()`，规范化并校验 `startsWith(MEDIA_ROOT)`，逃逸则抛错。
- **Express 已自动解码 `req.query`**，切勿再调 `decodeURIComponent()`；`req.body` 的 JSON 值未经编解码，直接使用。
- **限流**：`/media` 静态请求跳过限流（视频播放产生大量 Range 请求）。
- **软删除**：`dislike` 仅移动文件至 `MEDIA_TRASH`，永不物理删除。

## 文档

更详细的文档见 [`docs/`](docs/)：

- [快速开始](docs/QUICK_START.md)
- [文档索引](docs/INDEX.md)
- [FFmpeg 安装指南](docs/INSTALL_FFMPEG.md)
- [性能优化总结](docs/PERFORMANCE_OPTIMIZATION.md)
- [工程状态](docs/ENGINEERING_STATUS.md)
- [贡献指南](../CONTRIBUTING.md)
- 架构与编码规范见 `.claude/rules/`

## License

MIT
