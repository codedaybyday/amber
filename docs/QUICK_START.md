# 快速启动指南

## 💻 系统要求

- Node.js >= 18（推荐 20.x）
- pnpm >= 8.12.0
- PostgreSQL（amber-server 的 Prisma 启动时连接；可用本地或远程实例）
- FFmpeg（`ffmpeg-static` 随依赖安装，无需单独装）

## 🚀 快速启动

### 1️⃣ 安装依赖

```bash
pnpm install -w
pnpm -C amber-server exec prisma generate
```

### 2️⃣ 配置环境变量

```bash
cp amber-server/.env.example amber-server/.env
```

编辑 `amber-server/.env`：

- `MEDIA_ROOT` — 媒体目录（必填），例如 `MEDIA_ROOT=/path/to/your/media`
- `ACCESS_PASSWORD` — 访问密码（必填；当前 Joi 校验写的是 `number()`，遇字母密码会启动失败，见 README 已知问题）
- `DATABASE_URL` — PostgreSQL 连接串（必填，Prisma 在 `onModuleInit` 连接）
- 可选：`MEDIA_TRASH`、`PORT`（默认 4000）、`SESSION_SECRET`、`NODE_ENV`

> `.env` 相对**启动目录**读取，所以务必用 `pnpm -C amber-server start` 启动，不要直接在别处 `node dist/main`。

### 3️⃣ 环境自检

```bash
pnpm validate
```

### 4️⃣ 启动开发服务器

```bash
pnpm run dev              # 后端 :4000 + 前端 :5173
```

或分别启动：

```bash
pnpm run dev:server       # 仅后端（NestJS）
pnpm run dev:server:watch # 仅后端，watch
pnpm run dev:client       # 仅前端
```

### 5️⃣ 访问

浏览器打开 **http://localhost:5173**（登录后进入画廊）。

> 开发期代理是硬编码局域网 IP：`amber-server/src/main.ts` 反代到 `192.168.1.101:5173`，`amber-web/vite.config.ts` 反代 `/api` 到 `192.168.1.101:4000`。换网络需同时改这两处。

## 📋 常用命令

### 开发

```bash
pnpm run dev              # 同时启动后端和前端
pnpm run dev:server       # 仅后端
pnpm run dev:client       # 仅前端
```

### 代码质量

```bash
pnpm lint                 # ESLint（amber-server + client）
pnpm lint:fix             # 自动修复
pnpm format               # Prettier 格式化
pnpm type-check           # 前端 tsc + 后端 tsc --noEmit
```

### 测试

```bash
pnpm test                 # client vitest --run + amber-server jest
pnpm test:server          # 仅后端 jest
pnpm test:ui              # 前端测试 UI
pnpm test:coverage        # 前端覆盖率
```

### 构建与运行

```bash
pnpm build                # amber-web/dist + amber-server/dist
pnpm build:client         # 仅前端
pnpm build:server         # 仅后端
pnpm start                # node amber-server/dist/main（生产）
```

> 生产模式下 `NODE_ENV=production` 时，后端会把 `amber-web/dist` 挂到 `/`，同时提供 `/api` 与 `/media-files`。

### 其他

```bash
pnpm validate             # 环境自检
pnpm clean                # 清理构建产物
```

## 📁 项目结构

```
amber/
├── amber-server/                 # 后端 (NestJS 11 + Prisma 7)
│   ├── src/
│   │   ├── main.ts            # bootstrap
│   │   ├── app.module.ts      # 根模块
│   │   ├── config/            # 类型化配置 + Joi 校验
│   │   ├── common/            # guard / utils
│   │   └── modules/           # auth / list / list-item / media / favorites / playback / prisma
│   ├── prisma/                # schema 与迁移
│   └── package.json
├── amber-web/                    # 前端 (React 18 + Vite + TS)
│   ├── src/
│   └── vite.config.ts
├── docs/                      # 文档
├── .claude/rules/             # 架构 / 路由 / 服务层 / 组件规范
├── .github/workflows/         # CI
├── .scripts/                  # validate-env.js 等
└── package.json               # workspace 配置
```

> Express 版后端 `server/` 已于 2026-11 删除，历史代码见 git 标签 `archive/express-server`。

## 🔍 工程化能力

- **ESLint + Prettier + TypeScript(strict)**：前后端统一门禁
- **Husky + lint-staged**：提交前自动 lint/format，commit-msg 校验 conventional commit
- **Vitest（前端）+ Jest（amber-server）**：双测试栈
- **GitHub Actions**：`lint.yml`（lint / type-check / format check）、`build.yml`（前端构建 + Prisma generate + 后端构建）

## 📝 Git 工作流

```bash
git add .
git commit -m "feat(gallery): add folder aggregation mode"
# pre-commit: lint-staged；commit-msg: type(scope): subject
```

类型：`feat` / `fix` / `perf` / `refactor` / `style` / `docs` / `test` / `chore`

## 🐛 故障排查

### 端口被占用

```bash
lsof -i :4000   # 后端
lsof -i :5173   # 前端
kill -9 <PID>
```

### 启动时报环境校验失败

- 缺 `MEDIA_ROOT` / `ACCESS_PASSWORD` → 补 `amber-server/.env`
- 报 `ACCESS_PASSWORD must be a number` → 密码含字母，受 Joi `number()` 限制（已知问题，待改 `Joi.string()`）

### Prisma 连不上数据库

- 检查 `DATABASE_URL`，并确认 `pnpm -C amber-server exec prisma generate` 已执行
- 若暂时不想用数据库，见 README「已知问题」第 6 条（可移除 `PrismaModule`）

### 依赖问题

```bash
pnpm clean && pnpm install -w
```

### 类型错误

```bash
pnpm type-check
pnpm -C amber-server exec tsc --noEmit -p tsconfig.json
```

## 🔗 相关文档

- [README.md](../README.md)
- [文档索引](INDEX.md)
- [架构规范](../.claude/rules/architecture.md)
- [API 路由规范](../.claude/rules/api-routes.md)
- [服务层规范](../.claude/rules/services.md)
- [贡献指南](../CONTRIBUTING.md)

## ❓ 常见问题

**Q: 如何更换媒体目录？**
A: 改 `amber-server/.env` 的 `MEDIA_ROOT`，重启后端。

**Q: 生产如何部署？**
A: `pnpm build` 生成 `amber-web/dist` + `amber-server/dist`，`NODE_ENV=production pnpm start`（后端同时托管前端）。

**Q: 为什么打开后端 :4000 也能看到页面？**
A: 开发期 `main.ts` 把非 API 请求反代到 Vite dev server（硬编码 IP）。

**Q: 测试文件放哪？**
A: 前端 `amber-web/src/**/__tests__` 或 `*.test.ts(x)`；后端 `amber-server/src/**/*.spec.ts`（Jest）。
