import { create } from 'zustand'

interface AuthState {
  authenticated: boolean | null
  check: () => Promise<void>
  login: (password: string) => Promise<void>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  authenticated: null,

  check: async () => {
    try {
      const res = await fetch('/api/auth/check')
      const data = (await res.json()) as { authenticated: boolean }
      set({ authenticated: data.authenticated === true })
    } catch {
      set({ authenticated: false })
    }
  },

  login: async (password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: { code?: string } }
      throw new Error(data?.error?.code === 'INVALID_PASSWORD' ? '密码错误' : '登录失败')
    }
    set({ authenticated: true })
  },

  logout: async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
    set({ authenticated: false })
  },
}))
