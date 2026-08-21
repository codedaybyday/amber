// server/src/middleware/auth.test.ts
import { describe, it, expect, vi } from 'vitest'
import jwt from 'jsonwebtoken'

vi.mock('../config.js', () => ({
  config: { sessionSecret: 'test-secret' },
}))

import { requireAuth } from './auth.js'

function mockRes() {
  return { status: vi.fn().mockReturnThis(), json: vi.fn() } as any
}

describe('requireAuth', () => {
  it('无 token 返回 401', () => {
    const res = mockRes()
    const next = vi.fn()
    requireAuth({ cookies: {} } as any, res, next)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'UNAUTHORIZED', message: expect.any(String) },
    })
    expect(next).not.toHaveBeenCalled()
  })

  it('无效 token 返回 401', () => {
    const res = mockRes()
    const next = vi.fn()
    requireAuth({ cookies: { tv_token: 'bad.token' } } as any, res, next)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'UNAUTHORIZED', message: expect.any(String) },
    })
    expect(next).not.toHaveBeenCalled()
  })

  it('有效 token 调用 next', () => {
    const token = jwt.sign({}, 'test-secret')
    const res = mockRes()
    const next = vi.fn()
    requireAuth({ cookies: { tv_token: token } } as any, res, next)
    expect(next).toHaveBeenCalled()
    expect(res.status).not.toHaveBeenCalled()
  })
})
