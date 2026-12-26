import React from 'react';
import { useAuthStore } from '../store/auth';

export default function Login() {
  const login = useAuthStore(s => s.login);
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError('');
    try {
      await login(password);
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <form className="login-form" onSubmit={handleSubmit}>
        <div className="login-brand">
          <span className="login-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
              <defs>
                <linearGradient
                  id="amberLoginG"
                  x1="4"
                  y1="4"
                  x2="20"
                  y2="20"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#F7CF6A" />
                  <stop offset="1" stopColor="#D9902B" />
                </linearGradient>
              </defs>
              <rect
                x="2.5"
                y="3.5"
                width="19"
                height="17"
                rx="5.5"
                stroke="url(#amberLoginG)"
                strokeWidth="1.5"
              />
              <rect
                x="5.5"
                y="7"
                width="13"
                height="8.5"
                rx="2.5"
                fill="url(#amberLoginG)"
                fillOpacity="0.16"
              />
              <path d="M10.2 14.1 14 11.25 10.2 8.4v5.7Z" fill="url(#amberLoginG)" />
            </svg>
          </span>
          <p className="login-brand-kicker">Amber · Private Library</p>
        </div>
        <h1 className="login-title">琥珀</h1>
        <p className="login-subtitle">把珍藏的影像，安静收好</p>

        <label className="login-label" htmlFor="login-password">
          访问密码
        </label>
        <div className="login-input-wrap">
          <input
            id="login-password"
            className="login-input"
            type={showPassword ? 'text' : 'password'}
            placeholder="请输入访问密码"
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoFocus
          />
          <button
            type="button"
            className="login-toggle"
            onClick={() => setShowPassword(v => !v)}
            aria-label={showPassword ? '隐藏密码' : '显示密码'}
          >
            {showPassword ? '🙈' : '👁'}
          </button>
        </div>

        {error && <p className="login-error">{error}</p>}

        <button className="login-submit" type="submit" disabled={loading || !password}>
          {loading ? '登录中…' : '登录'}
        </button>
      </form>
    </div>
  );
}
