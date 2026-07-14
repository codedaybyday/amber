import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { validate } from '../middleware/validate.js'
import { serveThumb } from '../services/thumbnail.js'

const router = Router()

const thumbQuery = z.object({
  path: z.string().optional(),
  p: z.string().optional(),
  id: z.string().optional(),
})

// ── GET /api/thumb ───────────────────────────────────────────────────

router.get(
  '/thumb',
  validate({ query: thumbQuery }),
  asyncHandler(async (req: any, res: any): Promise<void> => {
    await serveThumb(req, res)
  })
)

export { router as mediaRouter }
