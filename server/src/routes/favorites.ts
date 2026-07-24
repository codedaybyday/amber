import { Router } from 'express'
import { z } from 'zod'
import path from 'path'
import fs from 'fs/promises'
import { config } from '../config.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { validate } from '../middleware/validate.js'
import { getCachedFiles, safeResolveRel } from '../services/scanner.js'
import { getCachedMetadata, saveMetadata } from '../services/favorite.js'
import { getCachedPlayStats } from '../services/playback.js'

const router = Router()

// ── Schemas ──────────────────────────────────────────────────────────

const favoritesQuery = z.object({
  type: z.enum(['all', 'image', 'video']).optional().default('all'),
  mode: z.enum(['folder', 'flat']).optional().default('folder'),
  offset: z.coerce.number().int().min(0).optional().default(0),
  limit: z.coerce.number().int().min(1).max(500).optional().default(50),
  sortBy: z.enum(['name', 'size', 'date']).optional().default('name'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  dir: z.string().optional(),
})

const favoriteBody = z.object({
  path: z.string().min(1),
  isFavorite: z.boolean(),
})

// ── Helpers ──────────────────────────────────────────────────────────

function sortItems(items: any[], sortBy: any, sortOrder: any) {
  const copy = [...items]
  const multiplier = sortOrder === 'asc' ? 1 : -1
  copy.sort((a: any, b: any) => {
    let cmp = 0
    if (sortBy === 'name') cmp = a.name.localeCompare(b.name)
    else if (sortBy === 'size') cmp = (a.size || 0) - (b.size || 0)
    else if (sortBy === 'date') cmp = (a.mtime || 0) - (b.mtime || 0)
    if (cmp === 0) cmp = a.name.localeCompare(b.name)
    return multiplier * cmp
  })
  return copy
}

function isDirFavorite(normalized: any, favorites: any) {
  if (!normalized) return false
  if (favorites.has(normalized)) return true
  const parts = normalized.split('/')
  for (let i = parts.length - 1; i >= 0; i--) {
    const ancestor = parts.slice(0, i + 1).join('/')
    if (favorites.has(ancestor)) return true
  }
  return false
}

// ── GET /api/favorites ───────────────────────────────────────────────

router.get(
  '/favorites',
  validate({ query: favoritesQuery }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { type, mode, offset, limit, sortBy, sortOrder, dir: dirQuery } = req.query
    const files = await getCachedFiles()
    const metadata = await getCachedMetadata()
    const playStatsMap = await getCachedPlayStats()
    // NOTE: Express already decodes req.query, so we must NOT call decodeURIComponent again.
    const normalized = dirQuery
      ? String(dirQuery).replace(/^[/\\]+/, '').replace(/\\/g, '/')
      : ''

    let allItems = []

    if (isDirFavorite(normalized, metadata.favorites)) {
      // Browsing inside a favorited folder: return ALL items
      const directFiles = []
      const buckets = new Map()

      for (const f of files) {
        if (
          !(
            f.relativePath === normalized ||
            f.relativePath.startsWith(normalized + '/')
          )
        )
          continue
        const rest = f.relativePath.slice(normalized.length)
        const parts = rest.split('/').filter(Boolean)
        if (parts.length === 0) continue

        if (parts.length === 1 && (type === 'all' || f.type === type)) {
          directFiles.push({
            ...f,
            isDir: false,
            isFavorite: metadata!.favorites.has(f.relativePath),
            thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
            playCount: playStatsMap.get(f.relativePath)?.playCount ?? 0,
          })
        }
        if (parts.length > 1) {
          const bucket = parts[0]
          if (type !== 'all' && f.type !== type) continue
          if (!buckets.has(bucket)) buckets.set(bucket, { count: 0, sample: f })
          buckets.get(bucket).count++
        }
      }

      const folders = Array.from(buckets.entries()).map(([name, info]: any) => {
        const rel = normalized ? normalized + '/' + name : name
        const abs = safeResolveRel(rel)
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
          isFavorite: metadata!.favorites.has(rel),
        }
      })

      allItems = [...folders, ...directFiles]
    } else {
      // Filter to only individually favorited items
      const favoriteFilesMap = new Map()
      const favoriteFoldersMap = new Map()

      for (const favPath of metadata.favorites) {
        let shouldInclude = true
        if (normalized) {
          const prefix = normalized + '/'
          if (favPath === normalized) {
            shouldInclude = false
          } else if (favPath.startsWith(prefix)) {
            const rest = favPath.slice(prefix.length)
            const parts = rest.split('/')
            if (parts.length > 1) shouldInclude = false
          } else {
            shouldInclude = false
          }
        }
        if (!shouldInclude) continue

        const directFile = files.find((f: any) => f.relativePath === favPath)
        if (directFile) {
          if (type === 'all' || directFile.type === type) {
            favoriteFilesMap.set(favPath, directFile)
          }
        } else {
          const filesUnderPath = files.filter((f: any) =>
            f.relativePath.startsWith(favPath + '/')
          )
          if (filesUnderPath.length > 0) {
            if (type === 'all' || filesUnderPath.some((f: any) => f.type === type)) {
              favoriteFoldersMap.set(
                favPath,
                filesUnderPath.filter((f: any) => type === 'all' || f.type === type)
              )
            }
          }
        }
      }

      if (mode === 'flat') {
        allItems = Array.from(favoriteFilesMap.values()).map((f: any) => ({
          ...f,
          url:
            '/media/' + f.relativePath.split('/').map(encodeURIComponent).join('/'),
          isDir: false,
          isFavorite: true,
          thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
          playCount: playStatsMap.get(f.relativePath)?.playCount ?? 0,
        }))
      } else {
        const folders = Array.from(favoriteFoldersMap.entries()).map(
          ([folderPath, filesInFolder]) => {
            const abs = safeResolveRel(folderPath)
            const id = Buffer.from(abs).toString('base64')
            const sample = filesInFolder[0]
            const thumb =
              '/api/thumb?path=' + encodeURIComponent(sample.relativePath)
            return {
              id,
              name: path.basename(folderPath),
              relativePath: folderPath,
              count: filesInFolder.length,
              thumb,
              type: 'folder',
              isDir: true,
              size: filesInFolder.reduce((sum: any, f: any) => sum + (f.size || 0), 0),
              isFavorite: true,
            }
          }
        )

        const favoriteFiles = Array.from(favoriteFilesMap.values()).map((f: any) => ({
          ...f,
          url:
            '/media/' + f.relativePath.split('/').map(encodeURIComponent).join('/'),
          isDir: false,
          isFavorite: true,
          thumb: `/api/thumb?path=${encodeURIComponent(f.relativePath)}`,
          playCount: playStatsMap.get(f.relativePath)?.playCount ?? 0,
        }))

        allItems = [...folders, ...favoriteFiles]
      }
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

// ── POST /api/favorite ───────────────────────────────────────────────

router.post(
  '/favorite',
  validate({ body: favoriteBody }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { path: relativePath, isFavorite } = req.body

    const abs = safeResolveRel(String(relativePath))
    const stat = await fs.stat(abs)

    if (!stat.isFile() && !stat.isDirectory()) {
      res.status(400).json({
        error: { code: 'INVALID_PATH', message: 'path is neither a file nor directory' },
      })
    }

    const metadata = await getCachedMetadata()
    const pathKey = String(relativePath)

    if (isFavorite) {
      metadata!.favorites.add(pathKey)
    } else {
      metadata!.favorites.delete(pathKey)
    }

    await saveMetadata(metadata)

    res.json({
      ok: true,
      path: relativePath,
      isFavorite,
      message: isFavorite ? 'Added to favorites' : 'Removed from favorites',
    })
  })
)

export { router as favoritesRouter }
