import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { validate } from '../middleware/validate.js'
import {
  getCachedPlayStats,
  getOrCreateStats,
  savePlayStats,
} from '../services/playback.js'
import { safeResolveRel } from '../services/scanner.js'

const router = Router()

// ── Schemas ────────────────────────────────────────────────────────────

const startBody = z.object({
  path: z.string().min(1),
})

const tickBody = z.object({
  path: z.string().min(1),
  second: z.number().int().min(0),
})

const statsQuery = z.object({
  path: z.string().min(1),
})

// ── POST /api/playback/start ───────────────────────────────────────────
// Called once when a video begins playing. Increments play count.

router.post(
  '/playback/start',
  validate({ body: startBody }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { path: relativePath } = req.body

    // Validate path safety (will throw if path escapes MEDIA_ROOT)
    safeResolveRel(String(relativePath))

    const stats = await getOrCreateStats(String(relativePath))
    stats.playCount += 1

    await savePlayStats(await getCachedPlayStats())

    res.json({ ok: true, playCount: stats.playCount })
  })
)

// ── POST /api/playback/tick ────────────────────────────────────────────
// Called periodically during playback. Records watch position for the
// heatmap at 1-second granularity.

router.post(
  '/playback/tick',
  validate({ body: tickBody }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { path: relativePath, second } = req.body

    // Validate path safety
    safeResolveRel(String(relativePath))

    const stats = await getOrCreateStats(String(relativePath))

    // Expand heatmap array if needed
    if (second >= stats.heatmap.length) {
      const oldLen = stats.heatmap.length
      stats.heatmap.length = second + 1
      // Fill new slots with 0
      for (let i = oldLen; i <= second; i++) {
        stats.heatmap[i] = 0
      }
    }

    stats.heatmap[second] += 1

    // Save periodically (debounce by not awaiting every write — last write
    // wins, which is fine for a heatmap counter)
    await savePlayStats(await getCachedPlayStats())

    res.json({ ok: true })
  })
)

// ── GET /api/playback/stats ────────────────────────────────────────────
// Returns play count and heatmap for a given video.

router.get(
  '/playback/stats',
  validate({ query: statsQuery }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    const { path: relativePath } = req.query

    // Validate path safety
    safeResolveRel(String(relativePath))

    const allStats = await getCachedPlayStats()
    const stats = allStats.get(String(relativePath))

    if (!stats) {
      res.json({ playCount: 0, heatmap: null })
      return
    }

    res.json({
      playCount: stats.playCount,
      heatmap: stats.heatmap.length > 0 ? stats.heatmap : null,
    })
  })
)

export { router as playbackRouter }
