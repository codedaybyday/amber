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
    return <div className="app-loading">加载中…</div>;
  }
  if (authenticated === false) {
    return <Login />;
  }

  return (
    <div className="app">
      <header>
        <h1>📺 媒体浏览器</h1>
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
