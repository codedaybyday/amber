import React from 'react'
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import Gallery from './components/Gallery'
import { ToastContainer } from './components/Toast/ToastContainer'
import { ConfirmDialog } from './components/Toast/ConfirmDialog'

// 带有路由逻辑的主页面组件
function AppContent() {
  const navigate = useNavigate()
  const location = useLocation()

  // 从 URL 参数中获取 type 和 dir
  const searchParams = new URLSearchParams(location.search)
  const type = (searchParams.get('type') as 'all' | 'image' | 'video' | 'favorite') || 'all'
  const dir = searchParams.get('dir') || null

  function handleSetType(t: 'all' | 'image' | 'video' | 'favorite') {
    const params = new URLSearchParams(searchParams)
    if (t === 'all') {
      params.delete('type')
    } else {
      params.set('type', t)
    }
    // 切换到收藏 tab 时保留 dir 参数，以支持在收藏文件夹中导航
    // 不删除 dir 参数 - 允许在收藏 tab 中进行目录导航
    navigate({ search: params.toString() })
  }

  return (
    <div className="app">
      <header>
        <h1>📺 媒体浏览器</h1>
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
  )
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
  )
}
