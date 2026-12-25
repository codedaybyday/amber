import { create } from 'zustand';
import { API } from '../lib/api';

interface AuthState {
  authenticated: boolean | null;
  check: () => Promise<void>;
  login: (password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>(set => ({
  authenticated: null,

  check: async () => {
    try {
      const res = await fetch(API.auth.check);
      const data = (await res.json()) as { authenticated: boolean };
      set({ authenticated: data.authenticated === true });
    } catch {
      set({ authenticated: false });
    }
  },

  login: async (password: string) => {
    const res = await fetch(API.auth.login, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: { code?: string } };
      throw new Error(data?.error?.code === 'INVALID_PASSWORD' ? '密码错误' : '登录失败');
    }
    set({ authenticated: true });
  },

  logout: async () => {
    // 立即置为未登录（同步），先切回登录页/卸载 Gallery，再异步清 cookie；
    // 避免 401 后 UI 停留在首页、无限滚动持续打请求
    set({ authenticated: false });
    await fetch(API.auth.logout, { method: 'POST' }).catch(() => {});
  },
}));
