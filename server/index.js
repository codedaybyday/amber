import express from "express";
import path from "path";
import fs from "fs/promises";
import { existsSync, constants as fsConstants } from "fs";
import { fileURLToPath } from 'url';
import cors from "cors";
import crypto from 'crypto';
import sharp from 'sharp';
import ffmpegStatic from 'ffmpeg-static';
import { execFile } from 'child_process';

// Ensure ffmpeg binary is executable and provide fallback to system ffmpeg
let FFMPEG_PATH = ffmpegStatic || null
async function ensureFfmpeg() {
  // Try bundled ffmpeg-static first
  if (FFMPEG_PATH && typeof FFMPEG_PATH === 'string' && FFMPEG_PATH.length > 0) {
    try {
      // Check if file exists and is executable
      await fs.access(FFMPEG_PATH, fsConstants.F_OK)
      // Try to ensure it's executable
      try {
        await fs.chmod(FFMPEG_PATH, 0o755)
      } catch (e) {
        // Ignore chmod errors, file might already be executable or on read-only filesystem
      }
      console.log('[ffmpeg] Using bundled ffmpeg:', FFMPEG_PATH)
      return FFMPEG_PATH
    } catch (e) {
      console.warn('[ffmpeg] Bundled ffmpeg not accessible:', String(e))
      FFMPEG_PATH = null
    }
  }
  
  // Try system ffmpeg via 'which'
  return new Promise((resolve, reject) => {
    execFile('which', ['ffmpeg'], (err, stdout, stderr) => {
      if (!err) {
        const p = String(stdout || '').trim()
        if (p && p.length > 0) {
          console.log('[ffmpeg] Using system ffmpeg:', p)
          FFMPEG_PATH = p
          return resolve(FFMPEG_PATH)
        }
      }
      const errMsg = stderr || String(err) || 'ffmpeg not found'
      reject(new Error(`FFmpeg binary not available: ${errMsg}`))
    })
  })
}

// Use ESM top-level; node >= 18 recommended
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_ROOT = path.join(__dirname, '../client/dist/');

// Configuration from environment variables
const MEDIA_ROOT = process.env.MEDIA_ROOT || '/Users/liubeijing/Downloads/v';
const MEDIA_TRASH = process.env.MEDIA_TRASH || path.join(__dirname, '.trash');
const PORT = process.env.PORT || 4000;

// Validate configuration
if (!MEDIA_ROOT) {
  console.error('❌ Error: MEDIA_ROOT is not set. Please set it in .env or MEDIA_ROOT environment variable.');
  process.exit(1);
}

const app = express();
app.use(cors());

const imageExts = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".svg"]);
const videoExts = new Set([".mp4", ".mkv", ".webm", ".mov", ".avi", ".m4v"]);

async function scanDir(dir, base = dir) {
  let results = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  // fs.readdir 的返回顺序在不同操作系统上可能不同
  // 但这不影响，因为后来都要排序
  for (const ent of entries) {
    const absolute = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      const nested = await scanDir(absolute, base);
      results = results.concat(nested);
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      const rel = path.relative(base, absolute);
      // Normalize to use forward slashes consistently across platforms
      const normalizedRel = rel.split(path.sep).join('/');
      const type = imageExts.has(ext) ? "image" : videoExts.has(ext) ? "video" : "other";
      if (type === "other" || normalizedRel.includes('扫码')) continue; // skip non-media
      // Encode each path segment so slashes remain
      const urlPath = "/media/" + normalizedRel.split('/').map(encodeURIComponent).join('/');
      // Get file size and modification time
      const stat = await fs.stat(absolute);
      results.push({
        id: Buffer.from(absolute).toString('base64'),
        name: ent.name,
        relativePath: normalizedRel,
        url: urlPath,
        type,
        ext,
        size: stat.size,
        mtime: stat.mtimeMs,
      });
    }
  }
  return results;
}

// Simple in-memory cache to avoid scanning on every request
let cachedFiles = null;
let cacheAt = 0;
const CACHE_TTL = 30 * 1000; // 30s

async function getCachedFiles() {
  const now = Date.now();
  if (!cachedFiles || now - cacheAt > CACHE_TTL) {
    cachedFiles = await scanDir(MEDIA_ROOT);
    cachedFiles.sort((a, b) => a.name.localeCompare(b.name));
    cacheAt = now;
  }
  return cachedFiles;
}

// Paginated files endpoint: accepts ?offset=0&limit=50 and optional ?dir=<relative/path>
app.get('/api/files', async (req, res) => {
  try {
    const offset = Math.max(0, parseInt(req.query.offset) || 0);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 50, 1), 500);
    const type = String(req.query.type || 'all') // 'image' | 'video' | 'all'
    const dirQuery = req.query.dir ? String(req.query.dir) : null
    const recursive = req.query.recursive !== 'false' // default true

    console.log('[/api/files] Request:', { offset, limit, type, dirQuery, recursive })

    let files = await getCachedFiles();

    // If dir provided, restrict files to those under that relative path
    if (dirQuery) {
      const decoded = decodeURIComponent(dirQuery)
      // Remove leading slashes and normalize
      const normalized = decoded.replace(/^[/\\]+/, '').replace(/\\/g, '/')
      if (normalized) {
        const prefix = normalized + '/'
        if (recursive) {
          files = files.filter((f) => f.relativePath === normalized || f.relativePath.startsWith(prefix))
        } else {
          // Only get files directly in the current directory (non-recursive)
          files = files.filter((f) => {
            if (!f.relativePath.startsWith(prefix)) return false
            const rest = f.relativePath.slice(prefix.length)
            const parts = rest.split('/').filter(Boolean)
            return parts.length === 1 // Only files, no subdirectories
          })
        }
      }
    }

    if (type === 'image' || type === 'video') {
      files = files.filter((f) => f.type === type)
    }

    const slice = files.slice(offset, offset + limit);
    res.json({ root: MEDIA_ROOT, total: files.length, offset, limit, files: slice });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read media directory', details: String(err) });
  }
});

// Folder aggregation endpoint: returns unified structure with folders and files
app.get('/api/folders', async (req, res) => {
  try {
    const dirQuery = req.query.dir ? String(req.query.dir) : ''
    const type = String(req.query.type || 'all')
    const offset = Math.max(0, parseInt(req.query.offset) || 0)
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 50, 1), 500)
    const files = await getCachedFiles();
    const normalized = dirQuery ? decodeURIComponent(dirQuery).replace(/^[/\\]+/, '').replace(/\\/g, '/') : ''

    console.log('[/api/folders] Request:', { dirQuery, normalized, type, offset, limit })

    // 收集直接文件和子文件夹
    const directFiles = []
    const buckets = new Map() // map folderName => { count, sample }

    for (const f of files) {
      if (normalized) {
        if (!(f.relativePath === normalized || f.relativePath.startsWith(normalized + '/'))) continue
        const rest = f.relativePath.slice(normalized.length)
        const parts = rest.split('/').filter(Boolean)
        if (parts.length === 0) continue
        // 直接文件
        if (parts.length === 1 && (type === 'all' || f.type === type)) {
          directFiles.push({
            ...f,
            isDir: false,
          })
        }
        // 子文件夹
        if (parts.length > 1) {
          const bucket = parts[0]
          if (type !== 'all' && f.type !== type) continue
          if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
          buckets.get(bucket).count++
        }
      } else {
        const parts = f.relativePath.split('/').filter(Boolean)
        if (parts.length === 0) continue
        // 直接文件
        if (parts.length === 1 && (type === 'all' || f.type === type)) {
          directFiles.push({
            ...f,
            isDir: false,
          })
        }
        // 子文件夹
        if (parts.length > 1) {
          const bucket = parts[0]
          if (type !== 'all' && f.type !== type) continue
          if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
          buckets.get(bucket).count++
        }
      }
    }

    // 构建文件夹列表（也转换为文件格式）
    const folders = Array.from(buckets.entries()).map(([name, info]) => {
      const rel = normalized ? normalized + '/' + name : name
      const abs = path.join(MEDIA_ROOT, rel)
      const id = Buffer.from(abs).toString('base64')
      const thumb = '/api/thumb?path=' + encodeURIComponent(info.sample.relativePath)
      return {
        id,
        name,
        relativePath: rel,
        count: info.count,
        thumb,
        type: 'folder',
        isDir: true,
      }
    })

    // 合并文件夹和文件，文件夹在前
    const allItems = [
      ...folders,
      ...directFiles
    ]

    // 分页
    const paginatedItems = allItems.slice(offset, offset + limit)

    console.log('[/api/folders] Response:', {
      dir: normalized,
      offset,
      limit,
      totalItems: allItems.length,
      returnedItems: paginatedItems.length,
      folderCount: folders.length,
      fileCount: directFiles.length,
    })

    res.json({
      dir: normalized,
      items: paginatedItems,
      total: allItems.length,
      offset,
      limit,
    })
  } catch (err) {
    console.error('folders error', err)
    res.status(500).json({ error: 'failed to list folders', details: String(err) })
  }
});

// Unified items endpoint: returns mixed folders and files with pagination
// mode: 'folder' (default) - returns folders + direct files in directory
// mode: 'flat' - returns all files flattened (no folders, recursive)
app.get('/api/items', async (req, res) => {
  try {
    const dirQuery = req.query.dir ? String(req.query.dir) : ''
    const type = String(req.query.type || 'all')
    const mode = String(req.query.mode || 'folder') // 'folder' or 'flat'
    const offset = Math.max(0, parseInt(req.query.offset) || 0)
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 50, 1), 500)
    const sortBy = String(req.query.sortBy || 'name') // 'name', 'size', 'date'
    const sortOrder = String(req.query.sortOrder || 'asc') // 'asc', 'desc'
    const files = await getCachedFiles();
    const normalized = dirQuery ? decodeURIComponent(dirQuery).replace(/^[/\\]+/, '').replace(/\\/g, '/') : ''

    console.log('[/api/items] Request:', { dirQuery, normalized, type, mode, offset, limit, sortBy, sortOrder })

    let allItems = []

    if (mode === 'flat') {
      // 文件模式：返回所有文件（平铺，无文件夹）
      allItems = files
        .filter((f) => {
          // 按类型过滤
          if (type === 'image' || type === 'video') {
            if (f.type !== type) return false
          }
          // 按目录过滤（如果提供了 dir 参数）
          if (normalized) {
            return f.relativePath === normalized || f.relativePath.startsWith(normalized + '/')
          }
          return true
        })
        .map((f) => ({
          ...f,
          isDir: false,
          thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
        }))
    } else {
      // 文件夹聚合模式：返回文件夹 + 直接文件
      const directFiles = []
      const buckets = new Map() // map folderName => { count, sample }

      for (const f of files) {
        if (normalized) {
          if (!(f.relativePath === normalized || f.relativePath.startsWith(normalized + '/'))) continue
          const rest = f.relativePath.slice(normalized.length)
          const parts = rest.split('/').filter(Boolean)
          if (parts.length === 0) continue
          // 直接文件
          if (parts.length === 1 && (type === 'all' || f.type === type)) {
            directFiles.push({
              ...f,
              isDir: false,
              thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
            })
          }
          // 子文件夹
          if (parts.length > 1) {
            const bucket = parts[0]
            if (type !== 'all' && f.type !== type) continue
            if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
            buckets.get(bucket).count++
          }
        } else {
          const parts = f.relativePath.split('/').filter(Boolean)
          if (parts.length === 0) continue
          // 直接文件
          if (parts.length === 1 && (type === 'all' || f.type === type)) {
            directFiles.push({
              ...f,
              isDir: false,
              thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
            })
          }
          // 子文件夹
          if (parts.length > 1) {
            const bucket = parts[0]
            if (type !== 'all' && f.type !== type) continue
            if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
            buckets.get(bucket).count++
          }
        }
      }

      // 构建文件夹列表，并计算文件夹总大小
      const folders = Array.from(buckets.entries()).map(([name, info]) => {
        const rel = normalized ? normalized + '/' + name : name
        const abs = path.join(MEDIA_ROOT, rel)
        const id = Buffer.from(abs).toString('base64')
        const thumb = '/api/thumb?path=' + encodeURIComponent(info.sample.relativePath)
        
        // 计算文件夹总大小：统计该文件夹下所有文件的大小
        let totalSize = 0
        const prefix = rel + '/'
        for (const f of files) {
          if (f.relativePath === rel || f.relativePath.startsWith(prefix)) {
            totalSize += f.size || 0
          }
        }
        
        return {
          id,
          name,
          relativePath: rel,
          count: info.count,
          thumb,
          type: 'folder',
          isDir: true,
          size: totalSize,
        }
      })

      // 合并文件夹和文件，文件夹在前
      allItems = [
        ...folders,
        ...directFiles
      ]
    }

    // 排序函数（使用稳定排序键确保分页一致性）
    function sortItems(items) {
      const itemsCopy = [...items]
      const multiplier = sortOrder === 'asc' ? 1 : -1

      itemsCopy.sort((a, b) => {
        let cmp = 0
        
        // Primary sort key
        if (sortBy === 'name') {
          cmp = a.name.localeCompare(b.name)
        } else if (sortBy === 'size') {
          cmp = (a.size || 0) - (b.size || 0)
          // If sizes are equal, use name as secondary sort key for stability
          if (cmp === 0) {
            cmp = a.name.localeCompare(b.name)
          }
        } else if (sortBy === 'date') {
          cmp = (a.mtime || 0) - (b.mtime || 0)
          // If dates are equal, use name as secondary sort key for stability
          if (cmp === 0) {
            cmp = a.name.localeCompare(b.name)
          }
        }
        
        return multiplier * cmp
      })

      return itemsCopy
    }

    // 应用排序
    allItems = sortItems(allItems)

    // 分页
    const paginatedItems = allItems.slice(offset, offset + limit)
    const hasMore = offset + paginatedItems.length < allItems.length

    console.log('[/api/items] Response:', {
      mode,
      dir: normalized,
      offset,
      limit,
      sortBy,
      sortOrder,
      totalItems: allItems.length,
      returnedItems: paginatedItems.length,
      hasMore,
    })

    res.json({
      items: paginatedItems,
      total: allItems.length,
      offset,
      limit,
      hasMore,
    })
  } catch (err) {
    console.error('items error', err)
    res.status(500).json({ error: 'failed to list items', details: String(err) })
  }
});

// Thumbnails: generate cached JPEG thumbnails for images and videos
const THUMB_DIR = path.join(__dirname, '.thumbs');
(async () => { try { await fs.mkdir(THUMB_DIR, { recursive: true }) } catch (e) {} })();

function safeResolveRel(rel) {
  if (!rel || typeof rel !== 'string') throw new Error('missing path')
  // decode and normalize to avoid traversal
  const decoded = decodeURIComponent(rel)
  const abs = path.normalize(path.join(MEDIA_ROOT, decoded))
  if (!abs.startsWith(MEDIA_ROOT)) throw new Error('invalid path')
  return abs
}

function thumbPathFor(absPath, mtimeMs) {
  const h = crypto.createHash('sha1').update(absPath + '|' + String(mtimeMs)).digest('hex')
  return path.join(THUMB_DIR, h + '.jpg')
}

async function generateImageThumb(absPath, outPath) {
  await sharp(absPath).resize({ width: 640 }).jpeg({ quality: 80 }).toFile(outPath)
}

async function generateVideoThumb(absPath, outPath) {
  let ff
  try {
    ff = await ensureFfmpeg()
  } catch (e) {
    throw new Error(`ffmpeg binary not available: ${String(e)}`)
  }
  
  if (!ff || typeof ff !== 'string') {
    throw new Error('ffmpeg binary not available or invalid path')
  }
  
  return new Promise((resolve, reject) => {
    // seek to ~1s, extract single frame, scale to 640 width, overwrite
    const args = [
      '-ss', '00:00:01',
      '-i', absPath,
      '-frames:v', '1',
      '-q:v', '2',
      '-vf', 'scale=640:-1',
      '-y',
      outPath
    ]
    execFile(ff, args, { windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        const errMsg = stderr || String(err)
        return reject(new Error(`ffmpeg error: ${errMsg}`))
      }
      resolve()
    })
  })
}

app.get('/api/thumb', async (req, res) => {
  try {
    const rel = req.query.path || req.query.p || req.query.id
    if (!rel) return res.status(400).json({ error: 'missing path parameter' })
    const abs = safeResolveRel(String(rel))
    // check file exists and type
    const stat = await fs.stat(abs)
    if (!stat.isFile()) return res.status(404).json({ error: 'not a file' })

    const thumbP = thumbPathFor(abs, stat.mtimeMs)
    if (existsSync(thumbP)) {
      res.setHeader('Cache-Control', 'public, max-age=86400')
      return res.sendFile(thumbP)
    }

    const ext = path.extname(abs).toLowerCase()
    if (imageExts.has(ext)) {
      await generateImageThumb(abs, thumbP)
    } else if (videoExts.has(ext)) {
      await generateVideoThumb(abs, thumbP)
    } else {
      return res.status(400).json({ error: 'unsupported file type' })
    }

    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.sendFile(thumbP)
  } catch (err) {
    console.error('thumb error', err)
    res.status(500).json({ error: 'thumb generation failed', details: String(err) })
  }
});

// JSON body parser for API requests
app.use(express.json());

// Trash directory for soft-deleted ("disliked") files
(async () => { try { await fs.mkdir(MEDIA_TRASH, { recursive: true }) } catch (e) {} })();

async function moveToTrash(absPath) {
  const rel = path.relative(MEDIA_ROOT, absPath);
  const dest = path.join(MEDIA_TRASH, rel);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  let finalDest = dest;
  if (existsSync(finalDest)) {
    const ts = Date.now();
    const ext = path.extname(finalDest);
    finalDest = finalDest.replace(new RegExp(`${ext}$`), `.${ts}${ext}`);
  }
  try {
    await fs.rename(absPath, finalDest);
  } catch (err) {
    // cross-device fallback
    if (err && err.code === 'EXDEV') {
      const stat = await fs.stat(absPath);
      if (stat.isDirectory()) {
        // For directories, recursively copy all contents
        await fs.cp(absPath, finalDest, { recursive: true });
        await fs.rm(absPath, { recursive: true });
      } else {
        // For files, use copyFile
        await fs.copyFile(absPath, finalDest);
        await fs.unlink(absPath);
      }
    } else {
      throw err;
    }
  }
  return finalDest;
}

// Rename endpoint: rename a file or directory
// Accepts { path, newName } where path is relative path, newName is the new filename/dirname
app.post('/api/rename', async (req, res) => {
  try {
    const { path: relativePath, newName } = req.body
    
    if (!relativePath || !newName) {
      return res.status(400).json({ error: 'missing path or newName' })
    }
    
    // Prevent directory traversal
    if (newName.includes('/') || newName.includes('\\') || newName === '.' || newName === '..') {
      return res.status(400).json({ error: 'invalid newName' })
    }
    
    const oldAbs = safeResolveRel(String(relativePath))
    const oldDir = path.dirname(oldAbs)
    const newAbs = path.join(oldDir, String(newName))
    
    // Prevent renaming to a path outside MEDIA_ROOT
    if (!newAbs.startsWith(MEDIA_ROOT)) {
      return res.status(400).json({ error: 'invalid new path' })
    }
    
    // Check if source exists
    const stat = await fs.stat(oldAbs)
    
    // Check if target already exists
    if (existsSync(newAbs)) {
      return res.status(400).json({ error: 'target already exists' })
    }
    
    // Perform rename
    await fs.rename(oldAbs, newAbs)
    
    // Clear cache
    cachedFiles = null
    cacheAt = 0
    
    const newRelativePath = path.relative(MEDIA_ROOT, newAbs).split(path.sep).join('/')
    
    res.json({
      ok: true,
      oldPath: relativePath,
      newPath: newRelativePath,
      message: `Renamed to ${newName}`,
    })
  } catch (err) {
    console.error('rename error', err)
    if (err.code === 'ENOENT') {
      res.status(404).json({ error: 'file not found', details: String(err) })
    } else if (err.code === 'EEXIST') {
      res.status(400).json({ error: 'target already exists', details: String(err) })
    } else {
      res.status(500).json({ error: 'rename failed', details: String(err) })
    }
  }
});

// Soft-delete endpoint: move file(s) to MEDIA_TRASH and remove thumbnail
// Accepts { id } or { path } for single, or { ids: [...], paths: [...] } for batch
app.post('/api/dislike', async (req, res) => {
  try {
    const body = req.body || {}
    const ids = Array.isArray(body.ids) ? body.ids : body.id ? [body.id] : []
    const paths = Array.isArray(body.paths) ? body.paths : body.path ? [body.path] : []

    if (ids.length === 0 && paths.length === 0) return res.status(400).json({ error: 'missing id(s) or path(s)' })

    const results = { moved: [], failed: [] }
    const metadata = await getCachedMetadata()
    let metadataChanged = false

    // helper to process a single abs path (supports both files and directories)
    async function processAbs(abs) {
      try {
        const stat = await fs.stat(abs)
        const relPath = path.relative(MEDIA_ROOT, abs).split(path.sep).join('/')
        
        // Handle both files and directories
        if (stat.isFile()) {
          // Remove thumbnail for files
          try {
            const t = thumbPathFor(abs, stat.mtimeMs)
            if (existsSync(t)) await fs.unlink(t)
          } catch (e) {}
        } else if (!stat.isDirectory()) {
          throw new Error('not a file or directory')
        }
        
        // Remove from favorites if it exists
        if (metadata.favorites.has(relPath)) {
          metadata.favorites.delete(relPath)
          metadataChanged = true
        }
        
        // Also remove any favorites that are children of this directory
        if (stat.isDirectory()) {
          const prefix = relPath + '/'
          for (const favPath of metadata.favorites) {
            if (favPath.startsWith(prefix)) {
              metadata.favorites.delete(favPath)
              metadataChanged = true
            }
          }
        }
        
        const dest = await moveToTrash(abs)
        results.moved.push({ abs, dest })
      } catch (e) {
        results.failed.push({ abs, error: String(e) })
      }
    }

    // process ids
    for (const id of ids) {
      try {
        const decoded = String(Buffer.from(String(id), 'base64'))
        if (!decoded.startsWith(MEDIA_ROOT)) {
          results.failed.push({ id, error: 'invalid id' })
          continue
        }
        await processAbs(decoded)
      } catch (e) {
        results.failed.push({ id, error: String(e) })
      }
    }

    // process paths (relative paths)
    for (const p of paths) {
      try {
        const abs = safeResolveRel(String(p))
        await processAbs(abs)
      } catch (e) {
        results.failed.push({ path: p, error: String(e) })
      }
    }

    // Save metadata if changed
    if (metadataChanged) {
      await saveMetadata(metadata)
    }

    // invalidate cache so subsequent /api/files won't return these
    cachedFiles = null
    cacheAt = 0

    res.json({ ok: true, results })
  } catch (err) {
    console.error('dislike error', err)
    res.status(500).json({ error: 'dislike failed', details: String(err) })
  }
});

// Flatten directory endpoint: moves all files from a subdirectory to parent and deletes the empty directory
// Accepts { dirPath } where dirPath is the relative path of the directory to flatten
app.post('/api/flatten-dir', async (req, res) => {
  try {
    const { dirPath } = req.body
    
    if (!dirPath) {
      return res.status(400).json({ error: 'missing dirPath' })
    }
    
    // Resolve and validate the subdirectory path
    const subdirAbs = safeResolveRel(String(dirPath))
    const stat = await fs.stat(subdirAbs)
    
    if (!stat.isDirectory()) {
      return res.status(400).json({ error: 'path is not a directory' })
    }
    
    // Get the parent directory
    const parentAbs = path.dirname(subdirAbs)
    
    // Recursively copy all files/subdirectories from subdirectory to parent
    async function copyContents(src, dst) {
      const entries = await fs.readdir(src, { withFileTypes: true })
      for (const entry of entries) {
        const srcPath = path.join(src, entry.name)
        const dstPath = path.join(dst, entry.name)
        
        // Skip if target already exists
        if (existsSync(dstPath)) {
          console.warn(`Skipping ${entry.name}: target already exists`)
          continue
        }
        
        if (entry.isDirectory()) {
          // Create subdirectory in parent
          await fs.mkdir(dstPath, { recursive: true })
          // Recursively copy contents
          await copyContents(srcPath, dstPath)
        } else if (entry.isFile()) {
          // Copy file to parent
          await fs.copyFile(srcPath, dstPath)
        }
      }
    }
    
    // Move all contents from subdirectory to parent
    await copyContents(subdirAbs, parentAbs)
    
    // Remove the now-empty subdirectory (and any empty subdirectories inside it)
    await fs.rm(subdirAbs, { recursive: true })
    
    // Invalidate cache
    cachedFiles = null
    cacheAt = 0
    
    res.json({
      ok: true,
      message: `Successfully flattened directory ${dirPath}`,
    })
  } catch (err) {
    console.error('flatten-dir error', err)
    if (err.code === 'ENOENT') {
      res.status(404).json({ error: 'directory not found', details: String(err) })
    } else if (err.code === 'ENOTDIR') {
      res.status(400).json({ error: 'path is not a directory', details: String(err) })
    } else {
      res.status(500).json({ error: 'flatten-dir failed', details: String(err) })
    }
  }
});

// Metadata storage for favorites (stored in .metadata file in server directory)
const METADATA_FILE = path.join(__dirname, '.metadata.json');

async function loadMetadata() {
  try {
    if (existsSync(METADATA_FILE)) {
      const content = await fs.readFile(METADATA_FILE, 'utf-8')
      return JSON.parse(content)
    }
  } catch (e) {
    console.warn('Failed to load metadata:', e.message)
  }
  return { favorites: new Set() }
}

async function saveMetadata(metadata) {
  try {
    // Convert Set to Array for JSON serialization
    const data = {
      favorites: Array.from(metadata.favorites)
    }
    await fs.writeFile(METADATA_FILE, JSON.stringify(data, null, 2))
  } catch (e) {
    console.error('Failed to save metadata:', e.message)
  }
}

// Cache metadata in memory
let cachedMetadata = null

async function getCachedMetadata() {
  if (!cachedMetadata) {
    const data = await loadMetadata()
    cachedMetadata = {
      favorites: new Set(data.favorites || [])
    }
  }
  return cachedMetadata
}

// Favorite endpoint: mark/unmark file or folder as favorite
// Accepts { path, isFavorite } where path is relative path, isFavorite is boolean
app.post('/api/favorite', async (req, res) => {
  try {
    const { path: relativePath, isFavorite } = req.body
    
    if (!relativePath) {
      return res.status(400).json({ error: 'missing path' })
    }
    
    const abs = safeResolveRel(String(relativePath))
    const stat = await fs.stat(abs)
    
    // Support both files and directories
    if (!stat.isFile() && !stat.isDirectory()) {
      return res.status(400).json({ error: 'path is neither a file nor directory' })
    }
    
    const metadata = await getCachedMetadata()
    const pathKey = String(relativePath)
    
    if (isFavorite) {
      metadata.favorites.add(pathKey)
    } else {
      metadata.favorites.delete(pathKey)
    }
    
    await saveMetadata(metadata)
    
    res.json({
      ok: true,
      path: relativePath,
      isFavorite,
      message: isFavorite ? 'Added to favorites' : 'Removed from favorites'
    })
  } catch (err) {
    console.error('favorite error', err)
    if (err.code === 'ENOENT') {
      res.status(404).json({ error: 'path not found', details: String(err) })
    } else {
      res.status(500).json({ error: 'favorite operation failed', details: String(err) })
    }
  }
});

// Get favorites endpoint: returns all favorited files and folders
// Accepts query params: type (all/image/video), mode (folder/flat), offset, limit, sortBy, sortOrder, dir (optional)
app.get('/api/favorites', async (req, res) => {
  try {
    const type = String(req.query.type || 'all')
    const mode = String(req.query.mode || 'folder')
    const offset = Math.max(0, parseInt(req.query.offset) || 0)
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 50, 1), 500)
    const sortBy = String(req.query.sortBy || 'name')
    const sortOrder = String(req.query.sortOrder || 'asc')
    const dirQuery = req.query.dir ? String(req.query.dir) : null
    const normalized = dirQuery ? decodeURIComponent(dirQuery).replace(/^[/\\]+/, '').replace(/\\/g, '/') : ''
    
    const files = await getCachedFiles()
    const metadata = await getCachedMetadata()
    
    console.log('[/api/favorites] Request:', { type, mode, offset, limit, sortBy, sortOrder, dirQuery, normalized })

    let allItems = []

    // Check if current directory or any ancestor is favorited
    // If so, return ALL items within that directory (favoriting a folder
    // implies interest in its entire contents, not just individually favorited items)
    let dirIsFavorite = false
    if (normalized) {
      if (metadata.favorites.has(normalized)) {
        dirIsFavorite = true
      } else {
        const parts = normalized.split('/')
        for (let i = parts.length - 1; i >= 0; i--) {
          const ancestor = parts.slice(0, i + 1).join('/')
          if (metadata.favorites.has(ancestor)) {
            dirIsFavorite = true
            break
          }
        }
      }
    }

    if (dirIsFavorite) {
      // Browsing inside a favorited folder: return ALL items within the directory
      const directFiles = []
      const buckets = new Map()

      for (const f of files) {
        if (!(f.relativePath === normalized || f.relativePath.startsWith(normalized + '/'))) continue
        const rest = f.relativePath.slice(normalized.length)
        const parts = rest.split('/').filter(Boolean)
        if (parts.length === 0) continue

        // Direct files
        if (parts.length === 1 && (type === 'all' || f.type === type)) {
          directFiles.push({
            ...f,
            isDir: false,
            isFavorite: metadata.favorites.has(f.relativePath),
            thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
          })
        }

        // Sub folders
        if (parts.length > 1) {
          const bucket = parts[0]
          if (type !== 'all' && f.type !== type) continue
          if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
          buckets.get(bucket).count++
        }
      }

      // Build folder items
      const folders = Array.from(buckets.entries()).map(([name, info]) => {
        const rel = normalized ? normalized + '/' + name : name
        const abs = path.join(MEDIA_ROOT, rel)
        const id = Buffer.from(abs).toString('base64')
        const thumb = '/api/thumb?path=' + encodeURIComponent(info.sample.relativePath)

        let totalSize = 0
        const prefix = rel + '/'
        for (const f of files) {
          if (f.relativePath === rel || f.relativePath.startsWith(prefix)) {
            totalSize += f.size || 0
          }
        }

        return {
          id,
          name,
          relativePath: rel,
          count: info.count,
          thumb,
          type: 'folder',
          isDir: true,
          size: totalSize,
          isFavorite: metadata.favorites.has(rel),
        }
      })

      allItems = [...folders, ...directFiles]
    } else {
      // No favorited directory context: filter to only individually favorited items
      // Filter files and folders to only favorites
      const favoriteFilesMap = new Map()
      const favoriteFoldersMap = new Map()

    for (const favPath of metadata.favorites) {
      // If dir is specified, filter to only items within that directory
      let shouldInclude = true
      if (normalized) {
        // Include if:
        // 1. The favorite is a file directly in this directory (favPath === normalized || favPath.startsWith(normalized + '/'))
        // 2. The favorite is a folder directly in this directory
        const prefix = normalized + '/'
        
        // Check if this favorite is directly in the specified directory
        if (favPath === normalized) {
          // This is the directory itself, skip
          shouldInclude = false
        } else if (favPath.startsWith(prefix)) {
          // This is a file/folder within the directory
          // Only include if it's a direct child (no nested slashes)
          const rest = favPath.slice(prefix.length)
          const parts = rest.split('/')
          // Only include direct children
          if (parts.length > 1) {
            shouldInclude = false
          }
        } else {
          shouldInclude = false
        }
      }
      
      if (!shouldInclude) continue
      
      // Check if this favorite path exists and is a file or folder
      let isFile = false
      let isFolder = false
      let fileObj = null
      
      // 1. Direct file match
      const directFile = files.find((f) => f.relativePath === favPath)
      if (directFile) {
        isFile = true
        fileObj = directFile
      } else {
        // 2. Check if it's a folder by looking for files under it
        const filesUnderPath = files.filter((f) => {
          return f.relativePath.startsWith(favPath + '/')
        })
        if (filesUnderPath.length > 0) {
          isFolder = true
          // For folders, we'll use the matching files
          if (type === 'all' || filesUnderPath.some((f) => f.type === type)) {
            favoriteFoldersMap.set(favPath, filesUnderPath.filter((f) => type === 'all' || f.type === type))
          }
        }
      }
      
      // Add direct files to favoriteFilesMap if type matches
      if (isFile && fileObj) {
        if (type === 'all' || fileObj.type === type) {
          favoriteFilesMap.set(favPath, fileObj)
        }
      }
    }
    
    // Build items based on mode
    if (mode === 'flat') {
      // Flat mode: all favorite files
      allItems = Array.from(favoriteFilesMap.values()).map((f) => {
        const urlPath = "/media/" + f.relativePath.split('/').map(encodeURIComponent).join('/')
        return {
          ...f,
          url: urlPath,
          isDir: false,
          isFavorite: true,
          thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
        }
      })
    } else {
      // Folder mode: favorite folders + favorite files
      const folders = Array.from(favoriteFoldersMap.entries()).map(([folderPath, filesInFolder]) => {
        const abs = safeResolveRel(folderPath)
        const id = Buffer.from(abs).toString('base64')
        const sample = filesInFolder[0]
        const thumb = '/api/thumb?path=' + encodeURIComponent(sample.relativePath)
        
        return {
          id,
          name: path.basename(folderPath),
          relativePath: folderPath,
          count: filesInFolder.length,
          thumb,
          type: 'folder',
          isDir: true,
          size: filesInFolder.reduce((sum, f) => sum + (f.size || 0), 0),
          isFavorite: true
        }
      })
      
      const favoriteFiles = Array.from(favoriteFilesMap.values()).map((f) => {
        const urlPath = "/media/" + f.relativePath.split('/').map(encodeURIComponent).join('/')
        return {
          ...f,
          url: urlPath,
          isDir: false,
          isFavorite: true,
          thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
        }
      })
      
      allItems = [...folders, ...favoriteFiles]
    }
    } // end else (non-favorited directory context)

    // Sort items
    function sortItems(items) {
      const itemsCopy = [...items]
      const multiplier = sortOrder === 'asc' ? 1 : -1
      
      itemsCopy.sort((a, b) => {
        let cmp = 0
        
        if (sortBy === 'name') {
          cmp = a.name.localeCompare(b.name)
        } else if (sortBy === 'size') {
          cmp = (a.size || 0) - (b.size || 0)
          if (cmp === 0) {
            cmp = a.name.localeCompare(b.name)
          }
        } else if (sortBy === 'date') {
          cmp = (a.mtime || 0) - (b.mtime || 0)
          if (cmp === 0) {
            cmp = a.name.localeCompare(b.name)
          }
        }
        
        return multiplier * cmp
      })
      
      return itemsCopy
    }
    
    allItems = sortItems(allItems)
    
    // Paginate
    const paginatedItems = allItems.slice(offset, offset + limit)
    const hasMore = offset + paginatedItems.length < allItems.length
    
    console.log('[/api/favorites] Response:', {
      mode,
      offset,
      limit,
      totalItems: allItems.length,
      returnedItems: paginatedItems.length,
      hasMore,
    })
    
    res.json({
      items: paginatedItems,
      total: allItems.length,
      offset,
      limit,
      hasMore,
    })
  } catch (err) {
    console.error('favorites error', err)
    res.status(500).json({ error: 'failed to list favorites', details: String(err) })
  }
});

// Serve static media
console.log(CLIENT_ROOT);
app.use('/', express.static(CLIENT_ROOT, { index: ['index', 'index.html'] }));
app.use('/media', express.static(MEDIA_ROOT, { index: false }));

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════╗
║       📺 TV Server Started ✨              ║
╠════════════════════════════════════════════╣
║ 🌐 Server URL:  http://localhost:${PORT}
║ 📁 Media Root:  ${MEDIA_ROOT}
║ 🗑️  Trash Dir:   ${MEDIA_TRASH}
║ 🚀 Ready to serve media files!            ║
╚════════════════════════════════════════════╝
  `);
});
