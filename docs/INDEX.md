# 📚 项目文档索引

> 当前后端为 **amber-server（NestJS 11）**；Express 版 `server/` 已于 2026-11 删除（git 标签 `archive/express-server`）。下表标注「历史（Express 版）」的文档描述的是已移除的实现，仅作记录。

## 🚀 快速开始

| 文档 | 说明 |
|------|------|
| [README.md](../README.md) | 项目概述、API、配置、已知问题 |
| [QUICK_START.md](QUICK_START.md) | 快速启动指南（NestJS + Vite） |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | 贡献指南与开发规范 |

## 📐 规范（随代码维护）

| 文档 | 说明 |
|------|------|
| [.claude/rules/general.md](../.claude/rules/general.md) | 项目通用规范（文档、编码、Git、质量门禁、评审、协作，始终生效） |
| [.claude/rules/architecture.md](../.claude/rules/architecture.md) | 架构总览、鉴权、缓存、数据流 |
| [.claude/rules/api-routes.md](../.claude/rules/api-routes.md) | NestJS 控制器 / DTO 规范 |
| [.claude/rules/services.md](../.claude/rules/services.md) | 服务层与扫描/缩略图规范 |
| [.claude/rules/react-components.md](../.claude/rules/react-components.md) | 前端组件规范 |
| [.claude/rules/coding-conventions.md](../.claude/rules/coding-conventions.md) | 全局编码规范 |
| [amber-server/README.md](../amber-server/README.md) | 后端模块与端点说明 |

## 🛠️ 工具与指南

| 文档 | 说明 |
|------|------|
| [INSTALL_FFMPEG.md](INSTALL_FFMPEG.md) | FFmpeg 安装指南（仍适用） |
| [BATCH_CONVERT_GUIDE.md](BATCH_CONVERT_GUIDE.md) | 历史（Express 版）：AVI 批量转码脚本，脚本已随 `server/` 删除 |
| [MP4_CHECKER_USAGE.md](MP4_CHECKER_USAGE.md) | 历史（Express 版）：MP4 兼容性检查脚本，脚本已随 `server/` 删除 |

## 📋 功能总结（历史，Express 版）

| 文档 | 说明 |
|------|------|
| [CONVERT_AVI_TO_MP4_SUMMARY.md](CONVERT_AVI_TO_MP4_SUMMARY.md) | AVI 转 MP4 方案总结（接口未迁移到 v2） |
| [MP4_TOOLS_SUMMARY.md](MP4_TOOLS_SUMMARY.md) | MP4 兼容性工具总结（工具已删除） |
| [AVI_VIDEO_SUPPORT.md](AVI_VIDEO_SUPPORT.md) | AVI 视频支持说明（实现位于已删除的 `server/index.js`） |

## 📝 工程与优化

| 文档 | 说明 |
|------|------|
| [ENGINEERING_STATUS.md](ENGINEERING_STATUS.md) | 工程化完善状态总结（2026-03，Express 时代快照） |
| [PERFORMANCE_OPTIMIZATION.md](PERFORMANCE_OPTIMIZATION.md) | 性能优化总结（历史，Express 版） |

## 🎨 设计文档

| 文档 | 说明 |
|------|------|
| [design/](design/) | 功能设计文档 |
| [superpowers/](superpowers/) | 过程记录 |

---

**最后更新：** 2026-12-25（新增通用规则 `.claude/rules/general.md`）
