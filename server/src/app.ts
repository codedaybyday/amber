import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import cookieParser from 'cookie-parser'
import { config } from './config.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFound } from './middleware/notFound.js'
import { requireAuth } from './middleware/auth.js'
import { authRouter } from './routes/auth.js'
import routes from './routes/index.js'

const app = express()

// ── Security ─────────────────────────────────────────────────────────

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginEmbedderPolicy: false,
    // 本地开发环境禁用 HTTPS 强制
    hsts: false,
    contentSecurityPolicy: false,
  })
)

app.use(
  cors({
    origin: config.corsOrigin,
    methods: ['GET', 'POST'],
  })
)

app.use(
  rateLimit({
    windowMs: config.rateLimitWindow,
    max: config.rateLimitMax,
    // 静态媒体文件不占限流配额：视频播放会产生多个 HTTP Range 请求，
    // 且媒体文件无业务逻辑，限流只会误伤播放体验。
    skip: (req) => req.path === '/media' || req.path.startsWith('/media/'),
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMIT',
        message: 'Too many requests, please try again later.',
      },
    },
  })
)

// ── Body parsing ─────────────────────────────────────────────────────

app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

// ── Routes ───────────────────────────────────────────────────────────

app.use('/api/auth', authRouter)
app.use('/api', requireAuth, routes)
app.use('/media', requireAuth, express.static(config.mediaRoot, { index: false }))
app.use(
  '/',
  express.static(config.clientRoot, { index: ['index', 'index.html'] })
)

// ── Error handling (must be last) ────────────────────────────────────

app.use(notFound)
app.use(errorHandler)

export { app }
