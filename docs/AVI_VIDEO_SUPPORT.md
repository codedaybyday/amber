# AVI 视频格式支持方案

> ⚠️ **历史文档（Express 版）**：本文描述的 `server/index.js` 实现已随 `server/` 于 2026-11 删除，相关接口未迁移到 `server-v2`。仅作记录，勿按本文实现操作。归档代码：`git checkout archive/express-server -- server`。

## 问题背景

AVI 格式是由微软在 1992 年推出的视频格式。然而，**现代浏览器不支持直接播放 AVI 视频**：

| 格式 | Chrome | Firefox | Safari | Edge |
|------|--------|---------|--------|------|
| MP4 (H.264) | ✅ | ✅ | ✅ | ✅ |
| WebM | ✅ | ✅ | ❌ | ❌ |
| Ogg | ✅ | ✅ | ❌ | ❌ |
| **AVI** | ❌ | ❌ | ❌ | ❌ |

**原因**：AVI 是过时格式，可能包含多种编码（MPEG-4、DivX 等），浏览器无法保证兼容性。

## 解决方案架构

### 工作流程

```
用户打开 AVI 视频
    ↓
前端 Modal.tsx 检测 .avi 扩展名
    ↓
使用 /api/transcode 端点而不是 /media/
    ↓
后端检查转码缓存 (server/.transcode/)
    ├─ 缓存存在 → 直接返回 MP4
    └─ 缓存不存在 → FFmpeg 转码 → 保存缓存 → 返回 MP4
    ↓
浏览器 <video> 标签播放 MP4
```

## 实现细节

### 1️⃣ 后端：转码端点 (`/api/transcode`)

**位置**：`server/index.js`

**核心特性**：
- ✅ 自动检测 AVI 文件
- ✅ 智能缓存（基于文件路径 + 修改时间）
- ✅ 使用 H.264 + AAC 转码（最大浏览器兼容性）
- ✅ 均衡质量与速度（preset=medium, CRF=23）
- ✅ 支持超长视频（1 小时超时）
- ✅ 7 天浏览器缓存

**转码参数**：
```javascript
[
  '-i', source_file,      // 输入 AVI 文件
  '-c:v', 'libx264',      // 视频编码：H.264
  '-preset', 'medium',    // 速度：ultrafast < superfast < veryfast < faster < fast < medium < slow < slower < veryslow
  '-crf', '23',           // 质量：0-51，推荐 18-28，23 是默认值
  '-c:a', 'aac',          // 音频编码：AAC
  '-b:a', '128k',         // 音频码率
  '-y',                   // 覆盖输出文件
  output_file             // 输出 MP4 文件
]
```

### 2️⃣ 前端：URL 智能转换

**位置**：`client/src/components/Modal.tsx`

**转换函数**：
```typescript
const getVideoUrl = (itemUrl: string, itemName: string): string => {
  // 检测 AVI 文件扩展名
  if (itemName.toLowerCase().endsWith('.avi')) {
    // 从 /media/path/to/file.avi 提取相对路径
    const match = itemUrl.match(/^\/media\/(.+)$/)
    if (match) {
      const relativePath = decodeURIComponent(match[1])
      // 返回转码端点 URL
      return `/api/transcode?path=${encodeURIComponent(relativePath)}`
    }
  }
  // 其他格式原样返回
  return itemUrl
}
```

**应用位置**：
```typescript
// Line 723 in Modal.tsx
<video 
  ref={onVideoRef} 
  src={getVideoUrl(item.url, item.name)}  // ← 转码处理
  playsInline 
  preload="auto" 
/>
```

### 3️⃣ 删除时清理缓存

**位置**：`server/index.js` → `/api/dislike` 端点

**逻辑**：
```javascript
if (stat.isFile()) {
  // 删除缩略图
  const t = thumbPathFor(abs, stat.mtimeMs)
  if (existsSync(t)) await fs.unlink(t)
  
  // 删除 AVI 转码缓存
  if (path.extname(abs).toLowerCase() === '.avi') {
    const hash = crypto.createHash('sha1')
      .update(abs + stat.mtimeMs)
      .digest('hex')
    const transcodePath = path.join(__dirname, '.transcode', `${hash}.mp4`)
    if (existsSync(transcodePath)) {
      await fs.unlink(transcodePath)
    }
  }
}
```

## 文件结构

```
tv-server/
├── server/
│   ├── index.js              # ← 添加 /api/transcode 端点 + 删除逻辑
│   ├── .thumbs/              # 缩略图缓存
│   ├── .transcode/           # ← AVI 转码缓存（新增）
│   └── .trash/               # 回收站
│
└── client/
    └── src/components/
        └── Modal.tsx         # ← 添加 getVideoUrl() 函数
```

## 使用流程

### 播放 AVI 视频

1. **用户在首页看到 AVI 文件卡片**
   - 卡片显示视频缩略图（FFmpeg 提取的第 1 秒关键帧）

2. **点击卡片打开媒体查看器**
   - Modal 组件检测文件名以 `.avi` 结尾
   - 调用 `getVideoUrl()` 转换 URL
   - 向 `/api/transcode?path=file.avi` 发起请求

3. **后端处理转码请求**
   - 首次请求：运行 FFmpeg 转码（视文件大小，可能需要几秒到几分钟）
   - 之后请求：直接返回缓存的 MP4 文件

4. **浏览器播放转码后的 MP4**
   - 所有浏览器原生支持
   - 支持所有标准控制（播放、暂停、进度条等）

### 删除 AVI 视频

1. **用户长按或点击删除按钮**
   - 前端弹出确认对话框

2. **确认删除**
   - 前端发送 `/api/dislike` 请求
   - 后端移动源文件到回收站
   - **同时删除转码缓存** ✅

3. **完成**
   - 源 AVI 文件和转码 MP4 都从系统移除

## 性能考虑

### 转码时间估算

| 视频大小 | 分辨率 | 时长 | 转码时间 |
|---------|--------|------|---------|
| 50MB | 720p | 1 分钟 | ~5-10 秒 |
| 500MB | 1080p | 10 分钟 | ~30-60 秒 |
| 2GB | 1080p | 1 小时 | ~5-15 分钟 |

**优化建议**：
- 首次转码时显示加载指示器 ✅（已在 Modal.tsx 实现）
- 转码结果缓存 7 天 ✅（HTTP 缓存头）
- 可根据需要调整 `-preset` 参数：
  - `faster` / `veryfast`：更快但质量略低
  - `slow` / `slower`：更好但速度更慢

### 磁盘空间

- 转码缓存存储在 `server/.transcode/`
- 每个 AVI 文件对应一个 MP4 缓存
- 建议定期清理超过 7 天的缓存文件

## 故障排查

### 问题：AVI 视频无法播放

**检查清单**：
1. 确保 FFmpeg 已安装：`which ffmpeg`
2. 查看后端日志：`[/api/transcode] Transcoding AVI to MP4`
3. 检查源文件是否有效：`ffmpeg -i file.avi`
4. 检查磁盘空间是否充足

### 问题：转码速度很慢

**解决方案**：
- 调整 `-preset` 参数（见上表）
- 降低输出分辨率（添加 `-vf scale=1280:-1`）
- 降低质量（CRF 从 23 改为 28）

### 问题：转码失败 / 黑屏

**原因**：
- 源 AVI 文件损坏或格式不标准
- FFmpeg 不支持的编码

**解决方案**：
- 尝试用外部工具验证文件：`ffmpeg -i file.avi test.mp4`
- 考虑使用其他转码工具如 HandBrake

## API 参考

### GET `/api/transcode`

转码 AVI 视频为 MP4（支持浏览器播放）

**请求**：
```
GET /api/transcode?path=subfolder/video.avi
```

**参数**：
- `path` (string, required): 相对于 MEDIA_ROOT 的文件路径

**响应**：
- 成功 (200): 返回 MP4 文件流，Content-Type: video/mp4
- 缓存 (200): 返回缓存的 MP4，Cache-Control: public, max-age=604800
- 错误 (400): `{ error: 'only AVI files need transcoding' }`
- 错误 (404): `{ error: 'not a file' }`
- 错误 (500): `{ error: 'transcode failed', details: '...' }`

**示例**：
```bash
# 首次请求：转码并返回
curl 'http://localhost:4000/api/transcode?path=videos/old_video.avi' \
  -o downloaded_video.mp4

# 随后请求：直接返回缓存
curl 'http://localhost:4000/api/transcode?path=videos/old_video.avi' \
  -o downloaded_video.mp4  # 秒级返回
```

## 扩展支持其他格式

如需支持其他不兼容的格式（如 MOV、MKV 等），参考以下步骤：

1. **后端**：修改 `/api/transcode` 的格式检查
   ```javascript
   if (!['.avi', '.mov', '.mkv'].includes(ext)) {
     return res.status(400).json({ error: 'unsupported format' })
   }
   ```

2. **前端**：修改 `getVideoUrl()` 函数
   ```typescript
   const unsupportedFormats = ['.avi', '.mov', '.mkv']
   if (unsupportedFormats.some(fmt => itemName.toLowerCase().endsWith(fmt))) {
     // 使用转码端点
   }
   ```

## 总结

| 功能 | 状态 |
|------|------|
| AVI 识别 | ✅ |
| 自动转码为 MP4 | ✅ |
| 转码缓存 | ✅ |
| 浏览器播放 | ✅ |
| 删除时清理缓存 | ✅ |
| 错误处理 | ✅ |
| 日志记录 | ✅ |

