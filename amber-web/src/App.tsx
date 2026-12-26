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
    return <div className="app-loading">正在整理媒体库…</div>;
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
              <rect
                x="2.5"
                y="3.5"
                width="19"
                height="17"
                rx="5"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <rect
                x="5.5"
                y="7"
                width="13"
                height="8.5"
                rx="2.5"
                fill="currentColor"
                fillOpacity="0.12"
              />
              <path d="M10 14.2 14 11.2 10 8.2v6Z" fill="currentColor" />
            </svg>
          </span>
          <span className="brand-name">
            <span className="brand-name-zh">琥珀</span>
            <span className="brand-name-en">Amber</span>
          </span>
          <span className="brand-tag">私人媒体库</span>
        </div>
        <button className="logout-button" onClick={() => logout()}>
          登出
        </button>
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
