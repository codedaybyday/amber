# 📚 项目文档索引

欢迎！这个索引帮助你快速找到项目中的相关文档。

## 🎯 按角色查找

### 👨‍💼 项目经理 / 产品

| 需要 | 文档 | 说明 |
|-----|------|------|
| 项目概述 | [README.md](README.md) | 项目背景和功能说明 |
| 架构设计 | [项目架构规范](.catpaw/rules/project-architecture.md) | 技术栈和设计理念 |
| 开发进度 | [GitHub Issues/PRs](https://github.com) | 实时进度追踪 |

### 🚀 新开发者

| 需要 | 文档 | 时间 |
|-----|------|------|
| 快速上手 | [快速启动指南](QUICK_START.md) ⭐ | 5 分钟 |
| 开发环境 | [快速启动指南](QUICK_START.md#5️⃣-启动开发服务器) | 10 分钟 |
| 项目结构 | [项目结构详解](.scripts/PROJECT_STRUCTURE.md) | 15 分钟 |
| 开发规范 | [贡献指南](CONTRIBUTING.md) | 30 分钟 |
| 第一个功能 | [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md) | 随时参考 |

### 👨‍💻 前端开发者

| 需要 | 文档 | 说明 |
|-----|------|------|
| 前端标准 | [前端标准](.catpaw/rules/frontend-standards.md) | React + TypeScript 规范 |
| 代码检查 | [工程化最佳实践](.scripts/ENGINEERING.md#代码质量) | ESLint 和 Prettier |
| 测试编写 | [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md#🧪-测试编写检查清单) | 单元测试指南 |
| 性能优化 | [前端标准](.catpaw/rules/frontend-standards.md#性能优化) | useCallback 等 |
| 常见模式 | [常见模式](.catpaw/rules/common-patterns.md) | 缓存、状态同步等 |

### 👨‍💻 后端开发者

| 需要 | 文档 | 说明 |
|-----|------|------|
| 后端标准 | [后端标准](.catpaw/rules/backend-standards.md) | Node.js + Express 规范 |
| API 设计 | [后端标准](.catpaw/rules/backend-standards.md#5-个核心端点详解) | 5 个主要端点 |
| 代码检查 | [工程化最佳实践](.scripts/ENGINEERING.md#代码质量) | ESLint 检查 |
| 路径安全 | [后端标准](.catpaw/rules/backend-standards.md#路径安全验证) | safeResolveRel 使用 |
| 错误处理 | [后端标准](.catpaw/rules/backend-standards.md#错误处理和状态码) | 统一错误格式 |

### 🔧 运维 / DevOps

| 需要 | 文档 | 说明 |
|-----|------|------|
| 部署流程 | [开发工作流](.catpaw/rules/development-workflow.md#生产构建) | 生产部署 |
| 环境检查 | [快速启动指南](QUICK_START.md#1️⃣-验证环境) | 验证环境 |
| CI/CD 工作流 | [工程化最佳实践](.scripts/ENGINEERING.md#自动化工作流) | GitHub Actions |
| 部署清单 | [开发工作流](.catpaw/rules/development-workflow.md#部署检查表) | 上线前检查 |

### 🔍 代码审查者

| 需要 | 文档 | 说明 |
|-----|------|------|
| 审查清单 | [开发工作流](.catpaw/rules/development-workflow.md#代码审查) | 前后端检查 |
| 代码规范 | [前端标准](.catpaw/rules/frontend-standards.md) + [后端标准](.catpaw/rules/backend-standards.md) | 规范对照 |
| 最佳实践 | [常见模式](.catpaw/rules/common-patterns.md) | 常见问题解决 |
| 提交规范 | [贡献指南](CONTRIBUTING.md#📝-提交规范) | Commit 格式 |

## 📖 按任务查找

### 🚀 启动开发

**5 分钟快速开始：**
1. [快速启动指南](QUICK_START.md) - 完整步骤
2. 运行 `pnpm run dev`
3. 打开浏览器 http://localhost:5173

### ✨ 开发新功能

**完整流程：**
1. 查看 [贡献指南](CONTRIBUTING.md#🔄-开发工作流)
2. 参考 [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md)
3. 检查相关的规范文档

**前端：** [前端标准](.catpaw/rules/frontend-standards.md)
**后端：** [后端标准](.catpaw/rules/backend-standards.md)

### 🐛 修复 Bug

1. [贡献指南](CONTRIBUTING.md#🔄-开发工作流) - 工作流
2. [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md#🔄-bug-修复工作流) - Bug 修复流程
3. [常见模式](.catpaw/rules/common-patterns.md) - 常见问题

### 📝 编写测试

**单元测试：**
1. [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md#🧪-测试编写检查清单)
2. 参考现有测试：`client/src/__tests__/`

**测试场景：**
1. [开发工作流](.catpaw/rules/development-workflow.md#测试指南)

### 📋 代码审查

1. [代码审查清单](.catpaw/rules/development-workflow.md#代码审查)
2. [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md#📊-代码审查检查表)
3. 参考相关规范文档

### 🚀 部署上线

1. [部署检查表](.catpaw/rules/development-workflow.md#部署检查表)
2. [生产构建](.catpaw/rules/development-workflow.md#生产构建)
3. 验证应用正常运行

### 🔍 排查问题

**常见问题：**
1. [快速启动指南](QUICK_START.md#🐛-故障排查)
2. [开发工作流](.catpaw/rules/development-workflow.md#常见问题排查)
3. [工程化最佳实践](.scripts/ENGINEERING.md#故障排查)

## 📚 文档类型

### 🟦 快速参考

- [快速启动指南](QUICK_START.md) - 5 分钟启动项目
- [贡献指南](CONTRIBUTING.md) - 开发工作流和规范
- [项目结构详解](.scripts/PROJECT_STRUCTURE.md) - 文件组织

### 🟩 详细指南

- [工程化最佳实践](.scripts/ENGINEERING.md) - 工程化工具详细说明
- [工程化改进总结](.scripts/ENGINEERING_SUMMARY.md) - 完善工作总结
- [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md) - 开发流程清单

### 🟨 规范文档

- [项目架构](.catpaw/rules/project-architecture.md) - 整体设计
- [前端标准](.catpaw/rules/frontend-standards.md) - React + TypeScript
- [后端标准](.catpaw/rules/backend-standards.md) - Node.js + Express
- [常见模式](.catpaw/rules/common-patterns.md) - 最佳实践
- [开发工作流](.catpaw/rules/development-workflow.md) - 工作流规范

### 🟪 项目信息

- [README.md](README.md) - 项目概述
- [INDEX.md](INDEX.md) - 本文件（文档索引）

## 🎓 学习路径

### 路径 1：完全新手（1 小时）

1. **了解项目** (10 分钟)
   - 阅读 [README.md](README.md)

2. **快速启动** (20 分钟)
   - 按照 [快速启动指南](QUICK_START.md) 操作

3. **理解结构** (15 分钟)
   - 查看 [项目结构详解](.scripts/PROJECT_STRUCTURE.md)

4. **了解规范** (15 分钟)
   - 浏览 [贡献指南](CONTRIBUTING.md)

### 路径 2：前端开发者（2 小时）

1. **快速启动** (20 分钟)
   - [快速启动指南](QUICK_START.md)

2. **前端规范** (40 分钟)
   - [前端标准](.catpaw/rules/frontend-standards.md)

3. **开发工作流** (30 分钟)
   - [贡献指南](CONTRIBUTING.md)

4. **工具配置** (30 分钟)
   - [工程化最佳实践](.scripts/ENGINEERING.md#代码质量)

### 路径 3：后端开发者（2 小时）

1. **快速启动** (20 分钟)
   - [快速启动指南](QUICK_START.md)

2. **后端规范** (40 分钟)
   - [后端标准](.catpaw/rules/backend-standards.md)

3. **开发工作流** (30 分钟)
   - [贡献指南](CONTRIBUTING.md)

4. **工具配置** (30 分钟)
   - [工程化最佳实践](.scripts/ENGINEERING.md#代码质量)

## 🔍 按问题查找

| 我的问题 | 答案 |
|---------|------|
| 怎么启动项目？ | [快速启动指南](QUICK_START.md#🚀-快速启动--5-分钟) |
| 代码风格要求？ | [前端标准](.catpaw/rules/frontend-standards.md#命名规范) / [后端标准](.catpaw/rules/backend-standards.md#函数命名) |
| 怎么提交代码？ | [贡献指南](CONTRIBUTING.md#📝-提交规范) |
| TypeScript 报错？ | [开发工作流](.catpaw/rules/development-workflow.md#调试技巧) |
| 怎么写测试？ | [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md#🧪-测试编写检查清单) |
| 性能如何优化？ | [前端标准](.catpaw/rules/frontend-standards.md#性能优化) |
| API 怎么设计？ | [后端标准](.catpaw/rules/backend-standards.md#核心查询参数) |
| 怎么部署？ | [开发工作流](.catpaw/rules/development-workflow.md#生产构建) |
| 遇到 Bug？ | [快速启动指南](QUICK_START.md#🐛-故障排查) |
| 需要检查清单？ | [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md) |

## 🔗 外部资源

### 官方文档

- [React 官方文档](https://react.dev)
- [TypeScript 官方文档](https://www.typescriptlang.org/docs/)
- [Express 官方文档](https://expressjs.com/)
- [Vite 官方文档](https://vitejs.dev/)

### 工具文档

- [ESLint](https://eslint.org/docs/rules/)
- [Prettier](https://prettier.io/docs/)
- [Vitest](https://vitest.dev/)
- [GitHub Actions](https://docs.github.com/en/actions)

## 📊 文档统计

```
总文档数：15+ 个
总行数：5000+ 行
涵盖内容：
  - 快速入门
  - 开发规范
  - 工程化配置
  - 最佳实践
  - 故障排查
  - 部署指南
```

## 💡 使用技巧

### 快速导航

```bash
# 打开快速启动指南
open QUICK_START.md

# 查看工程化文档
open .scripts/ENGINEERING.md

# 查看开发检查清单
open .scripts/DEVELOPMENT_CHECKLIST.md
```

### 搜索功能

使用 IDE 的全局搜索功能搜索相关关键字：
- 搜索 "规范" 找到相关规范
- 搜索 "示例" 找到代码示例
- 搜索 "问题" 找到故障排查

### 书签功能

将常用的文档添加到浏览器书签：
1. [快速启动指南](QUICK_START.md)
2. [贡献指南](CONTRIBUTING.md)
3. [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md)

## 🎯 最常用的 5 个文档

1. **[快速启动指南](QUICK_START.md)** - 开始项目
2. **[贡献指南](CONTRIBUTING.md)** - 提交代码
3. **[开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md)** - 开发参考
4. **[前端标准](.catpaw/rules/frontend-standards.md)** - React 规范
5. **[后端标准](.catpaw/rules/backend-standards.md)** - Node.js 规范

## ❓ 常见问题

**Q: 文档太多，从哪里开始？**
A: 从 [快速启动指南](QUICK_START.md) 开始，然后按需查阅其他文档。

**Q: 怎样快速找到我需要的文档？**
A: 使用本索引的"按任务查找"或"按问题查找"部分。

**Q: 文档是否最新？**
A: 所有文档都随代码同步更新。如果发现过时之处，请提交 Issue。

**Q: 能否离线查看文档？**
A: 可以。所有文档都是 Markdown 格式，支持离线查看。

---

## 🚀 现在开始

- **第一次使用？** → [快速启动指南](QUICK_START.md)
- **想要贡献代码？** → [贡献指南](CONTRIBUTING.md)
- **需要开发检查清单？** → [开发检查清单](.scripts/DEVELOPMENT_CHECKLIST.md)
- **查找特定信息？** → 使用本索引搜索

---

**最后更新：** 2026-03-10

**相关项目：** [GitHub Repository](#)
