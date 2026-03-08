---
ruleType: Always
description: TV Server 项目架构和技术栈规范
---

# TV Server 项目架构规范

## 项目概述

这是一个全栈媒体浏览器项目，用于浏览和管理本地图片和视频文件。

### 核心技术栈

**后端 (Backend)**
- Runtime: Node.js (ESM module)
- Framework: Express 4.18.2
- Image Processing: Sharp 0.32.0
- Video Processing: FFmpeg (ffmpeg-static 4.4.0)
- Database: In-Memory JSON (可扩展)
- API: RESTful

**前端 (Frontend)**
- Framework: React 18.2.0
- Build Tool: Vite 5.2.0
- Language: TypeScript 5.7.3
- Routing: React Router DOM 7.13.1
- State Management: Zustand 5.0.11
- Styling: CSS (no CSS-in-JS)

### 项目结构

```
tv-server/
├── server/                    # 后端服务
│   ├── index.js              # 主应用入口（ESM）
│   ├── package.json
│   └── .thumbs/              # 缩略图缓存目录
│
├── client/                    # 前端应用
│   ├── src/
│   │   ├── App.tsx           # 根组件，整合路由和UI
│   │   ├── main.tsx          # 应用入口
│   │   ├── styles.css        # 全局样式
│   │   ├── components/       # 可复用组件
│   │   │   ├── Gallery/      # 图库核心组件
│   │   │   ├── Modal.tsx     # 媒体查看器模态框
│   │   │   ├── Toast/        # 通知系统
│   │   │   └── ...
│   │   ├── hooks/            # 自定义 React Hook
│   │   └── types/            # TypeScript 类型定义
│   ├── vite.config.ts        # 开发代理配置
│   └── tsconfig.json
│
├── package.json              # 工作空间配置 (pnpm)
└── pnpm-workspace.yaml       # 工作空间定义

```

## 核心特性

1. **响应式设计**: 支持桌面、平板、手机多端适配
2. **无限滚动**: 分页加载媒体文件（offset/limit 模式）
3. **聚合视图**: 支持文件夹聚合和平铺两种模式
4. **收藏系统**: 本地收藏支持（基于 .metadata.json）
5. **媒体处理**:
   - 图片: Sharp 生成缩略图（640px 宽度，质量 80）
   - 视频: FFmpeg 提取第1秒关键帧作为缩略图
6. **文件操作**: 重命名、删除（软删除到回收站）、目录打平

## API 设计理念

### 统一的 API 端点

| 端点 | 模式 | 用途 |
|-----|-----|------|
| `/api/items` | 推荐 | 统一端点，支持聚合/平铺模式 |
| `/api/folders` | 备选 | 文件夹聚合专用 |
| `/api/files` | 传统 | 文件平铺专用 |
| `/api/favorites` | 收藏 | 收藏夹端点 |
| `/api/thumb` | 缩略图 | 缓存缓略图生成 |

### 核心查询参数

```javascript
{
  type: 'all' | 'image' | 'video',     // 媒体类型过滤
  mode: 'folder' | 'flat',              // 聚合/平铺模式
  offset: number,                       // 分页偏移
  limit: number,                        // 每页数量 (1-500)
  sortBy: 'name' | 'size' | 'date',     // 排序字段
  sortOrder: 'asc' | 'desc',            // 排序方向
  dir: string,                          // 当前目录（相对路径）
  recursive: boolean                    // 是否递归（files 端点）
}
```

## 数据流向

### 后端数据流

1. **文件扫描** (scanDir):
   - 递归遍历 MEDIA_ROOT
   - 跳过非媒体文件和 '扫码' 目录
   - 生成 base64 ID 和规范化路径

2. **缓存策略** (getCachedFiles):
   - 30秒 TTL 内存缓存
   - 按名称排序
   - 缓存失效后自动重新扫描

3. **缩略图生成** (/api/thumb):
   - 基于文件路径 + mtime 生成 SHA1 哈希
   - 结果缓存在 `.thumbs` 目录
   - 24小时浏览器缓存

### 前端数据流

1. **Gallery 组件**:
   - 维护 `dirItems` 状态存储当前目录数据
   - `dataCacheRef` 缓存不同排序/模式组合
   - `scrollPositionRef` 记忆滚动位置

2. **无限滚动**:
   - IntersectionObserver 监听 sentinel 元素
   - 自动触发 `loadItems` 加载下一页

3. **目录导航**:
   - URL 参数 `?dir=path&type=xxx` 记录状态
   - 支持浏览器前后退

## 最佳实践

### 后端

1. **路径安全**: 始终使用 `safeResolveRel` 防止目录遍历
2. **错误处理**: 详细的错误信息返回给客户端
3. **缓存管理**: 文件变更后清空缓存（rename/dislike/flatten-dir）
4. **性能优化**: 分页限制 500 条，避免大量数据传输

### 前端

1. **组件分离**: Gallery/FileCard/FileGallery 职责明确
2. **状态管理**: 使用 Zustand 管理全局 Toast/Confirm
3. **响应式**: CSS Grid + Flex 实现多列布局
4. **性能**: 
   - 列优先布局减少重排
   - 虚拟滚动视口概念（visiblePerCol）
   - 缓存缩略图 URL

## 开发环境配置

```bash
# 安装依赖
pnpm install -w

# 开发模式
pnpm run dev:server  # Port 4000
pnpm run dev:client  # Port 5173 (代理 /api 和 /media 到 4000)

# 生产构建
pnpm -C client build  # 生成 client/dist
pnpm -C server start  # 提供静态资源
```

### 环境变量

```bash
# 后端 (server/.env)
MEDIA_ROOT=/path/to/media    # 媒体根目录
MEDIA_TRASH=/path/to/trash   # 回收站目录
PORT=4000                     # 服务端口

# 前端 (client/vite.config.ts)
开发代理: /api -> http://localhost:4000
```

## 关键概念

### MediaItem 类型

所有媒体项（文件或文件夹）统一为 `MediaItem` 接口：

```typescript
interface MediaItem {
  id: string;              // base64(绝对路径)
  name: string;            // 文件/文件夹名
  url?: string;            // /media/... 相对路径
  type: 'image' | 'video' | 'folder';
  relativePath?: string;   // 相对于 MEDIA_ROOT
  isDir: boolean;          // 是否为目录
  count?: number;          // 文件夹内文件数量
  thumb?: string;          // 缩略图 URL
  ext?: string;            // 文件扩展名
  size?: number;           // 字节数
  mtime?: number;          // 修改时间戳
  isFavorite?: boolean;    // 是否收藏
}
```

### 模式差异

**Folder 模式** (聚合):
- 返回: 文件夹 + 当前目录的直接文件
- 用途: UI 上展示目录结构和文件

**Flat 模式** (平铺):
- 返回: 所有文件（递归）
- 用途: 搜索、收藏、全局视图

## 扩展点

1. **数据存储**: 将 .metadata.json 替换为数据库
2. **认证**: 添加 JWT 中间件
3. **搜索**: 实现全文搜索引擎
4. **共享**: 添加文件分享和权限管理
5. **转码**: 为视频提供多比特率转码流
