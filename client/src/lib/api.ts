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
