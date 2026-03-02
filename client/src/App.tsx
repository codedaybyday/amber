import React, { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import Gallery from './components/Gallery'
import { MediaItem } from './components/Gallery/types'

// 带有路由逻辑的主页面组件
function AppContent() {
  const PAGE_LIMIT = 50
  const [items, setItems] = useState<MediaItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()
  const sentinelRef = React.useRef<HTMLDivElement | null>(null)

  // 从 URL 参数中获取 type 和 dir
  const searchParams = new URLSearchParams(location.search)
  const type = (searchParams.get('type') as 'all' | 'image' | 'video') || 'all'
  const dir = searchParams.get('dir') || null

  async function fetchPage(off = 0, t = type, d = dir) {
    try {
      if (off === 0) setLoading(true)
      else setLoadingMore(true)

      // Build query string using unified /api/items endpoint
      let queryParts = [`type=${encodeURIComponent(t)}`]
      queryParts.push(`offset=${off}&limit=${PAGE_LIMIT}`)
      if (d) {
        queryParts.unshift(`dir=${encodeURIComponent(d)}`)
      }
      
      const apiUrl = `/api/items?${queryParts.join('&')}`

      const res = await fetch(apiUrl)
      const data = await res.json()
      const received: MediaItem[] = data.items || []
      setItems((prev) => {
        if (off === 0) return received
        const map = new Map(prev.map((p) => [p.id, p]))
        for (const it of received) map.set(it.id, it)
        return Array.from(map.values())
      })
      setOffset(off + received.length)
      setHasMore(data.hasMore !== false)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  // 监听路由变化
  useEffect(() => {
    setItems([])
    setOffset(0)
    setHasMore(true)
    fetchPage(0, type, dir)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, dir])

  // 无限滚动
  useEffect(() => {
    if (!sentinelRef.current) return
    if (!hasMore) return
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting && !loadingMore && !loading) {
          fetchPage(offset, type, dir)
        }
      }
    })
    io.observe(sentinelRef.current)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offset, hasMore, loadingMore, loading, type, dir])

  function handleSetType(t: 'all' | 'image' | 'video') {
    const params = new URLSearchParams(searchParams)
    if (t === 'all') {
      params.delete('type')
    } else {
      params.set('type', t)
    }
    navigate({ search: params.toString() })
  }

  return (
    <div className="app">
      <header>
        <h1>图片浏览器</h1>
      </header>
      {loading && items.length === 0 ? (
        <div className="loading">Loading…</div>
      ) : (
        <>
          <Gallery
            items={items}
            tab={type}
            setTab={handleSetType}
            currentDir={dir}
            onRemoveItem={(id: string) => {
              setItems((prev) => prev.filter((it) => it.id !== id))
            }}
            onRemoveItems={(ids: string[]) => {
              setItems((prev) => prev.filter((it) => !ids.includes(it.id)))
            }}
          />
          <div style={{ textAlign: 'center', padding: 12 }}>
            {loadingMore && <div className="loading">Loading more…</div>}
            {!hasMore && <div style={{ color: '#666' }}>No more items</div>}
            {hasMore && (
              <button onClick={() => fetchPage(offset, type, dir)} style={{ marginTop: 8 }}>
                Load more
              </button>
            )}
            <div ref={sentinelRef} style={{ height: 1 }} />
          </div>
        </>
      )}
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<AppContent />} />
      </Routes>
    </BrowserRouter>
  )
}
