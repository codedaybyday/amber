# 项目逻辑修复总结

## 问题：文件聚合模式下 folders 接口参数始终为 `type=all offset=0 limit=50`

## 根本原因

React hooks 依赖项配置不当导致的状态管理混乱：

1. **useCallback 包含易变状态** → callback 频繁重新创建
2. **useEffect 形成循环依赖** → 频繁触发、多次请求
3. **切换时未重置状态** → offset 为旧值

## 实施的修复

### 修复点 1：Gallery.tsx 第 118 行 - useCallback 依赖项

```typescript
❌ 修改前可能是：
}, [effectiveDir, tab, fileLimit, loadingMore])

✅ 修改后：
}, [effectiveDir, tab, fileLimit])

为什么：
- loadingMore 是瞬时状态，会频繁变化
- 导致 loadItems callback 频繁重新创建
- 这会触发依赖 callback 的 useEffect，形成循环
- 正确做法：只在数据源（effectiveDir, tab, fileLimit）变化时重新创建
```

### 修复点 2：Gallery.tsx 第 120-129 行 - useEffect 依赖链

```typescript
❌ 修改前：
useEffect(() => {
  if (!groupByFolder) return
  loadItems()
}, [groupByFolder, loadItems])

✅ 修改后：
useEffect(() => {
  if (!groupByFolder) return
  // Reset pagination when entering folder aggregation mode or changing directory/tab
  setFileOffset(0)
  setDirItems([])
  setTotalItems(0)
  setHasMore(true)
  loadItems(0, false)
}, [groupByFolder, effectiveDir, tab])

为什么：
- 避免依赖 callback（会形成连锁反应）
- 直接依赖数据源 effectiveDir 和 tab
- 当切换 tab 或进入文件夹时，自动重置 offset=0
- 确保"加载更多"的 offset 从正确的值开始累积
```

### 修复点 3：Gallery.tsx 第 69-80 行 - 参数构造和日志

```typescript
❌ 修改前：
const r = await fetch(`/api/folders?type=${encodeURIComponent(tab)}${dirParam}${offsetParam}`)
console.log('[loadItems] Loading items for dir:', effectiveDir, 'type:', tab, 'offset:', offset)

✅ 修改后：
const dirParam = effectiveDir ? `&dir=${encodeURIComponent(effectiveDir)}` : ''
const offsetParam = `&offset=${offset}&limit=${fileLimit}`
const typeParam = `type=${encodeURIComponent(tab)}`
const url = `/api/folders?${typeParam}${dirParam}${offsetParam}`

console.log('[loadItems] Loading items:', {
  url,
  offset,
  limit: fileLimit,
  dir: effectiveDir,
  type: tab,
})

const r = await fetch(url)

为什么：
- 使 URL 构造更清晰、易于调试
- 日志输出完整 URL，便于排查问题
- 结构化日志便于追踪状态变化
```

## 修复后的行为

### 初始状态 - 点击"按文件夹聚合"
```
触发流程：
  groupByFolder: false → true
  ↓
  useEffect 被触发（依赖 groupByFolder 变化）
  ↓
  重置状态: fileOffset=0, dirItems=[], hasMore=true
  ↓
  调用 loadItems(0, false)
  ↓
  请求: /api/folders?type=all&offset=0&limit=50
  
✓ offset=0 正确
```

### 加载更多
```
触发流程：
  点击"加载更多"按钮
  ↓
  loadMoreItems() 被调用
  ↓
  调用 loadItems(fileOffset, true)  // fileOffset=50
  ↓
  请求: /api/folders?type=all&offset=50&limit=50
  
✓ offset=50 正确（对应第二页）
```

### 切换 Tab
```
触发流程：
  用户切换从"全部"到"图片"
  ↓
  tab prop 变化: 'all' → 'image'
  ↓
  useEffect 被触发（依赖 tab 变化）
  ↓
  重置状态: fileOffset=0, dirItems=[], hasMore=true
  ↓
  调用 loadItems(0, false)
  ↓
  请求: /api/folders?type=image&offset=0&limit=50
  
✓ type=image 正确
✓ offset=0 重置正确（新 tab 从第一页开始）
```

### 进入文件夹
```
触发流程：
  用户点击进入文件夹 "photoA"
  ↓
  effectiveDir 变化: null → 'photoA'
  ↓
  useEffect 被触发（依赖 effectiveDir 变化）
  ↓
  重置状态: fileOffset=0, dirItems=[], hasMore=true
  ↓
  调用 loadItems(0, false)
  ↓
  请求: /api/folders?type=image&dir=photoA&offset=0&limit=50
  
✓ dir=photoA 正确
✓ offset=0 重置正确（新目录从第一页开始）
```

## 验证方法

打开浏览器 DevTools → Network 标签：

1. **第 1 步**：点击"按文件夹聚合"
   - 应看到请求：`?type=all&offset=0&limit=50`

2. **第 2 步**：点击"加载更多"（如果有更多内容）
   - 应看到请求：`?type=all&offset=50&limit=50`
   - 再点一次应该是：`?type=all&offset=100&limit=50`

3. **第 3 步**：切换到"图片" tab
   - 应看到请求：`?type=image&offset=0&limit=50` ← offset 重置
   - 注意 offset 从 0 开始，不是继续从 50 开始

4. **第 4 步**：点击进入某个文件夹
   - 应看到请求：`?type=image&dir=folderName&offset=0&limit=50`

5. **第 5 步**：点击"加载更多"
   - 应看到请求：`?type=image&dir=folderName&offset=50&limit=50`

## 关键改进

| 指标 | 改进前 | 改进后 |
|------|--------|--------|
| 切换 tab 后 offset | 继续为旧值，混乱 | 正确重置为 0 |
| 进入文件夹后 offset | 继续为旧值，混乱 | 正确重置为 0 |
| 加载更多时 offset | 可能不递增 | 正确递增（0→50→100...） |
| 重复请求 | 频繁，因为依赖链问题 | 减少，只在必要时请求 |
| 日志清晰度 | 难以追踪问题 | 完整显示 URL 和参数 |

## 后续建议

1. **并发控制**：使用 AbortController 防止过期请求覆盖新请求
2. **错误处理**：添加重试机制和用户可见的错误提示
3. **性能优化**：添加请求去重和短期缓存

详见 `PROJECT_ANALYSIS.md`
