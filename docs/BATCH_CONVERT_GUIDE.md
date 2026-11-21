# AVI 批量转码工具使用指南

> ⚠️ **历史文档（Express 版）**：文中脚本（`server/batch-convert-avi.js`）已随 `server/` 于 2026-11 删除，当前仓库不再提供该工具。仅作记录。

## 概述

`batch-convert-avi.js` 是一个 Node.js 工具，用于**递归扫描目录**并将所有 AVI 文件转码为 MP4 格式，然后替换原文件。

## 功能特性

✅ **递归扫描** - 自动遍历所有子目录查找 AVI 文件  
✅ **自动转码** - 使用 FFmpeg 将 AVI 转码为浏览器兼容的 MP4  
✅ **原子操作** - 转码成功后自动删除原 AVI 文件  
✅ **并行处理** - 支持多个文件同时转码  
✅ **智能跳过** - 如果 MP4 已存在，可选择跳过或覆盖  
✅ **干运行模式** - 先预览要转码的文件，不实际转码  

## 使用方法

### 1. 直接运行

```bash
# 基本用法 - 单个文件顺序转码
cd /Volumes/liubeijing/Desktop/code/tv-server/server
node batch-convert-avi.js /path/to/media

# 示例
node batch-convert-avi.js /Users/liubeijing/Downloads/v
```

### 2. 使用 npm 脚本（推荐）

```bash
# 从项目根目录
cd /Volumes/liubeijing/Desktop/code/tv-server

# 基本转码
pnpm -C server batch-convert /path/to/media

# 预览模式（干运行）- 只列出要转码的文件
pnpm -C server batch-convert:dry /path/to/media

# 并行转码（2 个文件同时处理）
pnpm -C server batch-convert:parallel /path/to/media
```

### 3. 命令行选项

```bash
node batch-convert-avi.js <directory> [options]

选项：
  --dry-run       仅列出文件，不实际转码
  --parallel N    并行转码数量（默认: 1，最大: 8）
  --force         覆盖已存在的 MP4 文件（默认: 跳过）

示例：
  # 预览
  node batch-convert-avi.js /path/to/media --dry-run

  # 2 个文件并行转码
  node batch-convert-avi.js /path/to/media --parallel 2

  # 覆盖已存在的 MP4
  node batch-convert-avi.js /path/to/media --force

  # 组合选项
  node batch-convert-avi.js /path/to/media --parallel 4 --force
```

## 工作流程

### 流程图

```
┌─────────────────────────────────────┐
│ 输入目录路径                         │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│ 递归扫描目录中的所有 AVI 文件       │
│ 找出所有 .avi 文件                  │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│ 列出发现的所有 AVI 文件              │
│ （如果是 --dry-run，在此停止）      │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│ 按并行度分批转码                     │
│ AVI → FFmpeg → MP4                  │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│ 转码成功？                           │
├─────────────────────────────────────┤
│ 是 → 删除原 AVI 文件 ✓              │
│ 否 → 删除生成的不完整 MP4 文件 ✗   │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│ 输出统计信息                         │
│ (总数、成功、跳过、失败)             │
└─────────────────────────────────────┘
```

## 实际例子

### 场景 1: 预览一个目录中的 AVI 文件

```bash
$ pnpm -C server batch-convert:dry /Users/liubeijing/Downloads/v

╔════════════════════════════════════════╗
║   Batch AVI to MP4 Converter           ║
╚════════════════════════════════════════╝

[Scanning] Searching for AVI files in: /Users/liubeijing/Downloads/v
[Found] 3 AVI file(s) to process

  1. /Users/liubeijing/Downloads/v/video1.avi
  2. /Users/liubeijing/Downloads/v/subfolder/video2.avi
  3. /Users/liubeijing/Downloads/v/subfolder/video3.avi

[DryRun] No files were converted.
```

### 场景 2: 实际转码（单个文件）

```bash
$ node batch-convert-avi.js /path/to/media

╔════════════════════════════════════════╗
║   Batch AVI to MP4 Converter           ║
╚════════════════════════════════════════╝

[Scanning] Searching for AVI files in: /path/to/media
[Found] 1 AVI file(s) to process

  1. /path/to/media/video.avi

[Starting] Converting with parallel jobs: 1

[Converting] video.avi → video.mp4
[✓ Done] video.avi (45.32s)
[Deleted] Original AVI file removed: video.avi

╔════════════════════════════════════════╗
║          Conversion Complete            ║
╚════════════════════════════════════════╝
Total:     1
Converted: 1
Skipped:   0
Failed:    0
Success:   ✓ Yes
```

### 场景 3: 并行转码多个文件

```bash
$ node batch-convert-avi.js /path/to/media --parallel 2

[Scanning] Searching for AVI files in: /path/to/media
[Found] 4 AVI file(s) to process

  1. /path/to/media/video1.avi
  2. /path/to/media/subfolder/video2.avi
  3. /path/to/media/subfolder/video3.avi
  4. /path/to/media/another/video4.avi

[Starting] Converting with parallel jobs: 2

[Converting] video1.avi → video1.mp4
[Converting] video2.avi → video2.mp4
[✓ Done] video1.avi (42.15s)
[Deleted] Original AVI file removed: video1.avi
[✓ Done] video2.avi (38.97s)
[Deleted] Original AVI file removed: video2.avi
[Converting] video3.avi → video3.mp4
[Converting] video4.avi → video4.mp4
...
```

## 性能优化

### 并行度建议

| 情况 | 建议并行度 | 说明 |
|-----|---------|------|
| 单文件 | 1 | 默认推荐 |
| 2-5 个文件 | 2 | CPU 利用率 ~50% |
| 5-10 个文件 | 2-3 | 平衡速度和系统负载 |
| 10+ 个文件 | 3-4 | 充分利用多核 |

### 转码速度估算

- **快速模式** (`--preset fast`): 5-10 Mbps（用于批量转码）
- **平衡模式** (`--preset medium`): 2-5 Mbps（视频质量更好）
- **高质量模式** (`--preset slow`): 0.5-2 Mbps（最高质量）

当前脚本使用 `fast` 模式，适合批量处理。

## 常见问题

### Q: FFmpeg 找不到怎么办？

**A:** 确保 FFmpeg 已安装：
```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt-get install ffmpeg

# 验证
ffmpeg -version
```

### Q: 转码失败怎么办？

**A:** 检查：
1. AVI 文件是否完整（不损坏）
2. 磁盘空间是否足够
3. FFmpeg 是否正确安装
4. 查看错误日志中的详细信息

### Q: 如何恢复删除的 AVI 文件？

**A:** 
1. 转码失败时，工具会自动删除生成的不完整 MP4
2. 成功转码前请备份重要文件
3. 可使用 `--dry-run` 预览再决定是否转码

### Q: 并行转码会不会出现问题？

**A:** 
- 同一个文件只处理一次，不会重复转码
- 不同文件的转码完全独立
- 最多 8 并行限制，防止系统过载

### Q: 能否只转码某种类型的 AVI？

**A:** 当前脚本转码所有 AVI 文件。如需选择性转码，可修改源代码的 `findAviFiles()` 函数添加过滤条件。

## 导出为模块

如果需要在其他 Node.js 代码中使用这个工具，可以导入：

```javascript
import { batchConvertAvi, findAviFiles, transcodeAviToMp4 } from './batch-convert-avi.js'

// 批量转码
const result = await batchConvertAvi('/path/to/media', {
  dryRun: false,
  parallel: 2,
  skipExisting: true
})

console.log(`Converted ${result.converted} files`)

// 找 AVI 文件
const aviFiles = await findAviFiles('/path/to/media')
console.log(aviFiles)

// 转码单个文件
const success = await transcodeAviToMp4('/path/to/video.avi', '/path/to/video.mp4')
```

## 脚本源码位置

```
tv-server/
├── server/
│   ├── batch-convert-avi.js    ← 工具脚本
│   ├── package.json            ← npm 脚本配置
│   └── index.js                ← 服务器主文件
```

## 总结

这个工具提供了一个完整的 AVI → MP4 批量转码解决方案：

✅ **递归扫描** 所有子目录  
✅ **并行处理** 提高效率  
✅ **原子替换** 转码成功才删除原文件  
✅ **预览模式** 先看再转码  
✅ **生产就绪** 完整的错误处理和日志  

现在您可以轻松将整个媒体库中的 AVI 文件转码为 MP4！
