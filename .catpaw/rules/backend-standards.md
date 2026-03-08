---
ruleType: Auto Attached
globs: server/**/*.js,server/**/*.mjs
description: Node.js + Express 后端代码规范和最佳实践
---

# 后端代码规范 (Node.js + Express)

## 角色定义

你是一名资深 Node.js 后端工程师，精通 Express、文件系统操作和异步编程。你遵循：
- 错误优先（fail fast）的设计原则
- 路径安全和权限验证
- 异步操作的正确处理（Promise/async-await）
- API 设计一致性
- 性能优化和缓存策略

## 项目信息

- **Runtime**: Node.js >= 16 (支持 ESM)
- **Module Type**: ES Module (type: "module" in package.json)
- **框架**: Express 4.x
- **主入口**: server/index.js
- **端口**: 4000 (默认)
- **媒体根目录**: `/Users/liubeijing/Downloads/v` (可通过 MEDIA_ROOT 环境变量配置)

## 文件和目录结构

```
server/
├── index.js              # 主应用文件
├── package.json          # 依赖和脚本配置
├── .thumbs/              # 缩略图缓存目录（自动创建）
├── .trash/               # 回收站目录（自动创建）
└── .metadata.json        # 收藏信息存储（自动创建）
```

## 命名规范

### 函数和变量

- **函数名**: camelCase (e.g., `scanDir`, `safeResolveRel`, `generateImageThumb`)
- **常量**: UPPER_SNAKE_CASE (e.g., `CACHE_TTL`, `MEDIA_ROOT`, `PORT`)
- **错误处理**: error 或 err (e.g., `catch (err) { }`)
- **路径相关**: 明确标识 (e.g., `absPath`, `relPath`, `destPath`)

### API 端点

- **格式**: `/api/resource`（小写）
- **动作**: 使用 HTTP 方法（GET/POST/PUT/DELETE）
- **参数**: 查询参数用 camelCase

```javascript
// 例子
GET  /api/items?offset=0&limit=50&type=image&sortBy=name
POST /api/favorite { path, isFavorite }
POST /api/rename { path, newName }
GET  /api/thumb?path=relative/path.jpg
```

## API 设计

### 响应格式

所有 API 响应遵循统一格式：

```javascript
// ✅ 成功响应
res.json({
  ok: true,                    // 可选，布尔状态
  data: { /* ... */ },         // 主数据
  total: 100,                  // 列表类有 total
  offset: 0,                   // 分页信息
  limit: 50,
  hasMore: true,
  // 或单个返回字段
  items: [],
  message: '操作成功'
})

// ✅ 错误响应
res.status(400).json({
  error: '错误描述',
  details: 'Java stack trace 等详细信息',
  code: 'INVALID_INPUT'  // 可选错误码
})
```

### 核心端点设计

#### 1. `/api/items` - 统一端点（推荐）

```javascript
// 请求
GET /api/items?dir=folder/path&type=all&mode=folder&offset=0&limit=50&sortBy=name&sortOrder=asc

// 参数说明
{
  dir: 'folder/path',        // 可选，当前目录相对路径
  type: 'all|image|video',   // 媒体类型
  mode: 'folder|flat',       // 聚合模式返回文件夹+文件，平铺返回所有文件
  offset: 0,                 // 分页
  limit: 50,
  sortBy: 'name|size|date',  // 排序字段
  sortOrder: 'asc|desc'      // 排序方向
}

// 响应
{
  items: [
    {
      id: 'base64-encoded-path',
      name: 'file.jpg',
      type: 'image|video|folder',
      isDir: false,
      relativePath: 'path/to/file.jpg',
      url: '/media/path/to/file.jpg',
      size: 1024,
      mtime: 1699564800000,
      thumb: '/api/thumb?path=...',
      count: 0  // 如果是文件夹，表示文件数量
    }
  ],
  total: 200,
  offset: 0,
  limit: 50,
  hasMore: true
}
```

#### 2. `/api/thumb` - 缩略图端点

```javascript
// 请求
GET /api/thumb?path=relative/path.jpg

// 逻辑
1. 验证路径安全（safeResolveRel）
2. 检查缓存（基于 SHA1(filepath + mtime)）
3. 生成缩略图
   - 图片: Sharp (640px 宽度，质量 80)
   - 视频: FFmpeg (第1秒，640px 宽度)
4. 设置 24 小时浏览器缓存
5. 返回文件或错误

// 响应
Content-Type: image/jpeg
Cache-Control: public, max-age=86400
```

#### 3. `/api/favorite` - 收藏端点

```javascript
// 请求 (POST)
{
  path: 'relative/path',      // 相对路径
  isFavorite: true|false      // 是否收藏
}

// 响应
{
  ok: true,
  path: 'relative/path',
  isFavorite: true,
  message: 'Added to favorites'
}
```

#### 4. `/api/rename` - 重命名端点

```javascript
// 请求 (POST)
{
  path: 'relative/path',      // 源相对路径
  newName: 'new-name.jpg'     // 新文件名（不含路径）
}

// 响应
{
  ok: true,
  oldPath: 'relative/path',
  newPath: 'relative/new-name.jpg',
  message: 'Renamed to new-name.jpg'
}
```

#### 5. `/api/dislike` - 删除/软删除端点

```javascript
// 请求 (POST)
{
  ids: ['base64-id-1', 'base64-id-2'],   // 或单个 id
  paths: ['path1', 'path2']              // 或相对路径
}

// 响应
{
  ok: true,
  results: {
    moved: [{ abs, dest }],    // 成功移动的项
    failed: [{ id, error }]    // 失败的项
  }
}
```

## 核心模块

### 1. 路径安全

```javascript
/**
 * 安全解析相对路径为绝对路径
 * 防止目录遍历攻击
 */
function safeResolveRel(rel) {
  if (!rel || typeof rel !== 'string') throw new Error('missing path')
  
  const decoded = decodeURIComponent(rel)
  const abs = path.normalize(path.join(MEDIA_ROOT, decoded))
  
  // ✅ 关键检查：路径必须在 MEDIA_ROOT 内
  if (!abs.startsWith(MEDIA_ROOT)) {
    throw new Error('invalid path')
  }
  
  return abs
}

// 使用前总是调用 safeResolveRel
const abs = safeResolveRel(req.query.path)
```

### 2. 文件扫描和缓存

```javascript
// 全局缓存
let cachedFiles = null
let cacheAt = 0
const CACHE_TTL = 30 * 1000  // 30秒

async function getCachedFiles() {
  const now = Date.now()
  
  // 缓存有效期内返回缓存
  if (cachedFiles && now - cacheAt <= CACHE_TTL) {
    return cachedFiles
  }
  
  // 重新扫描
  cachedFiles = await scanDir(MEDIA_ROOT)
  cachedFiles.sort((a, b) => a.name.localeCompare(b.name))
  cacheAt = now
  
  return cachedFiles
}

// ✅ 修改文件系统后失效缓存
cachedFiles = null
cacheAt = 0
```

### 3. 缩略图生成

```javascript
// 缓存键生成
function thumbPathFor(absPath, mtimeMs) {
  // 基于路径 + mtime 生成唯一哈希
  const h = crypto
    .createHash('sha1')
    .update(absPath + '|' + String(mtimeMs))
    .digest('hex')
  return path.join(THUMB_DIR, h + '.jpg')
}

// 图片缩略图
async function generateImageThumb(absPath, outPath) {
  await sharp(absPath)
    .resize({ width: 640 })
    .jpeg({ quality: 80 })
    .toFile(outPath)
}

// 视频缩略图（FFmpeg）
async function generateVideoThumb(absPath, outPath) {
  const ff = await ensureFfmpeg().catch(() => null)
  if (!ff) throw new Error('ffmpeg not available')
  
  return new Promise((resolve, reject) => {
    const args = [
      '-ss', '00:00:01',          // 寻找到第 1 秒
      '-i', absPath,
      '-frames:v', '1',           // 只提取 1 帧
      '-q:v', '2',
      '-vf', 'scale=640:-1',      // 缩放到 640px
      '-y',
      outPath
    ]
    
    execFile(ff, args, { windowsHide: true }, (err) => {
      if (err) return reject(err)
      resolve()
    })
  })
}
```

### 4. 元数据存储

```javascript
// 收藏信息以 JSON 文件存储
const METADATA_FILE = path.join(__dirname, '.metadata.json')

async function loadMetadata() {
  try {
    if (existsSync(METADATA_FILE)) {
      const content = await fs.readFile(METADATA_FILE, 'utf-8')
      return JSON.parse(content)
    }
  } catch (e) {
    console.warn('Failed to load metadata:', e.message)
  }
  return { favorites: new Set() }
}

async function saveMetadata(metadata) {
  try {
    // ✅ Set 转数组才能 JSON 序列化
    const data = {
      favorites: Array.from(metadata.favorites)
    }
    await fs.writeFile(METADATA_FILE, JSON.stringify(data, null, 2))
  } catch (e) {
    console.error('Failed to save metadata:', e.message)
  }
}

// 内存缓存
let cachedMetadata = null

async function getCachedMetadata() {
  if (!cachedMetadata) {
    const data = await loadMetadata()
    cachedMetadata = {
      favorites: new Set(data.favorites || [])
    }
  }
  return cachedMetadata
}
```

### 5. 软删除

```javascript
async function moveToTrash(absPath) {
  const rel = path.relative(MEDIA_ROOT, absPath)
  const dest = path.join(TRASH_DIR, rel)
  
  // 创建目标目录
  await fs.mkdir(path.dirname(dest), { recursive: true })
  
  // 处理重名
  let finalDest = dest
  if (existsSync(finalDest)) {
    const ts = Date.now()
    const ext = path.extname(finalDest)
    finalDest = finalDest.replace(new RegExp(`${ext}$`), `.${ts}${ext}`)
  }
  
  try {
    // 尝试移动
    await fs.rename(absPath, finalDest)
  } catch (err) {
    // ✅ 跨设备复制后删除
    if (err.code === 'EXDEV') {
      const stat = await fs.stat(absPath)
      if (stat.isDirectory()) {
        await fs.cp(absPath, finalDest, { recursive: true })
        await fs.rm(absPath, { recursive: true })
      } else {
        await fs.copyFile(absPath, finalDest)
        await fs.unlink(absPath)
      }
    } else {
      throw err
    }
  }
  
  return finalDest
}
```

## 错误处理

### 标准错误响应

```javascript
// ✅ 好
app.post('/api/rename', async (req, res) => {
  try {
    const { path: relativePath, newName } = req.body
    
    if (!relativePath || !newName) {
      return res.status(400).json({ error: 'missing path or newName' })
    }
    
    // 业务逻辑
    const result = await performRename(relativePath, newName)
    res.json({ ok: true, ...result })
    
  } catch (err) {
    console.error('rename error', err)
    
    if (err.code === 'ENOENT') {
      res.status(404).json({ error: 'file not found', details: String(err) })
    } else if (err.code === 'EEXIST') {
      res.status(400).json({ error: 'target already exists', details: String(err) })
    } else {
      res.status(500).json({ error: 'rename failed', details: String(err) })
    }
  }
})

// ❌ 差 - 没有错误处理
app.post('/api/rename', async (req, res) => {
  const result = await performRename(...)
  res.json(result)
})
```

### 常见错误码

| 状态码 | 场景 | 例子 |
|-------|------|------|
| 400 | 请求参数错误 | 缺少必填参数、目标已存在 |
| 404 | 资源不存在 | 文件未找到 |
| 500 | 服务器错误 | 文件系统异常、缩略图生成失败 |

## 异步操作

### Promise 和 async/await

```javascript
// ✅ 使用 async/await
app.get('/api/items', async (req, res) => {
  try {
    const files = await getCachedFiles()
    res.json({ items: files })
  } catch (err) {
    res.status(500).json({ error: String(err) })
  }
})

// ✅ 链式 Promise
getFiles()
  .then(files => processFiles(files))
  .then(result => res.json(result))
  .catch(err => res.status(500).json({ error: String(err) }))

// ❌ 回调地狱
getFiles(function(err, files) {
  if (err) { res.status(500).json(...) }
  processFiles(files, function(err, result) {
    if (err) { res.status(500).json(...) }
    res.json(result)
  })
})
```

### 初始化异步操作

```javascript
// ✅ 将初始化逻辑放在 IIFE 中
(async () => {
  try {
    await fs.mkdir(THUMB_DIR, { recursive: true })
    await fs.mkdir(TRASH_DIR, { recursive: true })
    console.log('Directories initialized')
  } catch (e) {
    console.error('Initialization failed:', e)
  }
})()

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
```

## 环境配置

### 环境变量

```bash
# 媒体根目录（必须存在）
MEDIA_ROOT=/path/to/media

# 回收站目录（可选，默认 server/.trash）
MEDIA_TRASH=/path/to/trash

# 服务端口（可选，默认 4000）
PORT=4000
```

### 获取环境变量

```javascript
const MEDIA_ROOT = process.env.MEDIA_ROOT || '/Users/liubeijing/Downloads/v'
const TRASH_DIR = process.env.MEDIA_TRASH || path.join(__dirname, '.trash')
const PORT = process.env.PORT || 4000
```

## 日志和调试

### 日志输出

```javascript
// ✅ 结构化日志，包含上下文
console.log('[/api/items] Request:', { dirQuery, normalized, type, offset, limit })
console.log('[/api/items] Response:', { totalItems, returnedItems, hasMore })

console.warn('ffmpeg-static not executable, will try system ffmpeg:', err.message)
console.error('flatten-dir error', err)

// ❌ 模糊日志
console.log('something happened')
console.log(err)
```

### 调试 FFmpeg

```javascript
// 检查 FFmpeg 可用性
async function ensureFfmpeg() {
  if (FFMPEG_PATH) {
    try {
      await fs.access(FFMPEG_PATH, fsConstants.X_OK)
      return FFMPEG_PATH
    } catch (e) {
      try {
        await fs.chmod(FFMPEG_PATH, 0o755)
        return FFMPEG_PATH
      } catch (err) {
        console.warn('ffmpeg-static not executable, trying system ffmpeg:', err.message)
        FFMPEG_PATH = null
      }
    }
  }
  
  // 尝试系统 ffmpeg
  return new Promise((resolve, reject) => {
    execFile('which', ['ffmpeg'], (err, stdout) => {
      if (!err) {
        const p = String(stdout || '').trim()
        if (p) {
          FFMPEG_PATH = p
          return resolve(FFMPEG_PATH)
        }
      }
      reject(new Error('ffmpeg binary not available'))
    })
  })
}
```

## 性能优化

### 分页限制

```javascript
// ✅ 限制最大查询数量
const limit = Math.min(
  Math.max(parseInt(req.query.limit) || 50, 1),
  500  // 最多 500 条
)

// ❌ 无限制
const limit = parseInt(req.query.limit) || 50
```

### 排序稳定性

```javascript
// ✅ 使用二级排序键确保分页一致性
function sortItems(items) {
  itemsCopy.sort((a, b) => {
    let cmp = 0
    
    // 主排序
    if (sortBy === 'size') {
      cmp = (a.size || 0) - (b.size || 0)
    }
    
    // 副排序（当主键相等时）
    if (cmp === 0) {
      cmp = a.name.localeCompare(b.name)
    }
    
    return multiplier * cmp
  })
  return itemsCopy
}
```

## 跨域和安全

### CORS 配置

```javascript
// ✅ 允许所有跨域请求（开发环境）
app.use(cors())

// 生产环境应该限制
// app.use(cors({
//   origin: process.env.FRONTEND_URL,
//   credentials: true
// }))
```

### 静态文件服务

```javascript
// ✅ 限制媒体目录访问
app.use('/media', express.static(MEDIA_ROOT, { index: false }))

// ✅ 提供客户端应用
app.use('/', express.static(CLIENT_ROOT, { index: ['index', 'index.html'] }))
```

## 关键要点

1. **始终验证路径**: 使用 `safeResolveRel` 防止目录遍历
2. **缓存策略**: 30秒 TTL 内存缓存，文件变更后失效
3. **错误处理**: 详细的错误信息和合适的 HTTP 状态码
4. **异步安全**: 正确使用 async/await，避免竞态条件
5. **日志记录**: 结构化日志便于调试和监控
6. **分页限制**: 防止一次查询过多数据
7. **响应一致**: 统一的 JSON 响应格式
