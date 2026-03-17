# 快速启动指南

## 💻 系统要求

- Node.js >= 16 (推荐 18.x 或 20.x)
- pnpm >= 8.12.0
- FFmpeg (自动包含在依赖中)

## 🚀 快速启动 (< 5 分钟)

### 1️⃣ 验证环境

```bash
node .scripts/validate-env.js
```

### 2️⃣ 配置环境变量

```bash
# 复制环境文件模板
cp .env.example .env

# 编辑 .env，配置以下变量：
# MEDIA_ROOT - 媒体文件目录（必须）
# 例如：MEDIA_ROOT=/path/to/your/media

# 可选配置：
# MEDIA_TRASH - 回收站目录（默认：server/.trash）
# PORT - 后端端口（默认：4000）
# VITE_API_URL - API 服务器地址（默认：http://localhost:4000）
```

**重要提示：** 必须修改 `MEDIA_ROOT` 指向包含图片/视频的目录。默认值 `/Users/liubeijing/Downloads/v` 是开发者的本地路径。

### 3️⃣ 安装依赖

```bash
pnpm install -w
```

### 4️⃣ 启动开发服务器

**选项 A：同时启动前后端（推荐）**

```bash
pnpm run dev
# 浏览器自动打开 http://localhost:5173
```

**选项 B：分别启动**

```bash
# 终端 1：启动后端
pnpm run dev:server
# 输出: Server running on http://localhost:4000

# 终端 2：启动前端
pnpm run dev:client
# 输出: VITE v5.2.0 ready in 123 ms
#      ➜  Local:   http://localhost:5173/
```

### 5️⃣ 访问应用

打开浏览器访问 **http://localhost:5173**

## 📋 常用命令

### 开发

```bash
pnpm run dev              # 同时启动后端和前端
pnpm run dev:server       # 仅启动后端
pnpm run dev:client       # 仅启动前端
```

### 代码质量

```bash
pnpm lint                 # 检查代码风格 (前后端)
pnpm lint:fix             # 自动修复风格问题
pnpm format               # 格式化代码
pnpm type-check           # TypeScript 类型检查
```

### 测试

```bash
pnpm test                 # 运行单元测试
pnpm test:ui              # 打开测试 UI
pnpm test:coverage        # 生成覆盖率报告
```

### 构建

```bash
pnpm build                # 构建前端（生成 client/dist）
pnpm start                # 构建后启动生产服务器
```

### 其他

```bash
pnpm validate             # 验证项目环境
pnpm setup                # 完整环境初始化
pnpm clean                # 清理构建产物
```

## 📁 项目结构

```
tv-server/
├── server/               # 后端 (Node.js + Express)
│   ├── index.js         # 主应用
│   └── package.json
├── client/              # 前端 (React + TypeScript)
│   ├── src/
│   ├── package.json
│   └── vite.config.ts
├── .github/workflows/   # GitHub Actions
├── .husky/              # Git 钩子
├── .scripts/            # 实用脚本
└── package.json         # 工作空间配置
```

## 🔍 工程化能力

项目已配置了完整的工程化支持：

### ✅ 代码检查
- **ESLint** - 代码风格检查
- **Prettier** - 自动代码格式化
- **TypeScript** - 类型安全

### ✅ 版本控制
- **Husky** - Git 钩子（提交前自动检查）
- **lint-staged** - 仅对修改的文件进行检查
- **Commit-msg** - 提交消息验证

### ✅ 自动化测试
- **Vitest** - 单元测试框架
- **React Testing Library** - 组件测试

### ✅ 持续集成
- **GitHub Actions** - 自动化工作流
  - 代码检查
  - 类型检查
  - 构建验证

## 📝 Git 工作流

### 提交代码

```bash
# 1. 修改文件
vim src/App.tsx

# 2. 暂存变更
git add .

# 3. 提交 (自动运行 lint-staged)
git commit -m "feat(app): update component"
# ✅ 自动检查并修复风格问题
# ✅ 验证提交消息格式
```

### 提交消息格式

```
<type>(<scope>): <subject>
```

**类型：** `feat`, `fix`, `perf`, `refactor`, `style`, `docs`, `test`, `chore`

**示例：**
```
feat(gallery): add folder aggregation mode
fix(modal): fix video playback issue
docs(readme): update installation guide
```

## 🐛 故障排查

### 问题：端口已被占用

```bash
# 后端端口 4000
lsof -i :4000
kill -9 <PID>

# 前端端口 5173
lsof -i :5173
kill -9 <PID>
```

### 问题：依赖安装失败

```bash
# 清理并重新安装
pnpm clean
pnpm install -w
```

### 问题：ESLint 错误被拒绝

```bash
# 自动修复
pnpm lint:fix

# 或查看详细错误
pnpm lint
```

### 问题：TypeScript 类型错误

```bash
# 检查类型
pnpm type-check

# 查看前端详细信息
pnpm -C client type-check
```

## 🔗 相关文档

- [工程化最佳实践](.scripts/ENGINEERING.md) - 详细的工程化配置指南
- [README.md](README.md) - 项目概述
- [项目架构规范](.catpaw/rules/project-architecture.md) - 架构设计
- [前端标准](.catpaw/rules/frontend-standards.md) - 前端最佳实践
- [后端标准](.catpaw/rules/backend-standards.md) - 后端最佳实践

## ❓ 常见问题

**Q: 如何改变媒体目录？**
A: 编辑 `.env` 文件，修改 `MEDIA_ROOT` 环境变量。

**Q: 构建生产版本如何部署？**
A: 运行 `pnpm build`，然后 `pnpm start`。详见生产构建说明。

**Q: 如何跳过 Git 钩子？**
A: `git commit --no-verify` (不推荐)

**Q: 测试文件放在哪里？**
A: `src/__tests__/` 目录下，文件名以 `.test.ts` 或 `.test.tsx` 结尾。

---

**需要帮助？** 查看 [.scripts/ENGINEERING.md](.scripts/ENGINEERING.md) 获取详细文档。
