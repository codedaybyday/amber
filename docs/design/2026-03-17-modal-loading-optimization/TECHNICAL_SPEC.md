# 弹窗媒体滑动时的 Loading 指示优化 - 技术方案

> **For Claude:** REQUIRED SUB-SKILL: Use wmb-subagent-driven-development to implement this plan task-by-task.

**基于需求**: `/Volumes/liubeijing/Desktop/code/tv-server/DRAFT_SPEC.md`

**Goal:** 优化 Modal 组件中滑动切换媒体时的 loading 指示器，改善用户体验。

**Architecture:** 在用户滑动切换媒体项时，在媒体容器内部（而非全屏）显示仅包含加载动画的 loading 指示。通过修改现有 `showLoadingDuringSwipe` 状态的样式和定位，实现视觉上的改进。

**Tech Stack:** 
- React 18 (hooks, state management)
- CSS (animation, positioning)
- TypeScript (type safety)

---

## 功能点索引

1. **媒体区域 Loading 指示显示** - 修改 Modal 中 loading 的定位和样式，使其仅在媒体容器内显示加载动画 → [详见实施步骤](feature/media-area-loading-indicator.md)

## 技术架构

### 需求架构
```
Modal 组件
├── 滑动手势检测
├── Loading 状态管理 (showLoadingDuringSwipe)
└── Loading UI 渲染
    ├── 当前实现: fixed 全屏定位
    └── 目标实现: absolute 媒体容器内定位
```

### 需求数据流时序
```mermaid
sequenceDiagram
    participant U as 用户
    participant M as Modal 组件
    participant S as showLoadingDuringSwipe 状态
    participant R as 媒体容器

    U->>M: 上下滑动媒体
    M->>S: doNavigate 触发 (setShowLoadingDuringSwipe=true)
    S->>R: 在媒体容器内显示 loading 动画
    M->>M: 过渡动画执行 (320ms)
    M->>S: 过渡完成 (setShowLoadingDuringSwipe=false)
    S->>R: 隐藏 loading 动画
```

### 技术栈
- **前端框架**: React 18
- **状态管理**: React useState hooks
- **样式**: CSS (inline + global)
- **动画**: CSS keyframe animation

### 涉及文件
```
client/
└── src/
    ├── components/
    │   └── Modal.tsx (核心修改位置)
    └── styles.css (CSS 动画补充)
```

## 功能点方案

> **注意**: 每个功能点的详细实施步骤都在独立的子文档中

### 媒体区域 Loading 指示显示

**技术方案**: 修改现有的 `showLoadingDuringSwipe` loading UI，将其从 `position: fixed`（全屏覆盖）改为 `position: absolute`（媒体容器内覆盖），并移除文字提示，仅显示旋转加载动画。

**主要组件**: 
- `Modal.tsx` - 核心组件，包含 loading 状态管理和 UI 渲染
- `slide-container` - 媒体容器元素

**关键文件**: 
- `client/src/components/Modal.tsx` - 修改 loading 样式和定位
- `client/src/styles.css` - 补充/调整 CSS 动画样式

**核心修改点**:
1. 将 loading 容器的 `position` 从 `fixed` 改为 `absolute`，使其相对于最近的 `relative` 父容器定位
2. 移除 "加载中…" 文字，仅保留旋转的加载动画
3. 调整 `top` 和 `left` 定位，使其居中于媒体容器而不是整个视口
4. 确保 `z-index` 合理，不阻挡弹窗控制元素

**时序图**:
```mermaid
sequenceDiagram
    participant U as 用户
    participant M as Modal 组件
    participant SC as slide-container
    participant L as Loading UI

    U->>M: 滑动媒体
    M->>M: doNavigate() 触发
    M->>M: setShowLoadingDuringSwipe(true)
    M->>SC: 渲染 Loading UI (absolute 定位)
    SC->>L: 在容器内显示加载动画
    M->>M: 过渡动画 (320ms)
    M->>M: setShowLoadingDuringSwipe(false)
    SC->>L: 隐藏 Loading UI
```

**详细实施**: [详见 media-area-loading-indicator.md](feature/media-area-loading-indicator.md)

## 实施顺序

1. **媒体区域 Loading 指示显示** - 唯一的功能点，无依赖关系