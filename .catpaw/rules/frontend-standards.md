---
ruleType: Auto Attached
globs: client/src/**/*.tsx,client/src/**/*.ts
description: React + TypeScript 前端代码规范和最佳实践
---

# 前端代码规范 (React + TypeScript)

## 角色定义

你是一名资深前端工程师，精通 React 18、TypeScript、Vite 和响应式设计。你遵循：
- 组件高内聚、低耦合原则
- 优先使用函数式组件和 Hooks
- 类型安全第一（strict TypeScript）
- 性能优化（避免不必要的重渲染）
- 可访问性 (A11y) 和用户体验

## 命名规范

### 文件和目录

- **组件文件**: PascalCase (e.g., `Gallery.tsx`, `FileCard.tsx`)
- **Hook 文件**: camelCase 前缀 `use` (e.g., `useToast.ts`, `useConfirm.ts`)
- **工具文件**: camelCase (e.g., `formatDate.ts`, `constants.ts`)
- **类型文件**: camelCase 或 `types.ts` (e.g., `types.ts`, `api.types.ts`)
- **目录结构**: 
  - 功能模块按功能命名: `components/Gallery/`, `hooks/`, `types/`
  - 单一功能目录可包含相关文件: `Gallery/Gallery.tsx`, `Gallery/FileCard.tsx`, `Gallery/types.ts`

### 代码标识符

- **组件名**: PascalCase (e.g., `Gallery`, `FileCard`, `Modal`)
- **函数名**: camelCase (e.g., `loadItems`, `handleCardClick`)
- **常量**: UPPER_SNAKE_CASE (e.g., `COL_BATCH`, `MODAL_CLOSE_DEBOUNCE`)
- **布尔变量**: is/has/should 前缀 (e.g., `isOpen`, `hasFolders`, `shouldReload`)
- **事件处理**: handle 前缀 + 事件类型 (e.g., `handleCardClick`, `handleRenameConfirm`)
- **状态更新**: set 前缀 (e.g., `setSelectedIds`, `setDirItems`)

## 组件设计

### 函数式组件模板

```typescript
import React, { useState, useCallback, useEffect } from 'react'

interface ComponentProps {
  // 必填属性
  requiredProp: string
  // 可选属性（带默认值）
  optionalProp?: number
  // 回调
  onAction?: (data: any) => void
}

export function MyComponent({ requiredProp, optionalProp = 10, onAction }: ComponentProps) {
  // 1. 状态声明
  const [count, setCount] = useState(0)
  
  // 2. Ref 声明
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  
  // 3. 回调函数
  const handleAction = useCallback(() => {
    onAction?.(count)
  }, [count, onAction])
  
  // 4. 副作用
  useEffect(() => {
    // 初始化逻辑
    return () => {
      // 清理逻辑
    }
  }, [dependencies])
  
  // 5. 渲染
  return (
    <div ref={containerRef}>
      {/* JSX */}
    </div>
  )
}
```

### 组件职责划分

| 组件 | 职责 | 示例 |
|-----|-----|------|
| 容器组件 | 数据获取、状态管理、业务逻辑 | `Gallery.tsx` |
| 展示组件 | UI 渲染、用户交互反馈 | `FileCard.tsx`, `FileGallery.tsx` |
| 业务组件 | 特定业务功能 | `Modal.tsx`, `RenameDialog.tsx` |

## TypeScript 最佳实践

### 类型定义

- 始终为 Props 定义接口（不使用 `any`）
- 导出类型供外部使用
- 使用 `interface` 定义 Props，`type` 定义数据结构

```typescript
// ✅ 好
export interface FileCardProps {
  item: MediaItem
  selected: boolean
  onSelect: (id: string) => void
}

export function FileCard({ item, selected, onSelect }: FileCardProps) {
  // ...
}

// ❌ 差
function FileCard(props: any) {
  // ...
}
```

### 状态和事件类型

```typescript
// 状态类型
const [items, setItems] = useState<MediaItem[]>([])
const [loading, setLoading] = useState(false)
const [error, setError] = useState<Error | null>(null)

// 事件类型
const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
  // ...
}, [])

// Ref 类型
const containerRef = useRef<HTMLDivElement | null>(null)
```

### 条件类型和泛型

```typescript
// 泛型组件
interface PaginatedListProps<T> {
  items: T[]
  onItemClick: (item: T) => void
}

export function PaginatedList<T extends { id: string }>({ 
  items, 
  onItemClick 
}: PaginatedListProps<T>) {
  // ...
}
```

## Hooks 设计

### 自定义 Hook 规范

```typescript
// hooks/useToast.ts
export function useToast() {
  const addToast = useToastStore((state) => state.addToast)
  
  return {
    success: (message: string, duration?: number) => 
      addToast('success', message, duration),
    error: (message: string, duration?: number) => 
      addToast('error', message, duration),
    // ...
  }
}

// 使用方式
const toast = useToast()
toast.success('成功')
```

### Hook 依赖数组管理

- 明确声明依赖项，不省略
- 依赖项应最小化（避免过度重新执行）
- 使用 ESLint `react-hooks/exhaustive-deps` 检查

```typescript
// ✅ 好 - 只依赖必要变量
const handleDelete = useCallback(() => {
  // 删除逻辑
}, [itemId, onSuccess])

// ❌ 差 - 过多依赖或缺少依赖
const handleDelete = useCallback(() => {
  // ...
}, [])
```

## 状态管理

### Zustand 整合

- 使用 Zustand 管理全局状态（Toast、Confirm、用户偏好）
- 本地状态保留在组件（useState）
- Store 中分离关注点

```typescript
// 单一 store 但分离逻辑
export const useAppStore = create<AppStore>((set) => ({
  // Toast 逻辑
  toasts: [],
  addToast: () => { /* ... */ },
  
  // Confirm 逻辑
  confirmDialog: null,
  showConfirm: () => { /* ... */ },
}))
```

### 本地状态 vs 全局状态

| 场景 | 使用 |
|-----|-----|
| 单个组件内部状态 | `useState` |
| 多个组件需要共享 | `useContext` + Zustand |
| 全局通知/确认 | `Zustand` |
| 页面路由参数 | URL 查询参数 |
| 缓存数据 | 组件 `useRef` 或专用 store |

## 性能优化

### 避免重渲染

```typescript
// ✅ 使用 useCallback 稳定回调引用
const handleCardClick = useCallback((index: number) => {
  // ...
}, [dependencies])

// ✅ 使用 useMemo 缓存计算结果
const displayItems = useMemo(() => 
  items.filter(item => !item.isDir),
  [items]
)

// ❌ 每次渲染创建新对象/函数
const handleClick = () => { /* ... */ }  // 不行
const filtered = items.filter(...)      // 不行
```

### 列表渲染

- 始终使用唯一的 `key`（不使用 index）
- 考虑虚拟滚动（大列表）

```typescript
// ✅ 好
{items.map(item => (
  <FileCard key={item.id} item={item} />
))}

// ❌ 差
{items.map((item, index) => (
  <FileCard key={index} item={item} />
))}
```

### 异步操作

```typescript
// ✅ 处理加载/错误状态
const [data, setData] = useState<Data | null>(null)
const [loading, setLoading] = useState(false)
const [error, setError] = useState<string | null>(null)

useEffect(() => {
  let mounted = true
  
  const loadData = async () => {
    setLoading(true)
    try {
      const result = await fetchData()
      if (mounted) setData(result)
    } catch (err) {
      if (mounted) setError(err.message)
    } finally {
      if (mounted) setLoading(false)
    }
  }
  
  loadData()
  return () => { mounted = false }
}, [])
```

## 样式管理

### CSS 模块化

- 使用全局 `styles.css` 管理基础样式
- 避免内联样式（除非必要）
- 使用 CSS 变量管理主题色

```css
/* styles.css */
:root {
  --gap: 12px;
  --primary-color: #111;
  --border-color: #eee;
}

/* 使用 */
<div style={{ gap: 'var(--gap)' }} />
```

### 响应式设计

- 移动优先（mobile-first）
- 使用标准 breakpoint:
  - 小屏: < 700px
  - 中屏: 700px - 1000px
  - 大屏: > 1000px

```typescript
// 检测屏幕宽度
useEffect(() => {
  function onResize() {
    const w = window.innerWidth
    let cols = 4
    if (w < 700) cols = 2
    else if (w < 1000) cols = 3
    setCols(cols)
  }
  
  onResize()
  window.addEventListener('resize', onResize)
  return () => window.removeEventListener('resize', onResize)
}, [])
```

## API 通信

### 数据获取模式

```typescript
// ✅ 标准模式
const loadItems = useCallback(async (offset = 0) => {
  try {
    const params = new URLSearchParams()
    params.set('offset', String(offset))
    params.set('limit', '50')
    
    const res = await fetch(`/api/items?${params.toString()}`)
    const data = await res.json()
    
    if (!res.ok) throw new Error(data.error)
    
    setItems(data.items)
  } catch (e) {
    console.error('加载失败', e)
    toast.error('加载失败')
  }
}, [])

// ❌ 缺少错误处理
const loadItems = async () => {
  const res = await fetch('/api/items')
  setItems(res.json())
}
```

## 注释和文档

### JSDoc 注释

```typescript
/**
 * 加载项目列表
 * @param {number} offset - 分页偏移量
 * @returns {Promise<void>}
 * 
 * @example
 * await loadItems(0)
 */
const loadItems = useCallback(async (offset = 0) => {
  // ...
}, [])
```

### 代码注释

- 解释 **为什么**，不是 **什么**
- 复杂逻辑添加注释
- TODO/FIXME 标记已知问题

```typescript
// ✅ 好 - 解释意图
// 防止快速连续点击触发多次请求
if (now - lastClickTime < DEBOUNCE_MS) return

// ❌ 差 - 重复代码本身
setCount(count + 1)  // 增加计数
```

## 测试

### 测试覆盖

- 关键业务逻辑必须有测试
- UI 交互测试（点击、输入、提交）
- 异步操作和错误处理

```typescript
// 测试示例（使用 Vitest）
describe('FileCard', () => {
  it('should call onSelect when clicked', () => {
    const handleSelect = vi.fn()
    render(<FileCard item={mockItem} onSelect={handleSelect} />)
    
    fireEvent.click(screen.getByRole('button'))
    expect(handleSelect).toHaveBeenCalled()
  })
})
```

## 可访问性 (A11y)

- 语义化 HTML（使用 `<button>` 代替 `<div>`）
- 提供 `aria-label` 和 `aria-describedby`
- 支持键盘导航
- 颜色对比度符合 WCAG AA

```typescript
// ✅ 好
<button 
  aria-label="删除项目"
  onClick={handleDelete}
>
  ✕
</button>

// ❌ 差
<div onClick={handleDelete}>✕</div>
```

## 常见模式

### 模态框模式

```typescript
const [isOpen, setIsOpen] = useState(false)

return (
  <>
    <button onClick={() => setIsOpen(true)}>打开</button>
    {isOpen && (
      <Modal onClose={() => setIsOpen(false)}>
        {/* 内容 */}
      </Modal>
    )}
  </>
)
```

### 表单模式

```typescript
const [formData, setFormData] = useState({ name: '', email: '' })

const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
  const { name, value } = e.target
  setFormData(prev => ({ ...prev, [name]: value }))
}, [])

const handleSubmit = useCallback(async (e: React.FormEvent) => {
  e.preventDefault()
  // 提交逻辑
}, [formData])
```

### 无限滚动模式

```typescript
const sentinelRef = useRef<HTMLDivElement | null>(null)

useEffect(() => {
  if (!sentinelRef.current) return
  
  const observer = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && hasMore && !loading) {
      loadMore()
    }
  })
  
  observer.observe(sentinelRef.current)
  return () => observer.disconnect()
}, [hasMore, loading])
```
