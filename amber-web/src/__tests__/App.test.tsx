import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';
import { useAuthStore } from '../store/auth';

// jsdom 未实现 IntersectionObserver，Gallery 无限滚动依赖它，这里做最小 stub
globalThis.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof IntersectionObserver;

vi.mock('../store/auth', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => {
    const state = { authenticated: true, check: vi.fn(), login: vi.fn(), logout: vi.fn() };
    return sel(state);
  },
}));

describe('App', () => {
  it('已认证时渲染主界面', () => {
    render(<App />);
    expect(screen.getByText('琥珀')).toBeInTheDocument();
    expect(screen.getByText('Amber')).toBeInTheDocument();
  });
});
