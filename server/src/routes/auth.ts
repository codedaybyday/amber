// server/src/routes/auth.ts
import { Router } from 'express'
import { timingSafeEqual } from 'crypto'
import { z } from 'zod'
import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { validate } from '../middleware/validate.js'
import { AUTH_COOKIE } from '../middleware/auth.js'

const router = Router()

const loginBody = z.object({ password: z.string().min(1) })

function passwordMatches(input: string, expected: string): boolean {
  const a = Buffer.from(input)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

// POST /login
router.post(
  '/login',
  validate({ body: loginBody }),
  asyncHandler(async (req, res) => {
    const { password } = req.body as { password: string }
    if (!passwordMatches(password, config.accessPassword)) {
      res.status(401).json({ error: { code: 'INVALID_PASSWORD', message: '密码错误' } })
      return
    }
    const token = jwt.sign({}, config.sessionSecret)
    res.cookie(AUTH_COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/' })
    res.json({ ok: true })
  })
)

// POST /logout
router.post('/logout', (req, res) => {
  res.clearCookie(AUTH_COOKIE, { path: '/' })
  res.json({ ok: true })
})

// GET /check
router.get('/check', (req, res) => {
  const token = req.cookies?.[AUTH_COOKIE] as string | undefined
  let authenticated = false
  if (token) {
    try {
      jwt.verify(token, config.sessionSecret)
      authenticated = true
    } catch {
      authenticated = false
    }
  }
  res.json({ authenticated })
})

export { router as authRouter }
