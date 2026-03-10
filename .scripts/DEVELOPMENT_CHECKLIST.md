# 开发检查清单

在开发新功能或修复 Bug 时，使用此检查清单确保代码质量和规范。

## 📋 功能开发流程

### 1️⃣ 规划阶段

- [ ] 理解需求和接受标准
- [ ] 检查是否有相关的 Issue
- [ ] 规划代码架构和影响范围
- [ ] 评估是否需要 Breaking Changes

### 2️⃣ 分支创建

```bash
# 从 master 或 develop 分支创建新分支
git checkout -b feature/feature-name    # 新功能
git checkout -b fix/bug-name            # 错误修复
```

- [ ] 分支名称遵循规范（feature/* 或 fix/*)
- [ ] 基于最新的主分支创建

### 3️⃣ 编码阶段

#### 代码规范检查

- [ ] 变量/函数命名遵循规范（camelCase）
- [ ] 组件名使用 PascalCase
- [ ] 常量使用 UPPER_SNAKE_CASE
- [ ] 没有 `console.log` 和 `debugger`
- [ ] 没有注释掉的代码块

#### TypeScript 检查

**前端：**
- [ ] 所有函数有类型注解
- [ ] 所有参数有类型
- [ ] 返回类型显式声明
- [ ] 没有 `any` 类型
- [ ] 没有 `ts-ignore` 注释

**后端：**
- [ ] 使用 `await` 处理 Promise
- [ ] 所有异步操作都有错误处理
- [ ] 没有未处理的异常

#### React 特定

- [ ] 组件函数参数有类型定义
- [ ] Props interface 已定义
- [ ] useCallback 和 useMemo 正确使用
- [ ] 依赖数组正确声明
- [ ] 没有直接修改 state
- [ ] 正确处理 useEffect 清理

#### 性能优化

- [ ] 没有不必要的重新渲染
- [ ] 使用了适当的 Memoization
- [ ] 列表有唯一的 key
- [ ] 没有内存泄漏（Ref 正确处理）

### 4️⃣ 测试阶段

```bash
# 运行测试
pnpm test

# 测试 UI
pnpm test:ui

# 覆盖率
pnpm test:coverage
```

#### 前端测试

- [ ] 为新组件添加了单元测试
- [ ] 覆盖主要的用户交互
- [ ] 测试通过率 100%
- [ ] 关键路径覆盖率 > 80%

#### 后端测试

- [ ] 新的 API 端点有测试
- [ ] 错误情况处理正确
- [ ] 所有 Promise 链测试完整

### 5️⃣ 代码质量检查

```bash
# 检查 ESLint
pnpm lint

# 自动修复
pnpm lint:fix

# 类型检查
pnpm type-check

# 格式化
pnpm format
```

#### 检查项

- [ ] ESLint 无警告和错误
- [ ] TypeScript 无类型错误
- [ ] Prettier 格式检查通过
- [ ] 没有 unused imports
- [ ] 没有 unused variables

### 6️⃣ 文档和注释

- [ ] 复杂函数有 JSDoc 注释
- [ ] 新 API 端点已文档化
- [ ] 类型定义有说明
- [ ] 更新了 README（如需要）

### 7️⃣ 功能验证

```bash
# 启动开发环境
pnpm run dev
```

#### 功能测试

- [ ] 新功能在浏览器中工作正常
- [ ] 没有 console 错误或警告
- [ ] 响应式设计正确（多种屏幕尺寸）
- [ ] 加载状态处理
- [ ] 错误处理和用户反馈
- [ ] 性能可接受

### 8️⃣ 提交阶段

#### 提交前最后检查

```bash
# 最后一次完整检查
pnpm lint && pnpm type-check && pnpm test

# 暂存更改
git add .

# 提交代码（Husky 会自动运行检查）
git commit -m "type(scope): description"
```

#### 提交检查清单

- [ ] 提交消息遵循规范
  - `type(scope): description`
  - 类型：feat, fix, perf, refactor, style, docs, test, chore
  - 例：`feat(gallery): add folder aggregation mode`
- [ ] 没有误提交的临时文件
- [ ] 没有 credentials 或 secrets
- [ ] 提交历史清晰
- [ ] Husky 钩子通过

### 9️⃣ Pull Request

#### PR 创建

```bash
# 推送分支
git push origin feature/feature-name

# 在 GitHub 上创建 PR
```

#### PR 检查清单

- [ ] PR 标题清晰和详细
- [ ] PR 描述包含：
  - [ ] 功能描述
  - [ ] 修改的文件
  - [ ] 测试验证方法
  - [ ] 相关的 Issue (#123)
  - [ ] 屏幕截图（如适用）
- [ ] PR 没有 merge conflicts
- [ ] CI/CD 工作流通过
- [ ] 代码审查反馈地址完成

## 🔄 Bug 修复工作流

### 1. 重现 Bug

- [ ] 理解 Bug 的重现步骤
- [ ] 确认 Bug 在当前版本存在
- [ ] 识别 Bug 的根本原因

### 2. 修复

- [ ] 修复最小化
- [ ] 不影响其他功能
- [ ] 添加相关测试

### 3. 验证

- [ ] 原始 Bug 已修复
- [ ] 没有引入新的 Bug
- [ ] 相关功能仍工作正常

### 4. 提交

```bash
git commit -m "fix(module): brief description of the fix"
```

## 🧪 测试编写检查清单

### 单元测试

```typescript
// ✅ 好的测试
describe('Component', () => {
  it('should render correctly', () => {
    // 测试前置
    render(<Component />);
    
    // 断言
    expect(screen.getByText('Expected')).toBeInTheDocument();
  });

  it('should handle user interaction', () => {
    const { getByRole } = render(<Component />);
    fireEvent.click(getByRole('button'));
    expect(/* ... */).toBe(true);
  });
});
```

#### 测试检查清单

- [ ] 测试名称清晰表达测试意图
- [ ] 每个测试仅测试一个逻辑
- [ ] 使用有意义的断言消息
- [ ] 测试独立且可重复运行
- [ ] 清理测试产生的副作用
- [ ] 模拟外部依赖
- [ ] 覆盖成功和失败的情况

## 🐛 调试技巧

### 前端调试

```typescript
// 1. 使用 React DevTools
// 浏览器扩展 - React DevTools

// 2. 使用 console
console.log('[ComponentName] state:', { value1, value2 })
console.log('[API] Response:', data)

// 3. 使用 debugger
debugger; // 浏览器会在此暂停
```

### 后端调试

```javascript
// 1. 详细日志
console.log('[/api/endpoint] Request:', req.body)
console.log('[/api/endpoint] Processing:', result)

// 2. 检查缓存
console.log('[cache] TTL:', Date.now() - cacheAt)

// 3. 检查文件系统
// 手动检查相关目录
```

## ⚠️ 常见陷阱

### TypeScript

- ❌ 使用 `any` 类型
- ✅ 定义正确的类型或 interface

### React

- ❌ 直接修改 state
- ✅ 使用 setState 或 useState setter

- ❌ 在条件中调用 hooks
- ✅ hooks 在顶级调用

- ❌ 缺少依赖数组项
- ✅ 完整列出所有依赖

### 异步操作

- ❌ 未处理 Promise 错误
- ✅ 使用 .catch() 或 try/catch

- ❌ 内存泄漏（忘记清理订阅）
- ✅ 在 useEffect cleanup 中清理

## 📊 代码审查检查清表

当进行代码审查时，检查：

### 功能性

- [ ] 代码实现了需求
- [ ] 没有遗漏的边界情况
- [ ] 错误处理完整
- [ ] 性能可接受

### 代码质量

- [ ] 遵循项目规范
- [ ] 没有代码重复
- [ ] 适当的抽象级别
- [ ] 易于维护和扩展

### 安全性

- [ ] 没有 XSS 漏洞
- [ ] 没有 SQL 注入（后端）
- [ ] 路径遍历保护（后端）
- [ ] 没有硬编码的 secrets

### 测试

- [ ] 测试充分
- [ ] 测试有意义
- [ ] 测试通过

## 🚀 发布前检查清单

```bash
# 最终构建
pnpm build

# 所有检查
pnpm lint && pnpm type-check && pnpm test

# 验证构建输出
ls -la client/dist/
```

- [ ] 构建成功
- [ ] 没有错误或警告
- [ ] 所有测试通过
- [ ] 构建产物大小合理
- [ ] 版本号更新（如需要）

---

## 📞 快速参考

### 常用命令

```bash
# 开发
pnpm run dev

# 检查
pnpm lint && pnpm type-check

# 修复
pnpm lint:fix && pnpm format

# 测试
pnpm test && pnpm test:coverage

# 构建
pnpm build
```

### Git 命令

```bash
# 创建分支
git checkout -b feature/name

# 查看状态
git status

# 暂存
git add .

# 提交
git commit -m "type(scope): description"

# 推送
git push origin feature/name
```

---

💡 **提示**: 将此清单保存为模板，在开发新功能时参考。
