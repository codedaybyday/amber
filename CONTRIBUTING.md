# 贡献指南

感谢你对本项目的兴趣！这份文档将帮助你理解开发流程和贡献代码。

## 📖 目录

- [快速开始](#快速开始)
- [开发工作流](#开发工作流)
- [代码规范](#代码规范)
- [提交规范](#提交规范)
- [测试](#测试)
- [常见问题](#常见问题)

## 🚀 快速开始

1. **环境验证**

   ```bash
   node .scripts/validate-env.js
   ```

2. **克隆并安装依赖**

   ```bash
   git clone <repository>
   cd amber
   pnpm install -w
   pnpm -C amber-server exec prisma generate
   ```

3. **配置环境变量**

   ```bash
   cp amber-server/.env.example amber-server/.env
   # 编辑 amber-server/.env：MEDIA_ROOT / ACCESS_PASSWORD / DATABASE_URL
   ```

4. **启动开发环境**

   ```bash
   pnpm run dev
   # 或分别启动（后端为 NestJS，amber-server）：
   pnpm run dev:server  # 终端 1（:4000）
   pnpm run dev:client  # 终端 2（:5173）
   ```

## 🔄 开发工作流

### 1. 创建分支

```bash
# 从 master 或 develop 分支创建功能分支
git checkout -b feature/your-feature-name
# 或修复分支
git checkout -b fix/bug-name
```

### 2. 编写代码

遵循项目的代码规范（见下文）。

### 3. 验证代码

```bash
# 检查风格
pnpm lint

# 自动修复
pnpm lint:fix

# 类型检查
pnpm type-check

# 运行测试
pnpm test

# 查看测试覆盖率
pnpm test:coverage
```

### 4. 提交代码

```bash
git add .
git commit -m "type(scope): description"
```

**commit-msg 钩子会自动验证提交消息格式。**

### 5. 推送并创建 Pull Request

```bash
git push origin your-branch-name
```

然后在 GitHub 上创建 Pull Request。

## 📐 代码规范

> 完整规范（含语言与文档、Git 提交、质量门禁、评审与协作）见 [.claude/rules/general.md](.claude/rules/general.md)，领域细则见 [.claude/rules/](.claude/rules/)。

### TypeScript/React（前端）

#### 命名约定

```typescript
// 组件：PascalCase
export function MyComponent() {}

// 函数/变量：camelCase
const loadItems = () => {}

// 常量：UPPER_SNAKE_CASE
const CACHE_TTL = 30 * 1000

// 私有函数/变量：下划线前缀（可选）
function _internalHelper() {}
```

#### 类型安全

```typescript
// ✅ 好：完整的类型注解
interface MediaItem {
  id: string;
  name: string;
  type: 'image' | 'video';
}

function loadItems(offset: number, limit: number): Promise<MediaItem[]> {
  // ...
}

// ❌ 差：缺少类型或使用 any
function loadItems(offset, limit) {
  // ...
}

function loadItems(offset: any, limit: any): any {
  // ...
}
```

#### 性能优化

```typescript
// ✅ 使用 useCallback 和 useMemo
const handleClick = useCallback(() => {
  // ...
}, [dependency]);

const memoizedValue = useMemo(() => {
  return expensiveComputation();
}, [dependency]);

// ❌ 避免不必要的重新渲染
const handleClick = () => {
  // ...
};
```

### TypeScript（后端，NestJS）

#### 分层与命名

```typescript
// 控制器：只做入参/出参，业务放 service
@Controller('list-item')
export class ListItemController {}

// 服务：@Injectable()，通过构造函数注入
@Injectable()
export class ListItemService {}

// DTO：class-validator 装饰器
export class RenameDto {
  @IsString() declare path: string
}

// 常量：UPPER_SNAKE_CASE
const CACHE_TTL = 5 * 60 * 1000
```

#### 异步处理与路径安全

```typescript
// ✅ 控制器里必须 await service，错误交给 Nest 统一处理
@Post('dislike')
async dislike(@Body() body: DislikeDto) {
  return this.listItemService.dislike(body)
}

// ✅ 路径统一走 safeResolveRel(mediaRoot, rel)，不要手拼绝对路径
const abs = safeResolveRel(this.cfg.mediaRoot!, rel)
```

#### 变更操作

rename / delete / flatten / favorite 成功后调用 `clearFileCache()`，否则列表缓存 5 分钟不刷新。

### 格式化

所有代码将由 **Prettier** 自动格式化：

```bash
# 手动格式化（通常不需要）
pnpm format
```

**Prettier 配置：**
- `printWidth: 100`
- `singleQuote: true`
- `trailingComma: 'es5'`
- `semi: true`
- `tabWidth: 2`

## 📝 提交规范

### 提交消息格式

```
<type>(<scope>): <subject>

<body>

<footer>
```

### 类型

| 类型 | 说明 | 例子 |
|-----|------|------|
| `feat` | 新功能 | `feat(gallery): add folder mode` |
| `fix` | 错误修复 | `fix(modal): fix video playback` |
| `perf` | 性能优化 | `perf(cache): optimize file scan` |
| `refactor` | 代码重构 | `refactor(api): extract helper` |
| `style` | 代码风格 | `style(css): adjust spacing` |
| `docs` | 文档更新 | `docs(readme): update guide` |
| `test` | 测试相关 | `test(gallery): add unit tests` |
| `chore` | 维护任务 | `chore(deps): update packages` |

### 作用域 (Scope)

在括号内指定影响的模块：

- `gallery` - 图库组件
- `modal` - 模态框
- `api` - API 端点
- `cache` - 缓存系统
- `deps` - 依赖管理

### 主题 (Subject)

- 使用祈使句（如 "add" 而非 "adds" 或 "added"）
- 首字母小写
- 不要以句号结尾
- 限制在 50 个字符以内

### 示例提交消息

```
feat(gallery): add folder aggregation mode

- Implement groupByFolder state management
- Add mode toggle in FilterBar component
- Update API parameters to support mode selection
- Add tests for new functionality

Closes #123
```

## 🧪 测试

### 编写测试

- 前端（Vitest）：`amber-web/src/**/*.test.ts(x)` 或 `amber-web/src/__tests__/`
- 后端（Jest）：`amber-server/src/**/*.spec.ts`

```typescript
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MyComponent from '../MyComponent';

describe('MyComponent', () => {
  it('should render correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  it('should handle click events', () => {
    const handleClick = vi.fn();
    const { getByRole } = render(<MyComponent onClick={handleClick} />);
    getByRole('button').click();
    expect(handleClick).toHaveBeenCalled();
  });
});
```

### 运行测试

```bash
# 运行所有测试（前端 vitest --run + 后端 jest）
pnpm test

# 前端观察模式
pnpm test:watch

# 仅后端
pnpm test:server

# 打开测试 UI / 覆盖率（前端）
pnpm test:ui
pnpm test:coverage
```

## 📋 检查清单

提交前的检查清单：

- [ ] 代码遵循命名规范
- [ ] 没有 TypeScript 类型错误 (`pnpm type-check`)
- [ ] ESLint 检查通过 (`pnpm lint`)
- [ ] 代码已格式化 (`pnpm format`)
- [ ] 为新功能添加了测试
- [ ] 测试全部通过 (`pnpm test`)
- [ ] 提交消息遵循规范
- [ ] 没有调试代码（console.log 等）

## ❓ 常见问题

### Q: ESLint 错误被拒绝

```bash
# 自动修复
pnpm lint:fix

# 或查看详细信息
pnpm lint
```

### Q: 如何添加新依赖？

```bash
# 在工作空间中添加
pnpm add package-name

# 或特定包中
pnpm -C client add package-name
pnpm -C amber-server add package-name
```

### Q: 如何运行特定的测试？

```bash
# 运行匹配的测试文件（前端）
pnpm -C client test -- App.test.tsx

# 后端单测
pnpm test:server -- -t "should"
```

### Q: 提交被拒绝怎么办？

通常由以下原因导致：

1. **ESLint 错误** - 运行 `pnpm lint:fix`
2. **提交消息格式错误** - 查看上面的格式要求
3. **测试失败** - 运行 `pnpm test` 检查

### Q: 如何跳过预提交检查？

```bash
# 不推荐！仅在紧急情况下使用
git commit --no-verify
```

## 🔗 相关资源

- [项目统一规范](.claude/rules/general.md)
- [快速启动](docs/QUICK_START.md)
- [项目 README](README.md)
- [架构规范](.claude/rules/architecture.md)
- [API 路由规范](.claude/rules/api-routes.md)
- [服务层规范](.claude/rules/services.md)
- [前端组件规范](.claude/rules/react-components.md)

## 💬 获取帮助

如有问题，请：

1. 先看 [README 的「已知问题」](README.md#已知问题待修复)
2. 检查现有的 GitHub Issues
3. 创建新的 Issue 或 Discussion

---

感谢你的贡献！🎉
