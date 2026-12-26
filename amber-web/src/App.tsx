import React from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import Gallery from './components/Gallery';
import Login from './components/Login';
import { useAuthStore } from './store/auth';
import { ToastContainer } from './components/Toast/ToastContainer';
import { ConfirmDialog } from './components/Toast/ConfirmDialog';

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const authenticated = useAuthStore(s => s.authenticated);
  const check = useAuthStore(s => s.check);
  const logout = useAuthStore(s => s.logout);

  React.useEffect(() => {
    check();
  }, [check]);

  const searchParams = new URLSearchParams(location.search);
  const type = (searchParams.get('type') as 'all' | 'image' | 'video' | 'favorite') || 'all';
  const dir = searchParams.get('dir') || null;

  function handleSetType(t: 'all' | 'image' | 'video' | 'favorite') {
    const params = new URLSearchParams(searchParams);
    if (t === 'all') params.delete('type');
    else params.set('type', t);
    navigate({ search: params.toString() });
  }

  if (authenticated === null) {
    return (
      <div className="app-loading">
        <div className="app-loading-inner">
          <span className="app-loading-mark" aria-hidden="true">
            ✦
          </span>
          <span>正在整理媒体库…</span>
        </div>
      </div>
    );
  }
  if (authenticated === false) {
    return <Login />;
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand" aria-label="琥珀 Amber">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
              <defs>
                <linearGradient
                  id="amberMarkG"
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
                stroke="url(#amberMarkG)"
                strokeWidth="1.5"
              />
              <rect
                x="5.5"
                y="7"
                width="13"
                height="8.5"
                rx="2.5"
                fill="url(#amberMarkG)"
                fillOpacity="0.16"
              />
              <path d="M10.2 14.1 14 11.25 10.2 8.4v5.7Z" fill="url(#amberMarkG)" />
            </svg>
          </span>
          <div className="brand-name-wrap">
            <span className="brand-name">
              <span className="brand-name-zh">琥珀</span>
              <span className="brand-name-en">Amber</span>
            </span>
            <span className="brand-tag">私人媒体库</span>
          </div>
        </div>
        <div className="app-header-actions">
          <button className="logout-button" onClick={() => logout()} title="退出登录">
            <span className="logout-button-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
            </span>
            <span className="logout-button-text">登出</span>
          </button>
        </div>
      </header>
      <Gallery
        items={[]}
        tab={type}
        setTab={handleSetType}
        currentDir={dir}
        onRemoveItem={() => {}}
        onRemoveItems={() => {}}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter basename="/">
      <ToastContainer />
      <ConfirmDialog />
      <Routes>
        <Route path="*" element={<AppContent />} />
      </Routes>
    </BrowserRouter>
  );
}
