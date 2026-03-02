# 无限滚动问题修复说明

## 问题描述

在滑动时，sentinel IntersectionObserver 会一直触发加载，导致：
- `loadingMore` 一直处于可视区域
- 持续发送加载请求
- 创建无限循环

## 根本原因

**原始代码的问题：**

```typescript
// ❌ 问题代码
if (e.isIntersecting) {
  const idx = Number((e.target as HTMLElement).dataset.col)
  setVisiblePerCol((prev) => {
    const next = [...prev]
    next[idx] = Math.min(next[idx] + COL_BATCH, columns[idx].length)
    return next
  })
}
```

**为什么会无限循环：**

```
场景：用户滚动到列的底部
  ↓
1️⃣ Sentinel 进入可视区域
  ↓
2️⃣ setVisiblePerCol() 被调用，增加 visiblePerCol[idx]
  ↓
3️⃣ columns 重新排列，更多卡片被渲染
  ↓
4️⃣ Sentinel 的位置改变（相对于新增的卡片）
  ↓
5️⃣ ⚠️ Sentinel 仍然在可视区域！（因为 rootMargin: '300px'）
  ↓
6️⃣ IntersectionObserver 立即再次触发
  ↓
7️⃣ ⚠️ 重复步骤 2-6，无限循环！

关键点：
- Sentinel 本应在加载完成后**离开可视区域**
- 但由于 rootMargin，它仍然"被看见"
- 导致每一帧都触发回调
```

## 解决方案

**修复代码：**

```typescript
// ✅ 修复后的代码
const sentinelStateRef = useRef<Map<number, boolean>>(new Map())

useEffect(() => {
  observerRef.current = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const idx = Number((e.target as HTMLElement).dataset.col)
      const wasVisible = sentinelStateRef.current.get(idx) ?? false  // ← 记录之前的状态
      
      if (e.isIntersecting) {
        // ⭐ 关键：只在 sentinel "刚进入" 时触发，不是"一直在可视区域"时
        if (!wasVisible) {
          sentinelStateRef.current.set(idx, true)
          console.log(`[IntersectionObserver] Sentinel ${idx} entered viewport`)
          setVisiblePerCol((prev) => {
            const next = [...prev]
            const currentVisible = next[idx]
            const colLength = columns[idx]?.length || 0
            if (currentVisible < colLength) {
              next[idx] = Math.min(currentVisible + COL_BATCH, colLength)
            }
            return next
          })
        }
      } else {
        // Sentinel 离开可视区域时，重置标志
        sentinelStateRef.current.set(idx, false)
        console.log(`[IntersectionObserver] Sentinel ${idx} left viewport`)
      }
    }
  }, { root: null, rootMargin: '300px' })
  
  return () => observerRef.current?.disconnect()
}, [cols, columns])
```

## 工作原理

### 修复前的流程

```
isIntersecting: true  →  加载  →  isIntersecting: true  →  加载  →  ...
(无限循环)
```

### 修复后的流程

```
Step 1: Sentinel 离开可视区域
  sentinelStateRef[0] = false
  
Step 2: 用户滚动，Sentinel 进入可视区域
  isIntersecting: true ✓
  wasVisible = false ✓
  ↓
  执行加载，更新 visiblePerCol
  sentinelStateRef[0] = true
  
Step 3: Sentinel 仍在可视区域（但 wasVisible = true）
  isIntersecting: true ⚠️
  wasVisible = true ✓ 条件不满足，不执行加载！
  
Step 4: 继续滚动，Sentinel 离开可视区域
  isIntersecting: false ✓
  sentinelStateRef[0] = false ✓
  
Step 5: 下次滚动到底部时，回到 Step 2
  ✅ 可以再次触发加载！
```

## 关键改进

| 方面 | 修改前 | 修改后 | 效果 |
|------|--------|--------|------|
| 触发条件 | 只要 `isIntersecting: true` | `isIntersecting: true && !wasVisible` | ✅ 只触发一次 |
| 状态跟踪 | 无 | `sentinelStateRef` | ✅ 知道 sentinel 的历史状态 |
| 可视性判断 | 无区分 | 区分"进入"和"一直在" | ✅ 防止重复触发 |
| 加载次数 | 无限 | 按需，只在需要时 | ✅ 性能优化 |

## 验证方法

### 1. 查看 Console 日志

打开浏览器 DevTools Console，查看以下日志：

```
✅ 正常情况：
[IntersectionObserver] Sentinel 0 entered viewport, loading more items
[IntersectionObserver] Sentinel 0 left viewport, flag reset
[IntersectionObserver] Sentinel 1 entered viewport, loading more items
[IntersectionObserver] Sentinel 1 left viewport, flag reset

❌ 错误情况（修复前）：
[IntersectionObserver] Sentinel 0 entered viewport, loading more items
[IntersectionObserver] Sentinel 0 entered viewport, loading more items
[IntersectionObserver] Sentinel 0 entered viewport, loading more items
... (无限重复)
```

### 2. 监控网络请求

在聚合模式下：
- 滚动到列的底部
- 应该只发送**一个**加载请求
- 不应该出现连续多个请求

```
正常请求序列：
  /api/folders?type=all&offset=0&limit=50  ← 第一页
  /api/folders?type=all&offset=50&limit=50  ← 第二页（滚到底时）
  /api/folders?type=all&offset=100&limit=50  ← 第三页（再滚到底时）

错误请求序列（修复前）：
  /api/folders?type=all&offset=0&limit=50
  /api/folders?type=all&offset=50&limit=50
  /api/folders?type=all&offset=50&limit=50  ← 重复！
  /api/folders?type=all&offset=50&limit=50  ← 重复！
  ...
```

### 3. 观察 UI 行为

**修复后的表现：**
- 滚到底部时，加载一次
- 加载完成后，新卡片出现
- Sentinel 离开可视区域（或被推下去）
- 继续滚动，重复上面的过程

**修复前的表现：**
- 滚到底部时，不停加载
- UI 可能卡顿
- 后台不停发送请求

## 代码改动总结

**修改位置：** `client/src/components/Gallery/Gallery.tsx` 第 255-296 行

**改动内容：**

1. **添加状态跟踪**（第 257 行）
   ```typescript
   const sentinelStateRef = useRef<Map<number, boolean>>(new Map())
   ```

2. **改进触发条件**（第 266, 271 行）
   ```typescript
   const wasVisible = sentinelStateRef.current.get(idx) ?? false
   if (!wasVisible) {  // ← 只在刚进入时触发
   ```

3. **添加状态复位**（第 287 行）
   ```typescript
   sentinelStateRef.current.set(idx, false)  // ← Sentinel 离开时复位
   ```

4. **改进依赖项**（第 296 行）
   ```typescript
   }, [cols, columns])  // ← 改从 [cols, displayItems.length]
   ```

## 深层原理

### 为什么 `rootMargin: '300px'` 会导致问题？

```
Viewport 视图区域:
┌─────────────────┐
│  可见区域        │
│                 │
└─────────────────┘
       ↓ 300px margin
┌─────────────────┐
│  IntersectionObserver 的观察范围  │
│                 │
└─────────────────┘

Sentinel 位置在 margin 内时，isIntersecting = true
即使 Sentinel 不在用户的可见区域，IntersectionObserver 也认为它"在视图中"

这导致：
- 加载新卡片 → Sentinel 下移
- 但 Sentinel 仍在 rootMargin 范围内
- isIntersecting 保持 true
- 每一帧都触发回调
- 导致无限循环
```

### 为什么这个修复能解决问题？

通过跟踪 sentinel 从"不可见"→"可见"的**状态变化**，而不是只看当前状态：

```
State Machine 状态机：

            Sentinel 离开
                 ↓
          ┌─────────────┐
          │  不可见      │
          │ (flag=false) │
          └─────────────┘
                 ↑
                 │
                 │ 再次进入 (触发加载！)
                 │
          ┌─────────────┐
          │  可见        │
          │ (flag=true)  │
          └─────────────┘
                 ↑
                 │
                 │ 首次进入 (触发加载)
                 │

有了这个状态机，我们可以：
- 区分"首次进入"和"一直在可见"
- 只在状态变化时执行逻辑
- 避免重复执行
```

## 相关最佳实践

1. **IntersectionObserver 最佳实践：** 总是跟踪前后状态
2. **虚拟滚动最佳实践：** 使用状态标志防止重复触发
3. **React Hooks 最佳实践：** 使用 `useRef` 存储不触发重新渲染的状态

## 后续优化建议

如果想进一步优化，可以考虑：

1. **防抖（Debounce）：** 在频繁触发时添加防抖
2. **节流（Throttle）：** 限制回调执行频率
3. **预加载：** 在用户还未到底部时就开始加载下一页

```typescript
// 示例：添加防抖
const loadTimeoutRef = useRef<NodeJS.Timeout | null>(null)

const debouncedLoad = useCallback(() => {
  clearTimeout(loadTimeoutRef.current!)
  loadTimeoutRef.current = setTimeout(() => {
    // 执行加载
  }, 300)
}, [])
```

---

**修复完成！** 无限滚动现在应该正常工作了。🎉
