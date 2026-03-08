---
ruleType: Always
description: 开发工作流、提交规范、测试和调试指南
---

# 开发工作流和规范

## 环境设置

### 初始安装

```bash
# 1. 安装工作空间依赖
cd /Volumes/liubeijing/Desktop/code/tv-server
pnpm install -w

# 2. 验证环境
node --version    # >= 16
pnpm --version    # >= 8

# 3. 检查后端依赖
pnpm -C server install

# 4. 检查前端依赖
pnpm -C client install
```

### 开发模式启动

```bash
# 终端 1: 启动后端
pnpm run dev:server
# Output: Server running on http://localhost:4000
# Serving media from: /Users/liubeijing/Downloads/v

# 终端 2: 启动前端
pnpm run dev:client
# Output: VITE v5.2.0 ready in 123 ms
# ➜  Local:   http://localhost:5173/
# ➜  press h to show help

# 访问应用
open http://localhost:5173
```

### 生产构建

```bash
# 1. 构建前端
pnpm -C client build
# Output: ✓ 123 modules transformed. built in 2.34s
# dist/ 包含 index.html 和 assets/

# 2. 启动生产服务器
pnpm -C server start
# Server 自动提供 client/dist 中的静态文件

# 访问应用
open http://localhost:4000
```

## 代码组织

### 文件结构规范

```
tv-server/
├── .catpaw/rules/           # ✅ 本规则文件目录
│   ├── project-architecture.md
│   ├── frontend-standards.md
│   ├── backend-standards.md
│   ├── common-patterns.md
│   └── development-workflow.md
│
├── server/
│   ├── index.js             # ✅ 单一入口，核心逻辑
│   ├── package.json
│   ├── .thumbs/             # 缩略图缓存（git 忽略）
│   ├── .trash/              # 回收站（git 忽略）
│   └── .metadata.json       # 元数据（git 忽略）
│
├── client/
│   ├── src/
│   │   ├── App.tsx          # ✅ 根组件（路由 + UI）
│   │   ├── main.tsx         # ✅ 入口点
│   │   ├── styles.css       # ✅ 全局样式
│   │   ├── components/
│   │   │   ├── Gallery/
│   │   │   │   ├── Gallery.tsx      # ✅ 主容器组件
│   │   │   │   ├── FileGallery.tsx  # 展示组件
│   │   │   │   ├── FileCard.tsx     # 卡片组件
│   │   │   │   ├── Tabs.tsx         # 选项卡组件
│   │   │   │   ├── FilterBar.tsx    # 筛选组件
│   │   │   │   ├── types.ts         # 类型定义
│   │   │   │   └── index.ts         # 导出
│   │   │   ├── Modal.tsx    # 媒体查看器
│   │   │   ├── RenameDialog.tsx
│   │   │   ├── BreadcrumbNav.tsx
│   │   │   ├── SkeletonLoader.tsx
│   │   │   └── Toast/
│   │   │       ├── ToastContainer.tsx
│   │   │       └── ConfirmDialog.tsx
│   │   ├── hooks/
│   │   │   └── useToast.ts  # Toast 和 Confirm Hook
│   │   └── types/           # 全局类型（如需要）
│   ├── dist/                # 构建输出（git 忽略）
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── package.json             # ✅ 工作空间配置
└── pnpm-workspace.yaml      # ✅ 工作空间定义
```

## 提交规范

### 提交消息格式

```
<type>(<scope>): <subject>

<body>

<footer>
```

### 类型 (type)

| 类型 | 说明 | 例子 |
|-----|------|------|
| feat | 新功能 | feat(gallery): 添加文件夹聚合模式 |
| fix | 错误修复 | fix(frontend): 修复无限滚动重复加载 |
| perf | 性能优化 | perf(backend): 优化文件扫描缓存 |
| refactor | 代码重构 | refactor(modal): 提取通用代码 |
| style | 代码风格 | style(frontend): 调整 gap 间距 |
| docs | 文档更新 | docs: 更新 API 文档 |
| test | 测试相关 | test(gallery): 添加单元测试 |
| chore | 维护任务 | chore(deps): 更新依赖 |

### 提交示例

```bash
# ✅ 好
git commit -m "feat(gallery): 支持文件夹聚合模式选择

- 添加 groupByFolder 状态
- 实现 folder/flat 模式切换
- 更新缓存键以支持模式组合"

# ❌ 差
git commit -m "fixed stuff"
git commit -m "WIP"
```

## 代码审查

### 前端审查清单

- [ ] TypeScript 类型完整，无 `any`
- [ ] 使用 `useCallback`/`useMemo` 优化性能
- [ ] 事件处理正确（防止闭包陷阱）
- [ ] 无内存泄漏（Ref 正确、事件监听移除）
- [ ] 错误处理完整（try-catch、错误 UI）
- [ ] 代码注释解释 **为什么**
- [ ] 响应式设计测试（多种屏幕宽度）
- [ ] 访问性检查（alt 文本、按钮焦点）

### 后端审查清单

- [ ] 路径安全（使用 `safeResolveRel`）
- [ ] 错误处理完整（详细错误信息）
- [ ] 异步操作正确（async/await、Promise 链）
- [ ] 缓存逻辑正确（失效机制）
- [ ] API 响应格式一致
- [ ] 日志记录完整（便于调试）
- [ ] 性能优化（分页限制、排序稳定）

## 测试指南

### 本地测试场景

#### 1. 文件浏览

```bash
# 启动应用后访问 http://localhost:5173

# 场景 1: 加载图片和视频
✓ 打开应用，检查是否加载媒体
✓ 检查混合类型显示正确

# 场景 2: 文件类型筛选
✓ 点击 "图片" 标签，仅显示图片
✓ 点击 "视频" 标签，仅显示视频
✓ 点击 "全部" 标签，恢复混合显示

# 场景 3: 无限滚动
✓ 滚动到底部，自动加载更多
✓ 检查没有重复项
✓ 检查总数正确
```

#### 2. 目录导航

```bash
# 场景 1: 进入子目录
✓ 点击文件夹卡片，进入该目录
✓ 路径栏显示当前路径
✓ URL 包含 ?dir=path

# 场景 2: 面包屑导航
✓ 点击面包屑的上层目录，返回
✓ 滚动位置恢复正确

# 场景 3: 返回主目录
✓ 点击 "< 返回" 按钮
✓ 回到根目录
```

#### 3. 收藏功能

```bash
# 场景 1: 添加收藏
✓ 在文件卡片右上角点击心形图标
✓ 图标变为实心
✓ Toast 显示 "已添加到收藏"

# 场景 2: 查看收藏
✓ 点击 "收藏" 标签
✓ 只显示已收藏的项
✓ 可以在收藏中导航文件夹

# 场景 3: 取消收藏
✓ 在收藏标签中取消收藏
✓ 项目从列表中消失
✓ 切换到其他标签再切回收藏，变化持久化
```

#### 4. 选择和删除

```bash
# 场景 1: 进入选择模式
✓ 长按一个卡片
✓ 卡片显示选择框（打勾）
✓ UI 进入选择模式

# 场景 2: 多选
✓ 继续长按其他卡片进行多选
✓ 选择框累积
✓ 底部 Action Bar 显示选中数量

# 场景 3: 删除选中项
✓ 点击 "删除" 按钮
✓ 弹出确认对话框
✓ 确认后，项从列表消失
✓ 检查后端 .trash 目录有移动的文件
```

#### 5. 排序

```bash
# 场景 1: 按名称排序
✓ 打开 FilterBar
✓ 选择 "名称" 排序
✓ 检查按字母顺序排列

# 场景 2: 按大小排序
✓ 选择 "大小" 排序
✓ 检查从小到大排列
✓ 同大小的按名称二级排序

# 场景 3: 按日期排序
✓ 选择 "日期" 排序
✓ 检查按时间顺序排列
```

#### 6. 响应式设计

```bash
# 场景 1: 桌面视图 (1200px+)
✓ 打开浏览器开发者工具
✓ 设置视口为 1400x800
✓ 检查 4 列布局

# 场景 2: 平板视图 (800-1000px)
✓ 设置视口为 900x600
✓ 检查 3 列布局

# 场景 3: 手机视图 (<700px)
✓ 设置视口为 375x667
✓ 检查 2 列布局
✓ 底部 Action Bar 显示正确
```

### 后端 API 测试

```bash
# 1. 测试列表端点
curl 'http://localhost:4000/api/items?offset=0&limit=10&type=all&mode=folder'

# 2. 测试文件夹聚合
curl 'http://localhost:4000/api/items?dir=subfolder&type=image&mode=folder'

# 3. 测试收藏
curl -X POST 'http://localhost:4000/api/favorite' \
  -H 'Content-Type: application/json' \
  -d '{"path":"file.jpg","isFavorite":true}'

curl 'http://localhost:4000/api/favorites?offset=0&limit=50&mode=folder'

# 4. 测试重命名
curl -X POST 'http://localhost:4000/api/rename' \
  -H 'Content-Type: application/json' \
  -d '{"path":"old-name.jpg","newName":"new-name.jpg"}'

# 5. 测试删除
curl -X POST 'http://localhost:4000/api/dislike' \
  -H 'Content-Type: application/json' \
  -d '{"paths":["file-to-delete.jpg"]}'
```

## 调试技巧

### 前端调试

```typescript
// 1. 添加日志
console.log('[component] state:', { dirItems, totalItems, loading })
console.log('[api] Response:', data)

// 2. 检查网络请求
// 打开浏览器 DevTools > Network 选项卡
// 查看请求 URL、参数、响应

// 3. 检查 React 状态
// 安装 React DevTools 浏览器扩展
// 检查组件状态树

// 4. 检查样式
// DevTools > Elements > Styles
// 验证响应式类名和样式
```

### 后端调试

```javascript
// 1. 详细日志
console.log('[/api/items] Request:', { dirQuery, normalized, type, offset, limit })
console.log('[/api/items] Response:', { totalItems, returnedItems, hasMore })

// 2. 检查缓存
console.log('[cache] TTL:', Date.now() - cacheAt, '/', CACHE_TTL)
console.log('[cache] Hit:', cachedFiles !== null)

// 3. 调试 FFmpeg
console.log('[ffmpeg] Path:', FFMPEG_PATH)
console.log('[ffmpeg] Args:', args)

// 4. 检查文件系统
// 手动检查 .trash/ 和 .thumbs/ 目录
ls -la server/.thumbs/
ls -la server/.trash/

// 5. 检查元数据
cat server/.metadata.json
```

### Chrome DevTools 技巧

```
1. 网络限流模拟
   - 打开 DevTools > Network
   - 点击 "No throttling" 下拉菜单
   - 选择 "Slow 3G" 或 "Fast 3G"
   - 测试加载状态 UI

2. 离线模式
   - 打开 DevTools > Network
   - 勾选 "Offline"
   - 测试错误处理

3. 手机模拟
   - 按 Ctrl+Shift+M (Mac: Cmd+Shift+M)
   - 选择设备或输入自定义尺寸
   - 测试响应式布局

4. 性能分析
   - 打开 DevTools > Performance
   - 点击录制开始
   - 执行操作
   - 停止录制查看性能瓶颈
```

## 常见问题排查

### 后端启动失败

```bash
# 问题: 端口 4000 已占用
lsof -i :4000
kill -9 <PID>

# 问题: FFmpeg 未找到
which ffmpeg
# 如果未找到，安装: brew install ffmpeg

# 问题: 媒体目录不存在
mkdir -p /Users/liubeijing/Downloads/v
# 添加测试文件
```

### 前端加载失败

```bash
# 问题: 代理无法连接后端
# 检查 vite.config.ts 中的代理配置
cat client/vite.config.ts | grep proxy

# 问题: 模块找不到
rm -rf node_modules pnpm-lock.yaml
pnpm install -w

# 问题: TypeScript 错误
pnpm -C client build --watch
# 实时检查编译错误
```

### 缓存问题

```bash
# 后端缓存失效
# 后端每 30 秒自动失效
# 或手动修改文件触发刷新

# 浏览器缓存
# 打开 DevTools > Settings
# 勾选 "Disable cache (while DevTools is open)"

# 缩略图缓存
rm -rf server/.thumbs/*
# 下次请求时重新生成
```

## 部署检查表

- [ ] 环境变量已配置 (MEDIA_ROOT 指向正确目录)
- [ ] 前端构建完成: `pnpm -C client build`
- [ ] 后端依赖已安装: `pnpm -C server install`
- [ ] FFmpeg 已安装: `which ffmpeg`
- [ ] 媒体目录存在且可读
- [ ] 回收站目录可写
- [ ] 缩略图缓存目录可写
- [ ] 防火墙允许端口 4000
- [ ] 日志记录配置正确
- [ ] 性能测试通过（1000+ 文件）
