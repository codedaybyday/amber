# Server v2 — NestJS 后端

`tv-server` 的**后端重写版本**，基于 [NestJS](https://nestjs.com/) 11 + TypeScript（strict）。目标是把原 Express 版（`server/`）改造为模块化、依赖注入、DTO 校验驱动的架构。当前与 `server/` 并行维护，由 `client` 通过 `src/lib/api.ts` 的 `v2` 开关切换。

> 端口与 `server` 一致（默认 `4000`）。生产构建输出到 `server-v2/dist/`。

## 技术栈

- NestJS 11（`@nestjs/core` / `@nestjs/common` / `@nestjs/platform-express`）
- `@nestjs/config` — 类型化配置（`registerAs('app', …)`）
- `@nestjs/serve-static` — 媒体文件 + 前端静态资源托管
- `class-validator` + `class-transformer` — DTO 校验与 HTTP 参数自动转换
- `joi` — 启动时环境变量校验（`abortEarly: true`）
- `jsonwebtoken` + `cookie-parser` — 单密码登录，httpOnly cookie 鉴权
- `sharp` + `ffmpeg-static` — 缩略图按需生成
- `fs-extra` — 文件系统操作

## 模块结构

```
src/
├── main.ts                    # 入口：bootstrap，全局 ValidationPipe + cookieParser
├── app.module.ts              # 根模块：装配 Config / ServeStatic / 全局 AuthGuard
├── config/
│   ├── app.config.ts          # 类型化配置工厂（token: 'app'）
│   └── env.validation.ts      # Joi 环境校验（ACCESS_PASSWORD / MEDIA_ROOT 必填）
├── common/
│   ├── guards/auth.guard.ts   # 全局 CanActivate 守卫（@Public() 放行）
│   ├── decorators/public.decorator.ts
│   └── utils/
│       ├── media-scan.util.ts # safeResolveRel / clearFileCache / imageExts / videoExts
│       └── trash.util.ts       # moveToTrash / ensureTrashDir
└── modules/
    ├── auth/          # 登录 / 校验登录态 / 签发 token
    ├── list/          # GET 媒体列表 / 收藏列表
    ├── list-item/     # POST 重命名 / 软删除 / 拍平目录
    ├── media/         # GET 缩略图
    ├── favorites/     # POST 收藏开关
    └── playback/      # （暂未迁移，仅占位）
```

## 核心设计

### 鉴权
- **单密码登录**：`ACCESS_PASSWORD` 环境变量。登录接口校验密码后，向 `tv_token`（httpOnly, `sameSite: lax`）cookie 写入 token。
- **全局守卫**:`app.module.ts` 通过 `providers: [{ provide: APP_GUARD, useClass: AuthGuard }]` 注册全局 `AuthGuard`。除标记 `@Public()` 的接口（登录、校验登录态、静态资源）外，全部需要有效 token。
- 与 `server/` 的差异：cookie 名为 `tv_token`（Express 版由 `requireAuth` 中间件处理）。

### 配置
- `ConfigModule.forRoot({ validationSchema: envValidationSchema, load: [appConfig] })`，全局可用。
- 业务侧通过 `@Inject(appConfig.KEY)` 注入 `ConfigType<typeof appConfig>`，获得类型安全的 `mediaRoot` / `mediaTrash` / `clientRoot` / `thumbDir` / `fileCacheTTL` 等。
- **启动即校验**：`ACCESS_PASSWORD` 与 `MEDIA_ROOT` 缺失会直接终止启动。

### 静态资源（`ServeStaticModule`）
| serveRoot | 目录 | 说明 |
|-----------|------|------|
| `/media-files` | `MEDIA_ROOT` | 媒体文件，`Cache-Control: public, max-age=86400` |
| `''` | `client/dist` | 前端构建产物，`exclude: ['/api{*path}']` 避免覆盖 API |

> 注意：`server-v2` 的媒体静态前缀是 **`/media-files`**，而 `server/` 是 `/media`，前端 `v2` 模式已适配。

### Path 安全
所有接受用户路径的接口都经过 `safeResolveRel(mediaRoot, rel)`：规范化后校验 `startsWith(mediaRoot)`，逃逸即抛错。变更操作（rename / dislike / flatten）成功后调用 `clearFileCache()` 强制下次重扫。

### 缩略图
`GET /api/media/thumb?path=<relativePath>`（兼容 `p` / `id` 参数）→ `MediaService` 用 `sharp`（图片）/ `ffmpeg`（视频）生成，缓存于 `.thumbs/`，按 `path + mtimeMs` 生成文件名；响应 `Cache-Control: public, max-age=86400`。

## API 端点

全局前缀 `/api`，除标注外均需鉴权。

| 方法 | 路径 | 公开 | 说明 |
|------|------|------|------|
| POST | `/api/auth/login` | ✅ | 校验密码，写入 `tv_token` cookie |
| GET | `/api/auth/check` | ✅ | 返回 `{ authenticated }` |
| GET | `/api/list` | ❌ | 媒体列表（分页 / 排序 / folder·flat 模式） |
| GET | `/api/list/favorites` | ❌ | 收藏列表 |
| GET | `/api/media/thumb` | ❌ | 缩略图（按需生成 + 缓存） |
| POST | `/api/list-item/rename` | ❌ | 重命名，返回新相对路径 |
| POST | `/api/list-item/dislike` | ❌ | 软删除到 `MEDIA_TRASH` |
| POST | `/api/list-item/flatten-dir` | ❌ | 子目录文件拍平到当前目录 |
| POST | `/api/favorites` | ❌ | 切换收藏（`{ path, isFavorite }`），持久化 `.metadata.json` |
| GET | `/api/playback/start` | ❌ | 占位（播放追踪暂未迁移） |

> 与 `server/` 的差异：暂无 `logout`、`/playback/tick`、`/playback/stats`；媒体静态前缀为 `/media-files`。

## 配置（环境变量）

与 `server/` 共用同一套变量；`server-v2` 额外在启动时强制校验。

| 变量 | 必填 | 默认 | 说明 |
|------|------|------|------|
| `ACCESS_PASSWORD` | ✅ | — | 访问密码 |
| `MEDIA_ROOT` | ✅ | — | 媒体根目录（递归扫描） |
| `MEDIA_TRASH` | | `server-v2/.trash` | 软删除目标目录 |
| `PORT` | | `4000` | 后端端口 |
| `SESSION_SECRET` | | 随机生成 | JWT 签名密钥 |
| `CORS_ORIGIN` | | `*` | 跨域来源 |
| `NODE_ENV` | | `development` | 运行环境 |

复制模板：`cp server-v2/.env.example server-v2/.env`（若不存在，参考根 `server/.env.example`）。

## 常用命令

```bash
pnpm -C server-v2 install     # 安装依赖（或根目录 pnpm install -w）
pnpm run dev:server-v2        # 启动（nest start），监听 4000
pnpm -C server-v2 start:dev   # watch 模式
pnpm -C server-v2 build       # 编译到 dist/
pnpm -C server-v2 start:prod  # 运行 dist/main（生产）
pnpm -C server-v2 lint        # ESLint（--fix）
pnpm -C server-v2 format      # Prettier
pnpm -C server-v2 test        # Jest 单元测试
pnpm -C server-v2 test:e2e    # Jest e2e
```

## 与 `server/`（Express 版）的差异速查

| 维度 | `server/` | `server-v2/` |
|------|-----------|--------------|
| 框架 | Express 4 | NestJS 11 |
| 校验 | `zod`（中间件） | `class-validator` DTO（全局 Pipe） |
| 鉴权 | `requireAuth` 中间件 | 全局 `AuthGuard` + `@Public()` |
| 媒体静态 | `/media` | `/media-files` |
| Cookie 名 | — | `tv_token` |
| 播放追踪 | 完整 | 暂未迁移（占位） |
| 前端切换 | 默认 | `v2` 开关开启 |

## License

UNLICENSED（私有）
