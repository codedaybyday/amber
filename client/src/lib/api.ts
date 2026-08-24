import { useAuthStore } from '../store/auth'

export class AuthError extends Error {
  constructor() {
    super('unauthorized')
    this.name = 'AuthError'
  }
}

export async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init)
  if (res.status === 401) {
    void useAuthStore.getState().logout()
    throw new AuthError()
  }
  return res
}

const v2 = true;
// TODO: 后面要做两个 api 版本的兼容，目前先收敛一下 
export const API = {
  auth: {
    login: v2 ? '/auth/login' : '/api/auth/login',
    logout: v2 ? '/auth/logout' : '/api/auth/logout',
    check: v2 ? '/auth/check' : '/api/auth/check',
  },
  items: v2 ? '/items' : '/api/items',
  favorites: v2 ? '/favorites' : '/api/favorites',
  thumb: v2 ? '/media/thumb' : '/api/thumb'
};
