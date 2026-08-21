// server/src/routes/auth.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import jwt from 'jsonwebtoken'
import express from 'express'
import cookieParser from 'cookie-parser'
import request from 'supertest'
import type { SuperTest, Test } from 'supertest'

vi.mock('../config.js', () => ({
  config: { accessPassword: 'secret123', sessionSecret: 'test-secret' },
}))

import { authRouter } from './auth.js'

let app: express.Express
let client: SuperTest<Test>

beforeEach(() => {
  app = express()
  app.use(express.json())
  app.use(cookieParser())
  app.use('/api/auth', authRouter)
  client = request(app) as unknown as SuperTest<Test>
})

describe('POST /api/auth/login', () => {
  it('密码正确返回 ok 并设置 tv_token cookie', async () => {
    const res = await client.post('/api/auth/login').send({ password: 'secret123' })
    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
    const rawCookie = res.headers['set-cookie']
    const cookieStr = Array.isArray(rawCookie) ? rawCookie.join('; ') : rawCookie
    expect(cookieStr).toContain('HttpOnly')
    expect(cookieStr).toContain('SameSite=Lax')
    expect(cookieStr).toContain('Path=/')
    expect(cookieStr).not.toContain('Max-Age')
    expect(cookieStr).not.toContain('Expires')
  })

  it('密码错误返回 401', async () => {
    const res = await client.post('/api/auth/login').send({ password: 'wrong' })
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('INVALID_PASSWORD')
  })
})

describe('GET /api/auth/check', () => {
  it('无 cookie 返回 authenticated=false', async () => {
    const res = await client.get('/api/auth/check')
    expect(res.body.authenticated).toBe(false)
  })

  it('有有效 cookie 返回 authenticated=true', async () => {
    const token = jwt.sign({}, 'test-secret')
    const res = await client.get('/api/auth/check').set('Cookie', `tv_token=${token}`)
    expect(res.body.authenticated).toBe(true)
  })
})
