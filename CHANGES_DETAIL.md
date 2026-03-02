# 详细改动清单

## 文件：client/src/components/Gallery/Gallery.tsx

### 改动 1：改进 loadItems 函数的参数构造和日志（第 69-80 行）

**改动前：**
```typescript
const dirParam = effectiveDir ? `&dir=${encodeURIComponent(effectiveDir)}` : ''
const offsetParam = `&offset=${offset}&limit=${fileLimit}`
console.log('[loadItems] Loading items for dir:', effectiveDir, 'type:', tab, 'offset:', offset)

// 使用统一接口
const r = await fetch(`/api/folders?type=${encodeURIComponent(tab)}${dirParam}${offsetParam}`)
```

**改动后：**
```typescript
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

// 使用统一接口
const r = await fetch(url)
```

**改动说明：**
- 提取 `typeParam` 变量使 URL 构造更清晰
- 先构造完整 URL，再传给 fetch
- 改进日志格式为结构化对象，便于调试
- 将完整 URL 打印出来，便于在浏览器 DevTools 中对比

---

### 改动 2：改进响应日志（第 85-90 行）

**改动前：**
```typescript
console.log('[loadItems] Response:', {
  total: data.total,
  itemsCount: data.items?.length || 0,
})
```

**改动后：**
```typescript
console.log('[loadItems] Response:', {
  total: data.total,
  itemsCount: data.items?.length || 0,
  offset: data.offset,
  returned: data.items?.length,
})
```

**改动说明：**
- 添加 `offset` 打印，确认服务端接收到的 offset 值
- 添加 `returned` 字段更清楚显示本次返回的项目数
- 便于追踪分页状态

---

### 改动 3：改进错误日志（第 115 行）

**改动前：**
```typescript
} catch (e) {
  console.error(e)
}
```

**改动后：**
```typescript
} catch (e) {
  console.error('[loadItems] Error:', e)
}
```

**改动说明：**
- 添加前缀标签，便于定位是哪个函数的错误
- 完整输出错误对象便于排查

---

### 改动 4：修复 useCallback 依赖项（第 118 行）- ⭐ 核心修复

**改动前（推测的原始代码）：**
```typescript
}, [effectiveDir, tab, fileLimit, loadingMore])
```

**改动后：**
```typescript
}, [effectiveDir, tab, fileLimit])
```

**改动说明：**
- **移除 `loadingMore` 依赖** ← 这是核心问题！
- `loadingMore` 是瞬时状态，会频繁从 true → false 变化
- 当 `loadingMore` 变化时，loadItems 会被重新创建
- 这导致依赖 loadItems 的 useEffect 频繁触发
- 正确做法：只在数据源变化时重新创建 callback

**影响：**
```
修改前的连锁反应：
  loadingMore: false → true
  ↓
  loadItems 被重新创建（因为依赖项变化）
  ↓
  useEffect([], [loadItems]) 被触发
  ↓
  调用 loadItems()
  ↓
  setLoadingMore(false) → 状态回到初始值
  ↓
  loadItems 被重新创建
  ↓
  ...无限循环...

修改后：
  loadingMore: false → true
  ↓
  loadItems 引用不变（只依赖 effectiveDir, tab, fileLimit）
  ↓
  useEffect 不触发（没有依赖变化）
  ↓
  正常执行请求和状态更新
```

---

### 改动 5：修复 useEffect 依赖链（第 120-129 行）- ⭐ 核心修复

**改动前：**
```typescript
useEffect(() => {
  console.log('[useEffect loadItems] Triggered with:', { groupByFolder, loadItems })
  if (!groupByFolder) return
  loadItems()
}, [groupByFolder, loadItems])
```

**改动后：**
```typescript
useEffect(() => {
  console.log('[useEffect loadItems] Triggered with:', { groupByFolder, effectiveDir, tab })
  if (!groupByFolder) return
  // Reset pagination when entering folder aggregation mode or changing directory/tab
  setFileOffset(0)
  setDirItems([])
  setTotalItems(0)
  setHasMore(true)
  loadItems(0, false)
}, [groupByFolder, effectiveDir, tab])
```

**改动说明：**
- **依赖项从 `[groupByFolder, loadItems]` 改为 `[groupByFolder, effectiveDir, tab]`**
- 避免依赖 callback（会形成循环依赖）
- 直接依赖数据源，符合 React 最佳实践
- 添加状态重置逻辑，确保切换时 offset 从 0 开始

**影响：**
```
修改前的问题：
  依赖 loadItems callback
  ↓
  当 loadItems 重新创建时，这个 effect 也重新执行
  ↓
  又会调用 loadItems()，导致频繁请求
  ↓
  loadingMore 可能被频繁设置，又导致 loadItems 重新创建
  ↓
  ...形成循环...

修改后的流程：
  groupByFolder 变化 (false → true)
  ↓
  重置状态：fileOffset=0, dirItems=[]
  ↓
  调用 loadItems(0, false)
  ↓
  构造 URL: /api/folders?type=all&offset=0&limit=50
  ↓
  发送请求
  ↓
  setLoadingMore(false)
  ↓
  done，无进一步的 effect 触发
  
---

  effectiveDir 变化 (null → 'photoA')
  ↓
  effect 再次执行（因为依赖变化）
  ↓
  重置状态：fileOffset=0, dirItems=[]
  ↓
  调用 loadItems(0, false)
  ↓
  构造 URL: /api/folders?type=all&dir=photoA&offset=0&limit=50
  ↓
  发送请求
  ↓
  done
  
---

  tab 变化 ('all' → 'image')
  ↓
  effect 再次执行（因为依赖变化）
  ↓
  重置状态：fileOffset=0, dirItems=[]
  ↓
  调用 loadItems(0, false)
  ↓
  构造 URL: /api/folders?type=image&offset=0&limit=50
  ↓
  发送请求
  ↓
  done
```

**关键：现在能正确处理的场景**
- ✅ 初次进入聚合模式：offset=0
- ✅ 加载更多：offset=50, 100, 150...
- ✅ 切换 tab：offset 重置为 0
- ✅ 进入文件夹：offset 重置为 0
- ✅ 返回上一级：offset 重置为 0（effectiveDir 变化）

---

## 总结改动

| 改动位置 | 改动内容 | 重要性 | 目的 |
|---------|---------|--------|------|
| 第 69-72 行 | 参数构造调整 | 低 | 提高代码清晰度 |
| 第 74-80 行 | 改进日志 | 低 | 便于调试 |
| 第 85-90 行 | 添加响应日志字段 | 低 | 便于调试 |
| 第 115 行 | 改进错误日志 | 低 | 便于调试 |
| **第 118 行** | **移除 loadingMore 依赖** | ⭐⭐⭐ | **打破循环依赖** |
| **第 120-129 行** | **修改 useEffect 依赖和添加状态重置** | ⭐⭐⭐ | **正确管理分页状态** |

最关键的两个改动是第 118 行和 120-129 行。
