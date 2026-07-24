import { Router } from 'express'
import { itemsRouter } from './items.js'
import { favoritesRouter } from './favorites.js'
import { mediaRouter } from './media.js'
import { filesRouter } from './files.js'
import { playbackRouter } from './playback.js'

const router = Router()

router.use(itemsRouter)
router.use(favoritesRouter)
router.use(mediaRouter)
router.use(filesRouter)
router.use(playbackRouter)

export default router
