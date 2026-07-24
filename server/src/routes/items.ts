import { Router } from 'express'
import { z } from 'zod'
import path from 'path'
import { config } from '../config.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { validate } from '../middleware/validate.js'
import { getCachedFiles } from '../services/scanner.js'
import { getCachedPlayStats } from '../services/playback.js'

const router = Router()

// ── Shared query schema ──────────────────────────────────────────────
const listQuery = z.object({
  type: z.enum(['all', 'image', 'video']).optional().default('all'),
  dir: z.string().optional(),
  offset: z.coerce.number().int().min(0).optional().default(0),
  limit: z.coerce.number().int().min(1).max(500).optional().default(50),
  sortBy: z.enum(['name', 'size', 'date']).optional().default('name'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  mode: z.enum(['folder', 'flat']).optional().default('folder'),
  recursive: z.string().optional(),
})

// ── Helpers ──────────────────────────────────────────────────────────

/** @param {Array<object>} items */
function sortItems(items: any[], sortBy: any, sortOrder: any) {
  const copy = [...items]
  const multiplier = sortOrder === 'asc' ? 1 : -1

  copy.sort((a: any, b: any) => {
    let cmp = 0
    if (sortBy === 'name') cmp = a.name.localeCompare(b.name)
    else if (sortBy === 'size') cmp = (a.size || 0) - (b.size || 0)
    else if (sortBy === 'date') cmp = (a.mtime || 0) - (b.mtime || 0)  // Already updated fallback below

    // Secondary sort by name for stability
    if (cmp === 0) cmp = a.name.localeCompare(b.name)
    return multiplier * cmp
  })

  return copy
}

/** Add `thumb`, `isDir: false`, and `playCount` to a flat file object */
function mapFile(f: any, playStatsMap: Map<string, any>) {
  return {
    ...f,
    isDir: false,
    thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
    playCount: playStatsMap.get(f.relativePath)?.playCount ?? 0,
  }
}

// ── GET /api/items (unified) ─────────────────────────────────────────

router.get(
  '/items',
  validate({ query: listQuery }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { type, dir: dirQuery, offset, limit, sortBy, sortOrder, mode } = req.query
    const files = await getCachedFiles()
    const playStatsMap = await getCachedPlayStats()
    // NOTE: Express already decodes req.query, so we must NOT call decodeURIComponent again.
    const normalized = dirQuery
      ? String(dirQuery).replace(/^[/\\]+/, '').replace(/\\/g, '/')
      : ''

    let allItems = []

    if (mode === 'flat') {
      allItems = files
        .filter((f: any) => {
          if (type === 'image' || type === 'video') {
            if (f.type !== type) return false
          }
          if (normalized) {
            return f.relativePath === normalized || f.relativePath.startsWith(normalized + '/')
          }
          return true
        })
        .map((f: any) => mapFile(f, playStatsMap))
    } else {
      const directFiles = []
      const buckets = new Map()

      for (const f of files) {
        if (normalized) {
          if (!(f.relativePath === normalized || f.relativePath.startsWith(normalized + '/')))
            continue
          const rest = f.relativePath.slice(normalized.length)
          const parts = rest.split('/').filter(Boolean)
          if (parts.length === 0) continue

          if (parts.length === 1 && (type === 'all' || f.type === type)) {
            directFiles.push(mapFile(f, playStatsMap))
          }
          if (parts.length > 1) {
            const bucket = parts[0]
            if (type !== 'all' && f.type !== type) continue
            if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
            buckets.get(bucket).count++
          }
        } else {
          const parts = f.relativePath.split('/').filter(Boolean)
          if (parts.length === 0) continue
          if (parts.length === 1 && (type === 'all' || f.type === type)) {
            directFiles.push(mapFile(f, playStatsMap))
          }
          if (parts.length > 1) {
            const bucket = parts[0]
            if (type !== 'all' && f.type !== type) continue
            if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
            buckets.get(bucket).count++
          }
        }
      }

      const folders = Array.from(buckets.entries()).map(([name, info]: any) => {
        const rel = normalized ? normalized + '/' + name : name
        const abs = path.join(config.mediaRoot, rel)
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
        }
      })

      allItems = [...folders, ...directFiles]
    }

    allItems = sortItems(allItems, sortBy, sortOrder)
    const paginated = allItems.slice(offset, offset + limit)
    const hasMore = offset + paginated.length < allItems.length

    res.json({
      items: paginated,
      total: allItems.length,
      offset,
      limit,
      hasMore,
    })
  })
)

// ── GET /api/files (legacy) ──────────────────────────────────────────

router.get(
  '/files',
  validate({ query: listQuery }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { type, dir: dirQuery, offset, limit, recursive } = req.query
    let files = await getCachedFiles()

    if (dirQuery) {
      // NOTE: Express already decodes req.query, so we must NOT call decodeURIComponent again.
      const normalized = String(dirQuery).replace(/^[/\\]+/, '').replace(/\\/g, '/')
      if (normalized) {
        const prefix = normalized + '/'
        if (recursive !== 'false') {
          files = files.filter(
            (f) => f.relativePath === normalized || f.relativePath.startsWith(prefix)
          )
        } else {
          files = files.filter((f: any) => {
            if (!f.relativePath.startsWith(prefix)) return false
            const rest = f.relativePath.slice(prefix.length)
            const parts = rest.split('/').filter(Boolean)
            return parts.length === 1
          })
        }
      }
    }

    if (type === 'image' || type === 'video') {
      files = files.filter((f: any) => f.type === type)
    }

    const slice = files.slice(offset, offset + limit)
    res.json({ root: config.mediaRoot, total: files.length, offset, limit, files: slice })
  })
)

// ── GET /api/folders (legacy) ────────────────────────────────────────

router.get(
  '/folders',
  validate({ query: listQuery }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { type, dir: dirQuery, offset, limit } = req.query
    const files = await getCachedFiles()
    // NOTE: Express already decodes req.query, so we must NOT call decodeURIComponent again.
    const normalized = dirQuery
      ? String(dirQuery).replace(/^[/\\]+/, '').replace(/\\/g, '/')
      : ''

    const directFiles = []
    const buckets = new Map()

    for (const f of files) {
      if (normalized) {
        if (
          !(f.relativePath === normalized || f.relativePath.startsWith(normalized + '/'))
        )
          continue
        const rest = f.relativePath.slice(normalized.length)
        const parts = rest.split('/').filter(Boolean)
        if (parts.length === 0) continue

        if (parts.length === 1 && (type === 'all' || f.type === type)) {
          directFiles.push({ ...f, isDir: false })
        }
        if (parts.length > 1) {
          const bucket = parts[0]
          if (type !== 'all' && f.type !== type) continue
          if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
          buckets.get(bucket).count++
        }
      } else {
        const parts = f.relativePath.split('/').filter(Boolean)
        if (parts.length === 0) continue
        if (parts.length === 1 && (type === 'all' || f.type === type)) {
          directFiles.push({ ...f, isDir: false })
        }
        if (parts.length > 1) {
          const bucket = parts[0]
          if (type !== 'all' && f.type !== type) continue
          if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
          buckets.get(bucket).count++
        }
      }
    }

    const folders = Array.from(buckets.entries()).map(([name, info]: any) => {
      const rel = normalized ? normalized + '/' + name : name
      const abs = path.join(config.mediaRoot, rel)
      const id = Buffer.from(abs).toString('base64')
      const thumb = '/api/thumb?path=' + encodeURIComponent(info.sample.relativePath)
      return { id, name, relativePath: rel, count: info.count, thumb, type: 'folder', isDir: true }
    })

    const allItems = [...folders, ...directFiles]
    const paginated = allItems.slice(offset, offset + limit)

    res.json({
      dir: normalized,
      items: paginated,
      total: allItems.length,
      offset,
      limit,
    })
  })
)

export { router as itemsRouter }
