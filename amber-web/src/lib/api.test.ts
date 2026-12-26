import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useAuthStore } from '../store/auth';
import { apiFetch, AuthError } from './api';

describe('apiFetch', () => {
  beforeEach(() => {
    useAuthStore.setState({ authenticated: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('正常响应透传 Response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 200 })));
    const res = await apiFetch('/api/items');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('401 触发 logout 并抛 AuthError', async () => {
    const logoutSpy = vi.spyOn(useAuthStore.getState(), 'logout').mockResolvedValue(undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })));
    await expect(apiFetch('/api/items')).rejects.toBeInstanceOf(AuthError);
    expect(logoutSpy).toHaveBeenCalled();
  });
});
