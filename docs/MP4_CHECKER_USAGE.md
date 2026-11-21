# MP4 兼容性检查工具使用指南

> ⚠️ **历史文档（Express 版）**：文中脚本（`server/mp4-checker.js`）已随 `server/` 于 2026-11 删除，当前仓库不再提供该工具。仅作记录。

## 文件清单

- `server/mp4-checker.js` - 核心模块（MP4 检测和转换逻辑）
- `server/check-mp4.js` - 命令行工具

## 快速开始

### 1. 检查单个 MP4 文件

```bash
cd server
node check-mp4.js /path/to/video.mp4
```

输出示例：
```
📄 检查文件: video.mp4

状态: ✅ 兼容

视频信息:
  编码: h264
  分辨率: 1920x1080
  帧率: 29.97 fps
  兼容: ✅ 是

音频信息:
  编码: aac
  兼容: ✅ 是
```

### 2. 检查目录中的所有 MP4 文件

```bash
node check-mp4.js /path/to/videos
```

输出示例：
```
📁 检查目录: /path/to/videos

总文件数: 10
✅ 兼容: 7
⚠️  不兼容: 3

不兼容的文件:
  • old_video.mp4
    原因: Video: mpeg2 → need H.264
  • compressed.mp4
    原因: Audio: vorbis → need AAC/MP3
```

### 3. 转换单个不兼容文件

```bash
node check-mp4.js /path/to/video.mp4 --convert
```

转换完成后，原文件会被备份为 `video.backup.mp4`

### 4. 转换并删除原文件（单文件）

```bash
node check-mp4.js /path/to/video.mp4 --convert --delete
```

原文件会被删除，只保留转换后的文件

### 5. 批量转换不兼容文件

```bash
node check-mp4.js /path/to/videos --convert
```

扫描目录中所有不兼容的 MP4，依次转换。每个原文件备份为 `.backup.mp4`

### 6. 批量转换并删除所有原文件

```bash
node check-mp4.js /path/to/videos --convert --delete-all
```

这是最常用的命令！转换完成后，所有原文件都会被删除

## 进阶选项

### 自定义编码速度

```bash
# 快速转换（质量较低，速度快）
node check-mp4.js video.mp4 --convert --preset fast

# 标准转换（推荐）
node check-mp4.js video.mp4 --convert --preset medium

# 高质量转换（速度慢）
node check-mp4.js video.mp4 --convert --preset slow
```

### 自定义比特率

```bash
# 默认 2M（推荐）
node check-mp4.js video.mp4 --convert --bitrate 2M

# 低比特率（文件更小）
node check-mp4.js video.mp4 --convert --bitrate 1500k

# 高比特率（文件更大，质量更好）
node check-mp4.js video.mp4 --convert --bitrate 4M
```

### 显示详细信息

```bash
node check-mp4.js video.mp4 --convert --verbose
```

## 常见场景

### 场景 1：快速检查一个视频是否能在浏览器中播放

```bash
node check-mp4.js ~/Downloads/video.mp4
```

### 场景 2：转换一个问题视频，删除原文件

```bash
node check-mp4.js ~/Downloads/video.mp4 --convert --delete
```

### 场景 3：批量转换整个媒体库

```bash
node check-mp4.js /media/library --convert --delete-all
```

### 场景 4：快速转换（牺牲质量以换取速度）

```bash
node check-mp4.js /media/library --convert --delete-all --preset fast
```

### 场景 5：高质量转换（适合长视频或需要高质量）

```bash
node check-mp4.js /media/library --convert --delete-all --preset slow --bitrate 4M
```

## 原理

### 浏览器兼容的 MP4 要求

- **视频编码**: H.264 (AVC)
- **音频编码**: AAC 或 MP3
- **MP4 容器**: moov 原子在文件开头

### 转换过程

1. **检测**: 使用 ffprobe 扫描 MP4 文件的视频/音频编码
2. **判断**: 检查是否满足浏览器兼容要求
3. **转换**: 如果不兼容，用 ffmpeg 转码为 H.264 + AAC
4. **替换**: 将原文件备份后，用转码后的文件替换
5. **清理**: 可选删除备份文件

### 转换命令

```bash
ffmpeg -i input.mp4 \
  -c:v libx264 \      # H.264 视频编码
  -b:v 2M \           # 视频比特率
  -preset medium \    # 编码速度
  -c:a aac \          # AAC 音频编码
  -b:a 128k \         # 音频比特率
  -movflags faststart \ # 将 moov 原子移到开头
  -y output.mp4
```

## 性能预期

### 转换速度

转换速度取决于视频文件大小和你的 CPU：

| 文件大小 | 编码速度 | 预计时间 |
|---------|--------|--------|
| 100 MB | fast | 2-3 分钟 |
| 100 MB | medium | 5-8 分钟 |
| 100 MB | slow | 15-20 分钟 |
| 1 GB | fast | 20-30 分钟 |
| 1 GB | medium | 50-80 分钟 |

**建议**: 使用 `--preset fast` 以获得可接受的速度和质量平衡

### 文件大小变化

转换后文件大小取决于比特率：

| 原始大小 | 原始比特率 | 转换后比特率 | 转换后大小 |
|---------|----------|-----------|---------|
| 500 MB | 5 Mbps | 2 Mbps | ~200 MB |
| 1 GB | 8 Mbps | 2 Mbps | ~300 MB |
| 2 GB | 10 Mbps | 2 Mbps | ~600 MB |

降低比特率可以显著减小文件大小，但可能影响质量

## 故障排查

### 错误：FFmpeg not found

**解决**: 安装 FFmpeg
```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt install ffmpeg

# 验证安装
which ffmpeg
ffmpeg -version
```

### 错误：Invalid MP4 file

**原因**:
- 文件不是有效的 MP4 格式
- 文件损坏或未完全下载
- 文件权限问题

**解决**:
```bash
# 检查文件
file video.mp4

# 修改权限
chmod 644 video.mp4

# 验证文件完整性
ffmpeg -v error -i video.mp4 -f null -
```

### 转换卡住

**原因**: 大文件编码速度慢或 CPU 不足

**解决**:
- 使用 `--preset fast` 加快速度
- 降低 `--bitrate` 参数
- 在后台运行（使用 `nohup` 或 `screen`）

```bash
# 在后台运行
nohup node check-mp4.js /media --convert --delete-all --preset fast > conversion.log 2>&1 &

# 查看进度
tail -f conversion.log
```

## 脚本集成

### 在 Node.js 代码中使用

```javascript
import MP4Checker from './mp4-checker.js';

const checker = new MP4Checker(ffmpegPath);

// 检查单个文件
const result = await checker.checkCompatibility('/path/to/video.mp4');
console.log(result.isCompatible); // true or false

// 转换不兼容文件
if (!result.isCompatible) {
  await checker.checkAndConvert('/path/to/video.mp4', {
    preset: 'medium',
    videoBitrate: '2M'
  });
}

// 批量检查目录
const results = await checker.checkDirectory('/path/to/videos');

// 批量转换目录
const convertResults = await checker.convertDirectory('/path/to/videos', {
  preset: 'fast',
  videoBitrate: '2M'
});
```

### 在 Shell 脚本中使用

```bash
#!/bin/bash

# 转换所有不兼容的视频
cd /Volumes/liubeijing/Desktop/code/tv-server/server

echo "开始转换..."
node check-mp4.js /media/videos --convert --delete-all --preset fast --verbose

echo "完成！"
```

## 常见问题

### Q: 可以恢复原文件吗？

A: 如果你没有使用 `--delete` 或 `--delete-all`，原文件会被保存为 `.backup.mp4`。你可以恢复：

```bash
# 恢复单个文件
mv video.backup.mp4 video.mp4

# 如果已删除，无法恢复（建议先手动备份）
```

### Q: 转换会改变视频内容吗？

A: 不会。转换只改变编码格式，内容完全相同。H.264 是目前最流行的视频编码，不会有任何功能损失。

### Q: 可以并行转换多个文件吗？

A: 当前 CLI 工具是顺序处理的。如果需要并行，可以：

1. 启动多个进程：
```bash
node check-mp4.js /media/folder1 --convert --delete-all --preset fast &
node check-mp4.js /media/folder2 --convert --delete-all --preset fast &
```

2. 或在代码中使用 `Promise.all()`

### Q: 转换后的文件在其他设备上能播放吗？

A: 可以。H.264 + AAC 是业界标准，支持几乎所有现代设备：
- ✅ 浏览器（Chrome、Firefox、Safari）
- ✅ iOS 和 Android
- ✅ macOS 和 Windows
- ✅ 智能电视

### Q: 可以修改转换参数吗？

A: 可以。编辑 `mp4-checker.js` 的 `convertToCompatible` 方法，修改 ffmpeg 参数。

## 许可证

MIT
