import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Login from './Login';
import { useAuthStore } from '../store/auth';

describe('Login', () => {
  beforeEach(() => {
    useAuthStore.setState({ authenticated: false });
  });

  it('输入密码并提交', async () => {
    const loginSpy = vi.spyOn(useAuthStore.getState(), 'login').mockResolvedValue(undefined);
    render(<Login />);
    fireEvent.change(screen.getByPlaceholderText('请输入访问密码'), {
      target: { value: 'secret' },
    });
    fireEvent.click(screen.getByText('登录'));
    await waitFor(() => expect(loginSpy).toHaveBeenCalledWith('secret'));
  });

  it('登录失败显示错误', async () => {
    vi.spyOn(useAuthStore.getState(), 'login').mockRejectedValue(new Error('密码错误'));
    render(<Login />);
    fireEvent.change(screen.getByPlaceholderText('请输入访问密码'), { target: { value: 'x' } });
    fireEvent.click(screen.getByText('登录'));
    await waitFor(() => expect(screen.getByText('密码错误')).toBeInTheDocument());
  });
});
