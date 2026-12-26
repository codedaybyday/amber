---
alwaysApply: false
description: React 组件编写规范 — 编辑 amber-web/src/components/ 下文件时生效
paths: amber-web/src/components/**
---

# React 组件规范

## 组件架构

```
App.tsx (BrowserRouter + query params)
├── Login.tsx             ← 登录页（App 按 useAuthStore.authenticated 渲染 Login 或主界面）
├── Gallery/
│   ├── Gallery.tsx        ← 主控：数据加载、无限滚动、选中模式、键盘快捷键
│   ├── FileGallery.tsx    ← CSS columns 瀑布流布局
│   ├── FileCard.tsx       ← 媒体卡片（懒加载缩略图、长按选择、收藏切换）
│   ├── FolderCard.tsx     ← 文件夹卡片（预览缩略图 + 文件数）
│   ├── FilterBar.tsx      ← 排序/筛选控件
│   └── Tabs.tsx           ← 标签栏（全部/图片/视频/收藏）
├── Modal.tsx              ← 全屏媒体查看器（手势滑动、播放追踪、热力图）
├── ImageViewer.tsx        ← 图片缩放/平移
├── BreadcrumbNav.tsx      ← 面包屑导航
├── RenameDialog.tsx       ← 行内重命名
├── SkeletonLoader.tsx     ← 骨架屏
└── Toast/                 ← 通知系统
```

## 数据流

- **路由状态**：`?type=all|image|video|favorite&dir=<path>` 驱动 Gallery 数据加载
- **数据缓存**：Gallery 内 key = `dir::mode::sortBy:sortOrder::tab` 缓存已加载的目录
- **组件通信**：props 层层传递，无 Context / 全局 store
- **Modal 接收**：items + index + 回调（onIndexChange / onClose / onRemoveItem / onToggleFavorite）

## 新建组件

1. 文件放 `amber-web/src/components/`，文件名 kebab-case
2. 组件函数 PascalCase，默认导出
3. Props 类型内联定义（不单独导出，除非被多处引用）
4. 样式用 inline `style` 对象，不引入 CSS modules 或 styled-components
5. 如需共享逻辑，抽取到 `amber-web/src/hooks/`

## Modal 视频播放

- 播放追踪 refs：`playCountSentRef`（防重复发送 start）、`tickSecondRef`（每秒一次 tick）
- `timeupdate` 事件中发送 tick，不在 `setInterval` 中
- 热力图数据通过 `useEffect` + 10s 轮询 `/api/playback/stats` 获取
- 播放位置保存在 `localStorage`，key = `video_position_<itemId>`
- 滑动切换时 `skipPositionRestoreRef` 阻止恢复旧进度

## 手势系统（Modal）

- **上下滑动**：抖音式切换视频，阈值 30% 位移 或 0.5 px/ms 速度
- **长按**：1 秒触发删除确认
- **双击**：300ms 内双击关闭 Modal
- **捏合**：交给 ImageViewer 处理缩放
- `NAV_COOLDOWN = 400ms` 防止连续切换

## 性能注意事项

- 无限滚动用 `IntersectionObserver`，不用 scroll 事件
- 缩略图懒加载（`loading="lazy"`）
- 热力图降采样：超过 400 个桶时合并
- `AbortController` 取消进行中的请求，避免快速导航时旧数据覆盖新数据
