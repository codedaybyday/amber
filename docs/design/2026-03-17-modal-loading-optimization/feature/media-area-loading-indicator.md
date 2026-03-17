# 媒体区域 Loading 指示显示 - 实施步骤

> 该文档是技术方案文档的一部分，执行该文档前必须对`../TECHNICAL_SPEC.md` 有了解

**目标**: 在 Modal 弹窗中添加媒体滑动时的 loading 指示器。当用户上下滑动切换媒体时，在媒体容器内显示仅包含加载动画（无文字）的 loading 指示，提升用户体验。

**文件清单**:
- 修改: `client/src/components/Modal.tsx` (添加状态、逻辑和 UI)
- 修改: `client/src/styles.css` (添加 spin 动画样式)

---

## 任务 1: 添加 loading 状态管理和触发逻辑

**文件**:
- 修改: `client/src/components/Modal.tsx`

**位置**: Modal 组件的 useState 声明部分（第 46-52 行附近）

**实现**:

1. 在状态声明中添加 `showLoadingDuringSwipe` 状态：

```typescript
const [showLoadingDuringSwipe, setShowLoadingDuringSwipe] = React.useState(false)
```

2. 在 `doNavigate` 函数中添加 loading 触发和隐藏逻辑（第 113-147 行）：

在 `setTransitioning(true)` 后（第 121 行后）添加：
```typescript
setShowLoadingDuringSwipe(true)
```

在 `setTransitioning(false)` 的同一个 setTimeout 中（第 136 行后）添加：
```typescript
setShowLoadingDuringSwipe(false)
```

**验证**:
- ✅ TypeScript 编译无错误
- ✅ 状态在滑动时正确改变

---

## 任务 2: 添加 loading UI 渲染

**文件**:
- 修改: `client/src/components/Modal.tsx`

**位置**: 在 `slide-container` 元素内部（第 687-725 行），在 target item 后面添加

**实现**:

在 `</div>` 关闭 `slide-container` 前（第 725 行前）添加 loading UI：

```jsx
{/* Loading indicator shown during swipe transition */}
{showLoadingDuringSwipe && (
  <div
    style={{
      position: 'absolute',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      zIndex: 99,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }}
  >
    <span
      style={{
        display: 'inline-block',
        width: '40px',
        height: '40px',
        border: '3px solid rgba(255,255,255,0.3)',
        borderTop: '3px solid #fff',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite'
      }}
    />
  </div>
)}
```

**验证**:
- ✅ TypeScript 编译无错误
- ✅ 不影响已有的 CSS 类或样式

---

## 任务 3: 添加 CSS 动画样式

**文件**:
- 修改: `client/src/styles.css`

**位置**: 全局样式文件最后

**实现**:

在 `client/src/styles.css` 最后添加以下动画定义：

```css
@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
```

**验证**:
- ✅ CSS 语法正确
- ✅ 动画在浏览器中正常运行

---

## 人类验证点

🔍 **需要人类搭档验证**:
- **测试 1**: 在弹窗中上下滑动媒体，观察 loading 动画是否出现在媒体容器内
- **测试 2**: 确认 loading 动画只显示加载符号，没有文字提示
- **测试 3**: 确认 loading 动画在滑动动画完成后消失
- **测试 4**: 在不同网络速度下测试（使用浏览器开发者工具的网络限流功能）
- **确认**: loading 指示器位置、大小、动画流畅度是否满足预期

---

## 功能点完成

**最终验证**:
运行以下命令确保无编译错误：
```bash
cd /Volumes/liubeijing/Desktop/code/tv-server
pnpm -C client build
```

检查:
- ✅ 编译通过，无 TypeScript 错误
- ✅ 无本次引入的 ESLint 警告
- ✅ 功能按需求实现

**完成后**: 向 Controller 汇报实施结果，由 Controller 统一安排审查和提交流程。