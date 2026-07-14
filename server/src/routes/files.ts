import { Router } from 'express'
import { z } from 'zod'
import path from 'path'
import fs from 'fs/promises'
import { existsSync } from 'fs'
import { config } from '../config.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { validate } from '../middleware/validate.js'
import { safeResolveRel, clearFileCache } from '../services/scanner.js'
import { getCachedMetadata, saveMetadata } from '../services/favorite.js'
import { moveToTrash, ensureTrashDir } from '../services/trash.js'
import { thumbPathFor } from '../services/thumbnail.js'
import { NotFoundError, ValidationError, ConflictError } from '../utils/errors.js'

const router = Router()

// ── Schemas ──────────────────────────────────────────────────────────

const renameBody = z.object({
  path: z.string().min(1),
  newName: z
    .string()
    .min(1)
    .refine((v) => !v.includes('/') && !v.includes('\\') && v !== '.' && v !== '..', {
      message: 'newName contains invalid characters (/, \\, ., ..)',
    }),
})

const dislikeBody = z.object({
  id: z.string().optional(),
  ids: z.array(z.string()).optional(),
  path: z.string().optional(),
  paths: z.array(z.string()).optional(),
})

const flattenBody = z.object({
  dirPath: z.string().min(1),
})

// ── POST /api/rename ─────────────────────────────────────────────────

router.post(
  '/rename',
  validate({ body: renameBody }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { path: relativePath, newName } = req.body

    const oldAbs = safeResolveRel(String(relativePath))
    const oldDir = path.dirname(oldAbs)
    const newAbs = path.join(oldDir, String(newName))

    if (!newAbs.startsWith(config.mediaRoot)) {
      throw new ValidationError('invalid new path')
    }

    try {
      await fs.stat(oldAbs)
    } catch {
      throw new NotFoundError('file not found')
    }

    if (existsSync(newAbs)) {
      throw new ConflictError('target already exists')
    }

    await fs.rename(oldAbs, newAbs)
    clearFileCache()

    const newRelativePath = path
      .relative(config.mediaRoot, newAbs)
      .split(path.sep)
      .join('/')

    res.json({
      ok: true,
      oldPath: relativePath,
      newPath: newRelativePath,
      message: `Renamed to ${newName}`,
    })
  })
)

// ── POST /api/dislike ────────────────────────────────────────────────

router.post(
  '/dislike',
  validate({ body: dislikeBody }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { ids, id, paths, path: singlePath } = req.body

    const idList = ids || (id ? [id] : [])
    const pathList = paths || (singlePath ? [singlePath] : [])

    if (idList.length === 0 && pathList.length === 0) {
      throw new ValidationError('missing id(s) or path(s)')
    }

    await ensureTrashDir()

    const results: { moved: any[], failed: any[] } = { moved: [], failed: [] }
    const metadata = await getCachedMetadata()
    let metadataChanged = false

    async function processAbs(abs: any) {
      try {
        const stat = await fs.stat(abs)
        const relPath = path.relative(config.mediaRoot, abs).split(path.sep).join('/')

        if (stat.isFile()) {
          try {
            const t = thumbPathFor(abs, stat.mtimeMs)
            if (existsSync(t)) await fs.unlink(t)
          } catch (e) {
            /* ignore */
          }
        } else if (!stat.isDirectory()) {
          throw new Error('not a file or directory')
        }

        if (metadata!.favorites.has(relPath)) {
          metadata!.favorites.delete(relPath)
          metadataChanged = true
        }

        if (stat.isDirectory()) {
          const prefix = relPath + '/'
          for (const favPath of metadata.favorites) {
            if (favPath.startsWith(prefix)) {
              metadata!.favorites.delete(favPath)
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

    for (const idItem of idList) {
      try {
        const decoded = String(Buffer.from(String(idItem), 'base64'))
        if (!decoded.startsWith(config.mediaRoot)) {
          results.failed.push({ id: idItem, error: 'invalid id' })
          continue
        }
        await processAbs(decoded)
      } catch (e) {
        results.failed.push({ id: idItem, error: String(e) })
      }
    }

    for (const p of pathList) {
      try {
        const abs = safeResolveRel(String(p))
        await processAbs(abs)
      } catch (e) {
        results.failed.push({ path: p, error: String(e) })
      }
    }

    if (metadataChanged) {
      await saveMetadata(metadata)
    }

    clearFileCache()

    res.json({ ok: true, results })
  })
)

// ── POST /api/flatten-dir ────────────────────────────────────────────

router.post(
  '/flatten-dir',
  validate({ body: flattenBody }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { dirPath } = req.body

    const subdirAbs = safeResolveRel(String(dirPath))
    let stat
    try {
      stat = await fs.stat(subdirAbs)
    } catch {
      throw new NotFoundError('directory not found')
    }

    if (!stat.isDirectory()) {
      throw new ValidationError('path is not a directory')
    }

    const parentAbs = path.dirname(subdirAbs)

    async function copyContents(src: any, dst: any) {
      const entries = await fs.readdir(src, { withFileTypes: true })
      for (const entry of entries) {
        const srcPath = path.join(src, entry.name)
        const dstPath = path.join(dst, entry.name)

        if (existsSync(dstPath)) {
          console.warn(`Skipping ${entry.name}: target already exists`)
          continue
        }

        if (entry.isDirectory()) {
          await fs.mkdir(dstPath, { recursive: true })
          await copyContents(srcPath, dstPath)
        } else if (entry.isFile()) {
          await fs.copyFile(srcPath, dstPath)
        }
      }
    }

    await copyContents(subdirAbs, parentAbs)
    await fs.rm(subdirAbs, { recursive: true })
    clearFileCache()

    res.json({
      ok: true,
      message: `Successfully flattened directory ${dirPath}`,
    })
  })
)

export { router as filesRouter }
