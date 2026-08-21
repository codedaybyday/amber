// server/src/middleware/auth.ts
import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { config } from '../config.js'

export const AUTH_COOKIE = 'tv_token'

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[AUTH_COOKIE] as string | undefined
  if (!token) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: '未登录' } })
    return
  }
  try {
    jwt.verify(token, config.sessionSecret)
    next()
  } catch {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: '登录已过期' } })
  }
}
