---
ruleType: Always
description: TV Server 项目总规则 - 导航所有其他规则
---

# TV Server 项目规则索引

这是一套完整的 CatPaw 规则集，用于指导 TV Server 项目的开发、审查和维护。

## 📋 规则文件导览

### 1. **项目架构** (`project-architecture.md`)
   - 项目概述和核心技术栈
   - 项目结构和目录布局
   - 核心特性和 API 设计理念
   - 数据流向（前后端）
   - 最佳实践和扩展点

   **使用场景**: 理解项目整体架构、API 设计、技术选型

---

### 2. **前端标准** (`frontend-standards.md`)
   - React + TypeScript 最佳实践
   - 命名规范（文件、函数、变量、事件）
   - 组件设计和函数式编程
   - TypeScript 类型完整性
   - Zustand 状态管理
   - 性能优化（useCallback、useMemo）
   - 响应式设计（3 级 breakpoint）
   - Hooks 设计和依赖管理
   - API 通信模式
   - 可访问性 (A11y)

   **使用场景**: 编写前端代码、设计 React 组件、优化性能

---

### 3. **后端标准** (`backend-standards.md`)
   - Node.js + Express 最佳实践
   - 函数命名和 API 端点设计
   - 统一 API 响应格式
   - 5 个核心端点详解 (`/api/items`, `/api/thumb`, `/api/favorite`, `/api/rename`, `/api/dislike`)
   - 路径安全验证 (`safeResolveRel`)
   - 文件扫描和 30 秒缓存
   - 缩略图生成（Sharp + FFmpeg）
   - 元数据存储（JSON）
   - 软删除和回收站
   - 错误处理和状态码
   - 异步操作和 Promise 处理
   - 日志记录规范

   **使用场景**: 编写后端代码、设计 API、调试文件操作

---

### 4. **常见模式** (`common-patterns.md`)
   - 缓存管理（前后端）
   - 状态同步（URL 参数、滚动位置）
   - 无限滚动实现
   - 文件操作模式（删除、重命名）
   - 收藏系统实现
   - 错误处理模式
   - 多选实现
   - 响应式适配
   - 性能优化技巧

   **使用场景**: 实现新功能、解决常见问题、学习最佳实践

---

### 5. **开发工作流** (`development-workflow.md`)
   - 环境设置和依赖安装
   - 开发模式启动（双服务器）
   - 生产构建流程
   - 代码组织规范
   - Git 提交规范
   - 代码审查清单
   - 测试指南（6 大场景）
   - 调试技巧和工具使用
   - 常见问题排查
   - 部署检查表

   **使用场景**: 启动开发、管理版本控制、测试功能、部署上线

---

## 🎯 快速导航

### 按任务查找

| 任务 | 相关规则 |
|-----|---------|
| 理解项目 | 项目架构 |
| 开发新功能 | 项目架构 + 前/后端标准 + 常见模式 |
| 优化性能 | 前端标准（性能优化、虚拟滚动） + 后端标准（缓存、分页） |
| 修复 Bug | 常见模式 + 调试技巧 |
| 代码审查 | 前/后端标准 + 审查清单 |
| 测试功能 | 开发工作流（测试场景） |
| 部署上线 | 开发工作流（部署检查表） |
| 学习最佳实践 | 常见模式 |

---

### 按编程语言查找

**TypeScript/React 前端**:
- 前端标准 (全面覆盖)
- 常见模式 (特定场景)
- 开发工作流 (测试和调试)

**JavaScript/Node.js 后端**:
- 后端标准 (全面覆盖)
- 常见模式 (缓存、错误处理)
- 开发工作流 (API 测试)

**两端**:
- 项目架构 (理解整体)
- 常见模式 (共享逻辑)
- 开发工作流 (工作流程)

---

## 🔑 核心原则

1. **类型安全**: TypeScript strict mode，前端无 `any`
2. **路径安全**: 所有路径操作必须通过 `safeResolveRel`
3. **错误处理**: 完整的错误处理和用户反馈
4. **性能**: 缓存策略、分页、虚拟滚动
5. **用户体验**: 响应式设计、无限滚动、滚动位置恢复
6. **代码质量**: 清晰的命名、有意义的注释、模块化设计
7. **文档**: 代码自解释，JSDoc 注释关键函数

---

## 📊 项目统计

- **后端**: Node.js + Express，单文件 `index.js` (1064 行)
  - 5 个主要 API 端点
  - 缓存、缩略图、元数据存储
  - 支持 1000+ 文件

- **前端**: React + TypeScript + Vite
  - 8 个主要组件
  - 响应式设计（2/3/4 列）
  - 无限滚动 + 收藏 + 多选

- **特性**: 
  - ✅ 文件浏览和搜索
  - ✅ 文件夹聚合
  - ✅ 收藏系统
  - ✅ 文件操作（删除、重命名）
  - ✅ 多端响应式
  - ✅ 无限滚动

---

## 🔄 工作流概览

### 本地开发

```bash
# 1. 安装依赖
pnpm install -w

# 2. 启动后端 (终端 1)
pnpm run dev:server   # http://localhost:4000

# 3. 启动前端 (终端 2)
pnpm run dev:client   # http://localhost:5173

# 4. 编码
# 遵循前/后端标准，参考常见模式

# 5. 测试
# 按照开发工作流中的测试场景验证

# 6. 提交
git add .
git commit -m "type(scope): description"
```

### 代码审查

1. 检查代码是否遵循 **前/后端标准**
2. 验证常见问题已避免 (参考 **常见模式**)
3. 运行测试场景 (参考 **开发工作流**)
4. 检查提交消息格式 (参考 **开发工作流**)

### 部署

1. 运行部署检查表 (参考 **开发工作流**)
2. 构建前端: `pnpm -C client build`
3. 启动服务: `pnpm -C server start`
4. 验证应用可访问

---

## 💡 常用代码片段

### 前端 - 获取数据

```typescript
const loadItems = useCallback(async (offset = 0) => {
  const params = new URLSearchParams()
  params.set('offset', String(offset))
  params.set('limit', '50')
  params.set('type', tab)
  
  const res = await fetch(`/api/items?${params}`)
  const data = await res.json()
  
  if (!res.ok) {
    toast.error(data.error)
    return
  }
  
  setDirItems(data.items)
  setHasMore(data.hasMore)
}, [tab, toast])
```

### 后端 - 新增端点

```javascript
app.post('/api/new-action', async (req, res) => {
  try {
    const { path } = req.body
    if (!path) return res.status(400).json({ error: 'missing path' })
    
    const abs = safeResolveRel(String(path))
    const stat = await fs.stat(abs)
    
    // 业务逻辑
    
    cachedFiles = null  // 失效缓存
    res.json({ ok: true, message: '成功' })
  } catch (err) {
    console.error('error:', err)
    res.status(500).json({ error: String(err) })
  }
})
```

---

## 🚨 关键检查点

### 每次提交前

- [ ] TypeScript 编译无错误
- [ ] ESLint 通过
- [ ] 本地测试通过
- [ ] 代码遵循命名规范
- [ ] 路径操作使用 `safeResolveRel`
- [ ] 错误处理完整
- [ ] 缓存失效逻辑正确

### 功能完成后

- [ ] 单元测试编写
- [ ] 集成测试通过
- [ ] 性能测试（1000+ 文件）
- [ ] 响应式设计验证（2/3/4 列）
- [ ] 边界情况处理

---

## 📚 参考链接

- **CatPaw Rules 使用说明**: https://km.sankuai.com/collabpage/2710344014
- **项目 README**: `./README.md`
- **Git 历史**: 查看提交日志了解演进过程

---

## ✨ 最后的话

这套规则是根据项目实际情况精心编写的。它不是一成不变的，请根据团队反馈不断完善。

**重点**:
1. 理解 **为什么** 而非仅仅 **如何**
2. 遵循规范，但合理权衡
3. 代码即文档，让代码自己说话
4. 性能和可维护性同样重要
5. 必要时生成总结文件，在之前先跟用户确认

祝开发愉快！🚀
