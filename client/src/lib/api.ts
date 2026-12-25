import { useAuthStore } from '../store/auth';

export class AuthError extends Error {
  constructor() {
    super('unauthorized');
    this.name = 'AuthError';
  }
}

export async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (res.status === 401) {
    void useAuthStore.getState().logout();
    throw new AuthError();
  }
  return res;
}

const v2 = true;
// TODO: 后面要做两个 api 版本的兼容，目前先收敛一下
export const API = {
  auth: {
    login: v2 ? '/api/auth/login' : '/api/auth/login',
    logout: v2 ? '/api/auth/logout' : '/api/auth/logout',
    check: v2 ? '/api/auth/check' : '/api/auth/check',
  },
  list: v2 ? '/api/list' : '/api/items',
  favorites: {
    add: v2 ? '/api/favorites' : '/api/favorite',
    list: v2 ? '/api/list/favorites' : '/api/favorite',
  },
  thumb: v2 ? '/api/media/thumb' : '/api/thumb',
  listItem: {
    rename: v2 ? '/api/list-item/rename' : '/api/rename',
    dislike: v2 ? '/api/list-item/dislike' : '/api/dislike',
    flattenDir: v2 ? '/api/list-item/flatten-dir' : '/api/flatten-dir',
  },
};
