# 单密码登录功能设计

日期：2026-08-21

## 背景与目标

当前后端无鉴权（`CLAUDE.md` 明确「No auth — local network use case, single-user」），`/api` 与 `/media` 对所有能访问该主机的人开放。目标：首次进入时要求输入访问密码，登录后访问媒体库；密码错误或未登录则拒绝访问。

## 决策记录

| 决策点 | 结论 |
|--------|------|
| 鉴权模型 | 单密码（无用户名） |
| 保护范围 | `/api` 与 `/media` 均鉴权（媒体文件是核心资产，仅前端门禁会被 curl 绕过） |
| 密码配置 | 环境变量 `ACCESS_PASSWORD`，**required** —— 未配置时启动 `process.exit(1)` |
| 会话保持 | 仅当前会话 —— session cookie（不设 `Max-Age`/`Expires`），浏览器关闭即失效 |
| 会话机制 | JWT 签名 cookie（`jsonwebtoken`，HS256） |
| cookie 解析 | `cookie-parser` |
| 密码比对 | `crypto.timingSafeEqual` 恒定时间比较（明文，见下） |
| 签名密钥 | 环境变量 `SESSION_SECRET`，未配置时启动随机生成 |
| 前端 auth 状态 | `zustand`（已安装，未重度使用，正好用于跨组件触发登出） |
| 登出 | `POST /api/logout` + 前端「登出」按钮 |

密码不哈希：源头（`.env`）本身是明文，哈希无安全增益；比对用 `timingSafeEqual` 防时序侧信道。

## 后端改动

### 1. `config.ts`

Zod schema 新增：

```ts
ACCESS_PASSWORD: z.string().min(1),   // required
SESSION_SECRET: z.string().optional(),
```

配置对象新增：

```ts
accessPassword: env.ACCESS_PASSWORD,
sessionSecret:  env.SESSION_SECRET || randomBytes(32).toString('hex'),
```

`ACCESS_PASSWORD` 缺失时复用现有 `loadConfig` 的 `console.error` + `process.exit(1)` 报错路径。

### 2. 新增 `middleware/auth.ts`

```ts
export function requireAuth(req, res, next) {
  const token = req.cookies?.tv_token
  if (!token) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: '未登录' } })
  try {
    jwt.verify(token, config.sessionSecret)
    next()
  } catch {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: '登录已过期' } })
  }
}
```

### 3. 新增 `routes/auth.ts`（三个端点，均不鉴权）

- `POST /api/login`：body `{ password }`（Zod 校验）→ `timingSafeEqual` 比对（长度不等直接判失败，等长才比较）→ 成功 `jwt.sign({}, secret)` 并 `res.cookie`，失败 `401 { code: 'INVALID_PASSWORD', message: '密码错误' }`。
- `POST /api/logout`：`res.clearCookie('tv_token')` → `{ ok: true }`。
- `GET /api/auth/check`：返回 `{ authenticated: boolean }`（前端启动探测会话）。

### 4. `app.ts` 挂载顺序

```ts
app.use(cookieParser())                            // 全局限定
app.use('/api/auth', authRouter)                   // 不鉴权
app.use('/api', requireAuth, routes)               // 数据 API 鉴权
app.use('/media', requireAuth, express.static(...)) // 媒体文件鉴权
```

## Token 与 Cookie 细节

- 登录成功签发 `jwt.sign({}, config.sessionSecret)`，**不设 `expiresIn`**，生命周期完全由 cookie 控制。
- Cookie 属性：`httpOnly`（防 XSS）、`sameSite: 'lax'`（防 CSRF，同源 GET 自动携带）、`path: '/'`、**不设 `maxAge`/`expires`**（session cookie）、**不设 `secure`**（本地 http 场景，未来上 HTTPS 再加）。
- 关键验证：前端 `<video>`/`<img>` 请求 `/media/*` 是同源 GET，自动携带 `lax` cookie，故 `/media` 鉴权不影响播放。

## 前端改动

### 1. 新增 `store/auth.ts`（zustand）

```ts
export const useAuthStore = create<{
  authenticated: boolean | null   // null = 探测中
  check(): Promise<void>          // GET /api/auth/check
  login(password: string): Promise<void>   // POST /api/login
  logout(): Promise<void>         // POST /api/logout
}>(...)
```

### 2. 新增 `lib/api.ts`

```ts
export class AuthError extends Error {}

export async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init)
  if (res.status === 401) {
    useAuthStore.getState().logout()
    throw new AuthError('unauthorized')
  }
  return res   // 透传原 Response，调用方 res.ok / res.json() 照旧
}
```

### 3. 新增 `components/Login.tsx`

密码输入框（`type="password"`）+ 提交，调用 `useAuthStore.login`；失败显示错误文案（`INVALID_PASSWORD` →「密码错误」）；成功后由 `App` 切到主界面。

### 4. `App.tsx` 改造

- 挂载时 `useAuthStore.check()`。
- 按 `authenticated` 渲染：`null` → 加载态；`false` → `<Login />`；`true` → `<Gallery />`（现有 `<AppContent>`）。
- header 加「登出」按钮 → `useAuthStore.logout()`。

### 5. fetch 调用点改造（共 10 处，纯机械替换）

| # | 文件:行 | 用途 | 改动 |
|---|---------|------|------|
| 1 | `Gallery.tsx:203` | loadItems（带 abort） | `fetch(url,{signal})` → `apiFetch(url,{signal})` |
| 2 | `Gallery.tsx:319` | 文件夹检查 | `fetch(url)` → `apiFetch(url)` |
| 3 | `Gallery.tsx:507` | 批量删除 | `fetch('/api/dislike',…)` → `apiFetch(…)` |
| 4 | `Gallery.tsx:534` | 重命名 | `fetch('/api/rename',…)` → `apiFetch(…)` |
| 5 | `Gallery.tsx:593` | 目录打平 | `fetch('/api/flatten-dir',…)` → `apiFetch(…)` |
| 6 | `Gallery.tsx:619` | 收藏切换 | `fetch('/api/favorite',…)` → `apiFetch(…)` |
| 7 | `Modal.tsx:256` | 播放 start | `fetch(...).catch(()=>{})` → `apiFetch(...).catch(()=>{})` |
| 8 | `Modal.tsx:267` | 播放 tick | 同上 |
| 9 | `Modal.tsx:310` | 热力图 | `fetch(...).then(...)` → `apiFetch(...).then(...)` |
| 10 | `Modal.tsx:656` | Modal 内删除 | `fetch('/api/dislike',…)` → `apiFetch(…)` |

每处仅改函数名，参数原样。额外：`Gallery.tsx` 与 `Modal.tsx` 的 mutations `catch` 里加 `if (e instanceof AuthError) return`，避免 401 时弹出多余失败 toast。

## 错误处理

| 场景 | 行为 |
|------|------|
| 密码错误 | `401 { error: { code: 'INVALID_PASSWORD', message: '密码错误' } }` |
| 未登录 / token 无效访问 `/api` `/media` | `401 { error: { code: 'UNAUTHORIZED' } }` |
| `ACCESS_PASSWORD` 未配置 | 启动 `process.exit(1)` |
| 前端任意 401 | `apiFetch` → `logout()` → `App` 切到登录页 |

## 测试

- **后端**（新增 server 侧 vitest）：`requireAuth`（无 token / 坏 token / 好 token）、`POST /login`（对/错密码、set-cookie 有无）、JWT 签验往返。
- **前端**（现有 vitest）：`Login` 提交与错误展示、`App` 的「未登录→登录页 / 已登录→主界面」切换、`apiFetch` 401 拦截触发 logout。

## 文档同步

- `CLAUDE.md`：「No auth」决策改为「单密码登录，JWT 签名 session cookie，`/api` 与 `/media` 均鉴权」；Configuration 表补 `ACCESS_PASSWORD` / `SESSION_SECRET`。
- `.claude/rules/architecture.md`：分层补 auth 中间件与 auth 路由。
- `.claude/rules/react-components.md`：组件架构补 `Login.tsx`。

## 非目标（YAGNI，明确排除）

- 不做多用户 / 注册 / 权限角色。
- 不做密码修改 / 找回流程。
- 不做「记住我」（仅当前会话）。
- 不哈希密码存储（源头为 `.env` 明文）。
- 不做 HTTPS / `Secure` cookie（本地 http 场景）。
