# AVI 转 MP4 替换方案 - 完整总结

> ⚠️ **历史文档（Express 版）**：文中 `/api/convert-avi-to-mp4` 等接口实现于已删除的 `server/index.js`，`server-v2` 未迁移该能力。仅作记录。

## 功能需求

用户需要：
1. **播放 AVI 视频**：AVI 在浏览器中无法直接播放，需要转码为 MP4
2. **转码并替换**：转码后的 MP4 应该直接替换原 AVI 文件（不是保存副本）
3. **删除源文件**：转码成功后，原 AVI 文件应被删除

## 解决方案架构

### 工作流程

```
用户打开 AVI 视频
    ↓
前端检测 .avi 扩展名
    ├─ 正常播放模式：使用 /api/transcode（缓存在 .transcode/）
    └─ 同时显示"⚙️ 转码" 按钮
    ↓
用户点击"⚙️ 转码" 按钮
    ↓
前端显示确认对话框
    ↓
用户确认 → 调用 /api/convert-avi-to-mp4（POST）
    ↓
后端流程：
    1. 转码 AVI → MP4（保存到原位置）
    2. 删除原 AVI 文件
    3. 清理转码缓存
    4. 清理缩略图
    5. 失效文件缓存
    ↓
前端刷新文件列表（显示新的 MP4）
```

---

## 代码实现

### 1. 后端 - 新增转码+替换端点

**文件**: `server/index.js`

**端点**: `POST /api/convert-avi-to-mp4`

```javascript
app.post('/api/convert-avi-to-mp4', async (req, res) => {
  // 1. 验证 AVI 文件
  const abs = safeResolveRel(String(rel))
  const ext = path.extname(abs).toLowerCase()
  if (ext !== '.avi') {
    return res.status(400).json({ error: 'only AVI files can be converted' })
  }

  // 2. 生成 MP4 输出路径（同目录，替换扩展名）
  const fileName = path.basename(abs, ext)  // 文件名无扩展名
  const dirPath = path.dirname(abs)
  const mp4Path = path.join(dirPath, `${fileName}.mp4`)

  // 3. 检查 MP4 是否已存在（防止覆盖）
  if (existsSync(mp4Path)) {
    return res.status(400).json({ error: 'MP4 file already exists' })
  }

  // 4. 使用 FFmpeg 转码
  const args = [
    '-i', abs,
    '-c:v', 'libx264',      // H.264
    '-preset', 'medium',    // 速度平衡
    '-crf', '23',           // 质量
    '-c:a', 'aac',
    '-b:a', '128k',
    '-y', mp4Path
  ]
  execFile(ffmpeg, args, (err) => {
    if (err) throw new Error(`ffmpeg error: ${err}`)
  })

  // 5. 删除原 AVI 文件
  await fs.unlink(abs)

  // 6. 清理 AVI 相关的缓存和元数据
  // - 删除转码缓存（.transcode/hash.mp4）
  // - 删除缩略图（.thumbs/...）
  // - 失效文件列表缓存

  // 7. 返回新 MP4 文件信息
  res.json({
    ok: true,
    message: 'AVI converted to MP4 and original file deleted',
    newFile: {
      name: path.basename(mp4Path),
      relativePath: relPath,
      url: urlPath,
      type: 'video',
      ext: '.mp4',
      size: mp4Stat.size
    }
  })
})
```

**关键特性**:
- ✅ 验证源文件是 AVI
- ✅ 生成输出路径在同目录
- ✅ 检查目标 MP4 不存在
- ✅ FFmpeg 转码
- ✅ 删除源 AVI
- ✅ 清理所有缓存/元数据
- ✅ 失效文件缓存
- ✅ 返回新文件信息

### 2. 前端 - 转码+替换 UI

**文件**: `client/src/components/Modal.tsx`

#### 2.1 AVI 检测和播放（已有）

```typescript
const getVideoUrl = (itemUrl: string, itemName: string): string => {
  if (itemName.toLowerCase().endsWith('.avi')) {
    // 使用转码端点播放
    return `/api/transcode?path=${encodeURIComponent(relativePath)}`
  }
  return itemUrl
}
```

#### 2.2 新增转码状态

```typescript
const [isConverting, setIsConverting] = React.useState(false)
const isAviFile = item.name.toLowerCase().endsWith('.avi')
```

#### 2.3 转码函数

```typescript
async function performConvert(){
  // 调用后端 /api/convert-avi-to-mp4
  const res = await fetch('/api/convert-avi-to-mp4', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: item.relativePath })
  })
  
  if (!res.ok) {
    toast.error('转码失败: ' + error)
    return
  }
  
  // 成功：刷新列表
  toast.success('✅ AVI 已转码为 MP4，原文件已删除')
  onRemoveItem(item.id)  // 触发列表刷新
}

async function doConvert(){
  // 显示确认对话框
  const confirmed = await confirm.show(
    '确定要转码此 AVI 文件为 MP4？这会删除原文件。\n' +
    '根据文件大小，转码可能需要数秒至数分钟。',
    'AVI 转码确认'
  )
  if (confirmed) performConvert()
}
```

#### 2.4 UI 按钮

在视频控制栏中添加转码按钮（仅当文件为 AVI 时显示）:

```tsx
{isAviFile && (
  <button
    onClick={() => { if (!isConverting) doConvert() }}
    disabled={isConverting}
    title="转码 AVI 为 MP4"
    style={{ /* ... */ }}
  >
    {isConverting ? '⏳' : '⚙️'}
  </button>
)}
```

---

## 用户使用流程

### 场景：转码并替换 AVI 文件

1. **打开应用，看到 AVI 文件卡片**
   - 显示视频缩略图（从 AVI 提取）

2. **点击 AVI 文件进入媒体查看器**
   - 视频自动使用 `/api/transcode` 播放
   - 视频控制栏显示 **⚙️ 转码** 按钮

3. **点击 ⚙️ 转码按钮**
   - 显示确认对话框：
     ```
     确定要转码此 AVI 文件为 MP4？这会删除原文件。
     根据文件大小，转码可能需要数秒至数分钟。
     ```

4. **用户确认**
   - 开始转码（显示⏳ 加载中）
   - 后端运行 FFmpeg 转码
   - 转码完成后删除原 AVI

5. **完成**
   - 显示成功提示：`✅ AVI 已转码为 MP4，原文件已删除`
   - 文件列表自动刷新
   - 原 AVI 位置现在是新的 MP4 文件

---

## 技术细节

### 转码参数

| 参数 | 值 | 说明 |
|------|-----|------|
| `-c:v` | libx264 | H.264 编码（所有浏览器支持） |
| `-preset` | medium | 转码速度：快速与质量的平衡 |
| `-crf` | 23 | 质量参数（0-51，越小越好） |
| `-c:a` | aac | AAC 音频编码 |
| `-b:a` | 128k | 音频码率 |
| `-timeout` | 3600000 | 超时时间：1 小时（支持长视频） |

### 文件清理流程

转码成功后，后端清理以下内容：

| 项目 | 位置 | 说明 |
|------|------|------|
| 原 AVI | MEDIA_ROOT/file.avi | 删除源文件 |
| 转码缓存 | server/.transcode/ | 删除 `/api/transcode` 的缓存 |
| 缩略图 | server/.thumbs/ | 删除 AVI 缩略图 |
| 文件缓存 | 内存 | 失效 cachedFiles |

### 性能考虑

**转码时间估算**:
- 50MB 视频（720p，1 分钟）: ~5-10 秒
- 500MB 视频（1080p，10 分钟）: ~30-60 秒
- 2GB 视频（1080p，1 小时）: ~5-15 分钟

**优化建议**:
- 使用 `-preset faster` 加快速度（牺牲质量）
- 使用 `-preset slow` 提高质量（牺牲速度）
- 可添加 `-vf scale=1280:-1` 缩放分辨率

---

## API 参考

### POST `/api/convert-avi-to-mp4`

将 AVI 文件转码为 MP4 并替换原文件

**请求**:
```json
{
  "path": "subfolder/video.avi"
}
```

**成功响应** (200):
```json
{
  "ok": true,
  "message": "AVI converted to MP4 and original file deleted",
  "originalPath": "subfolder/video.avi",
  "newPath": "subfolder/video.mp4",
  "newUrl": "/media/subfolder/video.mp4",
  "newFile": {
    "name": "video.mp4",
    "relativePath": "subfolder/video.mp4",
    "url": "/media/subfolder/video.mp4",
    "type": "video",
    "ext": ".mp4",
    "size": 245000000,
    "mtime": 1711270800000
  }
}
```

**错误响应**:
- 400: `{ "error": "only AVI files can be converted" }`
- 400: `{ "error": "MP4 file already exists at target location" }`
- 404: `{ "error": "not a file" }`
- 500: `{ "error": "conversion failed", "details": "..." }`

---

## 文件修改清单

| 文件 | 修改 | 行号 |
|------|------|------|
| `server/index.js` | 新增 `/api/convert-avi-to-mp4` 端点 | 625-746 |
| `client/src/components/Modal.tsx` | 新增 `isConverting` 状态 | 54 |
| `client/src/components/Modal.tsx` | 新增 `performConvert()` 函数 | 580-610 |
| `client/src/components/Modal.tsx` | 新增 `doConvert()` 函数 | 612-625 |
| `client/src/components/Modal.tsx` | 新增 `isAviFile` 检查 | 627 |
| `client/src/components/Modal.tsx` | 添加转码按钮到控制栏 | 893-911 |

---

## 工作原理图示

```
┌──────────────────────────────────────────────────────┐
│               用户界面流程图                          │
└──────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────┐
│ 首页：文件列表                                         │
│ [AVI 文件] [其他 MP4] [其他 MP4]                    │
└─────────────────────────────────────────────────────┘
            ↓ 点击 AVI 卡片
┌─────────────────────────────────────────────────────┐
│ 媒体查看器（全屏）                                    │
│ ┌─────────────────────────────────────────────────┐ │
│ │                                                 │ │
│ │          AVI 视频（通过 /api/transcode 播放）   │ │
│ │                                                 │ │
│ └─────────────────────────────────────────────────┘ │
│ ▶️  00:30 / 02:15  [⚙️ 转码] [⛶ 全屏]              │
└─────────────────────────────────────────────────────┘
            ↓ 点击 ⚙️ 转码
┌─────────────────────────────────────────────────────┐
│ 确认对话框                                            │
│ ┌─────────────────────────────────────────────────┐ │
│ │ 确定要转码此 AVI 文件为 MP4？                   │ │
│ │ 这会删除原文件。                                │ │
│ │ 根据文件大小，转码可能需要数秒至数分钟。        │ │
│ │                                                 │ │
│ │ [取消] [确认]                                  │ │
│ └─────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────┘
            ↓ 用户点击 [确认]
┌─────────────────────────────────────────────────────┐
│ 转码中...（显示 ⏳）                                  │
│ ▶️  00:30 / 02:15  [⏳ 转码中...] [⛶ 全屏]          │
│                                                     │
│ 后端开始 FFmpeg 转码处理...                          │
└─────────────────────────────────────────────────────┘
            ↓ 转码完成（1 分钟后）
┌─────────────────────────────────────────────────────┐
│ ✅ 成功提示                                          │
│ "✅ AVI 已转码为 MP4，原文件已删除"                  │
│                                                     │
│ 文件列表自动刷新，显示 MP4 而不是 AVI               │
└─────────────────────────────────────────────────────┘
            ↓ 返回首页
┌─────────────────────────────────────────────────────┐
│ 首页：文件列表（已更新）                               │
│ [MP4 文件] [其他 MP4] [其他 MP4]  ← 原 AVI 变成 MP4 │
└─────────────────────────────────────────────────────┘
```

---

## 测试清单

- [ ] 在 AVI 文件上看到 ⚙️ 按钮（仅 AVI）
- [ ] 点击 ⚙️ 显示确认对话框
- [ ] 取消转码不执行任何操作
- [ ] 确认转码后，显示 ⏳ 加载状态
- [ ] 转码完成后，显示成功提示
- [ ] 原 AVI 文件已删除
- [ ] 新 MP4 文件在同位置
- [ ] 文件列表自动刷新
- [ ] 支持大文件（1GB+）
- [ ] 支持无限滚动场景
- [ ] 支持收藏功能场景

