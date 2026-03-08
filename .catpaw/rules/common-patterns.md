---
ruleType: Model Request
description: 常见开发模式和问题解决方案，包括缓存管理、状态同步、错误处理等
---

# 常见开发模式和问题解决方案

## 缓存管理模式

### 前端缓存（Gallery 组件）

**背景**: Gallery 需要记住不同排序/模式组合的数据，避免重复加载

**实现**:
```typescript
// 缓存键：包含目录、模式、排序组合
const cacheKey = `${effectiveDir || 'root'}:::${groupByFolder ? 'folder' : 'flat'}:::${sortBy}:${sortOrder}:::${tab}`

// 缓存数据
const dataCacheRef = useRef<Map<string, { dirItems, totalItems, hasMore, fileOffset }>>()

// 存储缓存
dataCacheRef.current.set(cacheKey, { dirItems, totalItems, hasMore, fileOffset })

// 读取缓存
const cached = dataCacheRef.current.get(cacheKey)
if (cached) {
  // 恢复状态
  setDirItems(cached.dirItems)
  setHasMore(cached.hasMore)
}
```

**关键点**:
- 缓存键必须包含所有影响数据的参数
- 标签页切换时清除该目录的所有缓存
- 文件操作后（删除/重命名）清除缓存

### 后端缓存（getCachedFiles）

**背景**: 避免每次请求都扫描文件系统

**实现**:
```javascript
let cachedFiles = null
let cacheAt = 0
const CACHE_TTL = 30 * 1000

async function getCachedFiles() {
  const now = Date.now()
  if (cachedFiles && now - cacheAt <= CACHE_TTL) {
    return cachedFiles
  }
  
  cachedFiles = await scanDir(MEDIA_ROOT)
  cachedFiles.sort((a, b) => a.name.localeCompare(b.name))
  cacheAt = now
  
  return cachedFiles
}
```

**文件变更时失效缓存**:
```javascript
// rename、dislike、flatten-dir 后
cachedFiles = null
cacheAt = 0
```

**注意**: 缓存失效后的第一次请求会重新扫描（可能较慢），但后续请求快速返回

## 状态同步模式

### URL 参数同步

**背景**: 记住用户位置和筛选条件

**前端实现**:
```typescript
// 读取 URL 参数
const searchParams = new URLSearchParams(location.search)
const type = (searchParams.get('type') as 'all' | 'image' | 'video' | 'favorite') || 'all'
const dir = searchParams.get('dir') || null

// 更新 URL
const handleSetType = (t: 'all' | 'image' | 'video' | 'favorite') => {
  const params = new URLSearchParams(searchParams)
  if (t === 'all') {
    params.delete('type')
  } else {
    params.set('type', t)
  }
  navigate({ search: params.toString() })
}
```

**优势**:
- 支持书签保存状态
- 浏览器前后退工作正常
- 支持分享 URL

### 滚动位置恢复

**背景**: 用户进入子目录后返回，应恢复原来的滚动位置

**实现**:
```typescript
const scrollPositionRef = useRef<Map<string, number>>(new Map())

// 保存滚动位置（导航前）
const saveScrollPosition = useCallback(() => {
  const currentKey = effectiveDir || 'root'
  const scrollY = window.scrollY || document.documentElement.scrollTop
  scrollPositionRef.current.set(currentKey, scrollY)
}, [effectiveDir])

// 恢复滚动位置（目录变更后）
useEffect(() => {
  const currentKey = effectiveDir || 'root'
  const savedScrollY = scrollPositionRef.current.get(currentKey)
  
  if (savedScrollY !== undefined) {
    requestAnimationFrame(() => {
      window.scrollTo(0, savedScrollY)
    })
  }
}, [effectiveDir])
```

## 无限滚动模式

### IntersectionObserver 实现

**问题**: 防止重复触发加载、处理快速滚动

**解决**:
```typescript
useEffect(() => {
  if (!sentinelRef.current) return
  if (!hasMore) return  // 没有更多数据时不监听
  
  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      // 三个条件同时满足才加载
      if (e.isIntersecting && !loadingMore && hasMore) {
        console.log('Loading more items')
        loadMoreItems()
      }
    }
  })
  
  observer.observe(sentinelRef.current)
  return () => observer.disconnect()
}, [hasMore, loadingMore, fileOffset, loadMoreItems])
```

**关键点**:
- `!loadingMore` 防止重复请求
- `hasMore` 防止无必要的观察
- Sentinel 元素放在列表最后

### 分页函数

```typescript
const loadItems = useCallback(async (offset = 0) => {
  if (loadingMore) return  // 防止并发
  
  setLoadingMore(true)
  try {
    const params = new URLSearchParams()
    params.set('offset', String(offset))
    params.set('limit', String(50))
    
    const res = await fetch(`/api/items?${params}`)
    const data = await res.json()
    
    if (offset === 0) {
      // 重置列表
      setDirItems(data.items)
    } else {
      // 追加数据
      setDirItems(prev => [...prev, ...data.items])
    }
    
    setFileOffset(offset + data.items.length)
    setHasMore(data.hasMore !== false)
    
  } catch (e) {
    console.error('Load error:', e)
    // 不中断，让用户可重试
  }
  setLoadingMore(false)
}, [])
```

## 文件操作模式

### 删除操作

**后端**:
```javascript
app.post('/api/dislike', async (req, res) => {
  try {
    const { ids, paths } = req.body
    const results = { moved: [], failed: [] }
    
    for (const id of ids) {
      try {
        const decoded = String(Buffer.from(String(id), 'base64'))
        await moveToTrash(decoded)
        results.moved.push({ id })
      } catch (e) {
        results.failed.push({ id, error: String(e) })
      }
    }
    
    // ✅ 清空缓存
    cachedFiles = null
    cacheAt = 0
    
    res.json({ ok: true, results })
  } catch (err) {
    res.status(500).json({ error: 'dislike failed', details: String(err) })
  }
})
```

**前端**:
```typescript
const deleteSelected = useCallback(async () => {
  const confirmed = await confirm.show('确定删除吗？', '删除确认', { isDangerous: true })
  if (!confirmed) return
  
  try {
    const res = await fetch('/api/dislike', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: Array.from(selectedIds) })
    })
    
    const data = await res.json()
    
    // 更新 UI
    setDirItems(prev => prev.filter(it => !selectedIds.has(it.id)))
    clearSelection()
    
    // 清除缓存强制刷新
    clearDirCache()
    loadItems(0)
    
    toast.success('已删除 ' + data.results?.moved?.length + ' 个文件')
  } catch (e) {
    console.error(e)
    toast.error('删除失败')
  }
}, [selectedIds, confirm, clearDirCache, toast])
```

### 重命名操作

**后端**:
```javascript
app.post('/api/rename', async (req, res) => {
  try {
    const { path: relativePath, newName } = req.body
    
    // 验证输入
    if (!relativePath || !newName) {
      return res.status(400).json({ error: 'missing path or newName' })
    }
    
    if (newName.includes('/') || newName.includes('\\')) {
      return res.status(400).json({ error: 'invalid newName' })
    }
    
    // 安全解析路径
    const oldAbs = safeResolveRel(String(relativePath))
    const oldDir = path.dirname(oldAbs)
    const newAbs = path.join(oldDir, String(newName))
    
    // 验证新路径
    if (!newAbs.startsWith(MEDIA_ROOT)) {
      return res.status(400).json({ error: 'invalid new path' })
    }
    
    // 检查源和目标
    const stat = await fs.stat(oldAbs)
    if (existsSync(newAbs)) {
      return res.status(400).json({ error: 'target already exists' })
    }
    
    // 执行重命名
    await fs.rename(oldAbs, newAbs)
    
    // 清空缓存
    cachedFiles = null
    cacheAt = 0
    
    const newRelativePath = path.relative(MEDIA_ROOT, newAbs).split(path.sep).join('/')
    
    res.json({
      ok: true,
      oldPath: relativePath,
      newPath: newRelativePath,
      message: `Renamed to ${newName}`
    })
  } catch (err) {
    // 详细的错误处理
    if (err.code === 'ENOENT') {
      res.status(404).json({ error: 'file not found', details: String(err) })
    } else if (err.code === 'EEXIST') {
      res.status(400).json({ error: 'target already exists', details: String(err) })
    } else {
      res.status(500).json({ error: 'rename failed', details: String(err) })
    }
  }
})
```

## 收藏系统模式

### 后端实现

**存储**:
```javascript
// .metadata.json
{
  "favorites": ["path/to/file1.jpg", "path/to/folder", ...]
}
```

**操作**:
```javascript
// 标记收藏
metadata.favorites.add(relativePath)

// 取消收藏
metadata.favorites.delete(relativePath)

// 删除文件夹时，一并删除其内容的收藏
if (stat.isDirectory()) {
  const prefix = relPath + '/'
  for (const favPath of metadata.favorites) {
    if (favPath.startsWith(prefix)) {
      metadata.favorites.delete(favPath)
    }
  }
}
```

### 获取收藏

```javascript
app.get('/api/favorites', async (req, res) => {
  const files = await getCachedFiles()
  const metadata = await getCachedMetadata()
  
  // 构建文件夹 + 文件列表
  const allItems = []
  
  for (const favPath of metadata.favorites) {
    // 查找对应的文件或文件夹
    const file = files.find(f => f.relativePath === favPath)
    if (file) {
      allItems.push({ ...file, isFavorite: true, isDir: false })
    }
    
    // 或查找包含该路径的文件夹
    const filesInFolder = files.filter(f => f.relativePath.startsWith(favPath + '/'))
    if (filesInFolder.length > 0) {
      allItems.push({
        name: path.basename(favPath),
        relativePath: favPath,
        type: 'folder',
        isDir: true,
        count: filesInFolder.length,
        isFavorite: true
      })
    }
  }
  
  // 排序和分页
  res.json({
    items: allItems.slice(offset, offset + limit),
    total: allItems.length,
    hasMore: ...
  })
})
```

## 错误处理模式

### 前端 Toast 通知

```typescript
const toast = useToast()

try {
  const res = await fetch('/api/items')
  const data = await res.json()
  
  if (!res.ok) {
    toast.error(data.error || '操作失败')
    return
  }
  
  setItems(data.items)
  toast.success('加载成功')
} catch (e) {
  console.error(e)
  toast.error('网络错误')
}
```

### 后端错误码

| 错误 | 状态 | 处理 |
|-----|-----|------|
| 参数缺失 | 400 | 检查客户端代码 |
| 参数无效 | 400 | 添加验证逻辑 |
| 文件不存在 | 404 | 可能被其他进程删除 |
| 目标已存在 | 400 | 提示用户已存在 |
| 权限不足 | 403 | 检查文件权限 |
| 其他异常 | 500 | 查看服务器日志 |

## 选择模式

### 多选实现

```typescript
const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
const [selectionMode, setSelectionMode] = useState(false)

// 单击: 非选择模式打开文件，选择模式切换选中状态
const handleCardClick = useCallback((index: number) => {
  const item = displayItems[index]
  if (selectionMode) {
    toggleSelect(item.id)
  } else {
    if (item.isDir) {
      navigateToDir(item.relativePath)
    } else {
      setSelectedIndex(index)  // 打开文件
    }
  }
}, [selectionMode, displayItems])

// 长按: 进入选择模式并选中该项
const handleCardLongPress = useCallback((id: string) => {
  if (!selectionMode) setSelectionMode(true)
  toggleSelect(id)
}, [selectionMode])
```

### 批量操作

```typescript
const handleDeleteSelected = async () => {
  if (selectedIds.size === 0) return
  
  const confirmed = await confirm.show(
    `确定删除 ${selectedIds.size} 个文件吗？`,
    '删除确认',
    { isDangerous: true }
  )
  
  if (!confirmed) return
  
  const res = await fetch('/api/dislike', {
    method: 'POST',
    body: JSON.stringify({ ids: Array.from(selectedIds) })
  })
  
  // 更新 UI
  setDirItems(prev => prev.filter(it => !selectedIds.has(it.id)))
  clearSelection()
}
```

## 响应式适配模式

### 响应式列数

```typescript
const [cols, setCols] = useState(4)

useEffect(() => {
  function onResize() {
    const w = window.innerWidth
    let c = 4
    if (w < 700) c = 2
    else if (w < 1000) c = 3
    setCols(c)
  }
  
  onResize()
  window.addEventListener('resize', onResize)
  return () => window.removeEventListener('resize', onResize)
}, [])
```

### 响应式布局 (CSS Grid)

```css
.gallery.gallery-cols {
  display: flex;
  gap: var(--gap);
}

.gallery-col {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  gap: var(--gap);
  min-width: 0;
}

@media (max-width: 700px) {
  .gallery.gallery-cols {
    gap: 8px;
  }
}
```

## 性能优化模式

### 虚拟滚动（简化版）

```typescript
// 不是真正的虚拟滚动，而是只渲染当前列需要的项
const visiblePerCol = new Array(cols).fill(COL_BATCH)

useEffect(() => {
  const itemsPerCol = Math.ceil(displayItems.length / cols)
  setVisiblePerCol(new Array(cols).fill(itemsPerCol))
}, [cols, displayItems.length])

// 渲染时只显示前 visiblePerCol[ci] 个
{col.slice(0, visiblePerCol[ci]).map(item => <FileCard ... />)}
```

### 缓存计算结果

```typescript
const displayItems = useMemo(() => {
  return dirItems.filter(item => {
    if (showFoldersOnly && !item.isDir) return false
    if (showFilesOnly && item.isDir) return false
    
    if (item.size !== undefined) {
      const sizeInMB = item.size / (1024 * 1024)
      if (sizeInMB < minSize || sizeInMB > maxSize) return false
    }
    
    return true
  })
}, [dirItems, showFoldersOnly, showFilesOnly, minSize, maxSize])
```
