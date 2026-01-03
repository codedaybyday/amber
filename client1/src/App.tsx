import React, { useEffect, useState } from 'react'
import Gallery from './components/Gallery'

type Item = {
  id: string
  name: string
  url: string
  type: 'image' | 'video'
}

export default function App() {
  const PAGE_LIMIT = 50
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [type, setType] = useState<'all' | 'image' | 'video'>('all')
  const sentinelRef = React.useRef<HTMLDivElement | null>(null)

  async function fetchPage(off = 0, t = type) {
    try {
      if (off === 0) setLoading(true)
      else setLoadingMore(true)
      const res = await fetch(`/api/files?offset=${off}&limit=${PAGE_LIMIT}${t && t !== 'all' ? `&type=${encodeURIComponent(t)}` : ''}`)
      const data = await res.json()
      const received: Item[] = data.files || []
      setItems((prev) => {
        // when off===0 and type changed, replace prev
        if (off === 0) return received
        // otherwise avoid duplicates by id
        const map = new Map(prev.map((p) => [p.id, p]))
        for (const it of received) map.set(it.id, it)
        return Array.from(map.values())
      })
      setOffset(off + received.length)
      setHasMore(off + received.length < (data.total || 0))
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  // initial load & reload when type changes
  useEffect(() => {
    setItems([])
    setOffset(0)
    setHasMore(true)
    fetchPage(0, type)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type])

  // intersection observer for infinite scroll
  useEffect(() => {
    if (!sentinelRef.current) return
    if (!hasMore) return
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting && !loadingMore && !loading) {
          fetchPage(offset, type)
        }
      }
    })
    io.observe(sentinelRef.current)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offset, hasMore, loadingMore, loading, type])

  return (
    <div className="app">
      <header>
        <h1>图片浏览器</h1>
      </header>
      {loading && items.length === 0 ? (
        <div className="loading">Loading…</div>
      ) : (
        <>
          <Gallery items={items} tab={type} setTab={(t) => setType(t)} onRemoveItem={(id: string) => { setItems((prev) => prev.filter((it) => it.id !== id)) }} onRemoveItems={(ids: string[]) => { setItems((prev) => prev.filter((it) => !ids.includes(it.id))) }} />
          <div style={{ textAlign: 'center', padding: 12 }}>
            {loadingMore && <div className="loading">Loading more…</div>}
            {!hasMore && <div style={{ color: '#666' }}>No more items</div>}
            {hasMore && (
              <button onClick={() => fetchPage(offset)} style={{ marginTop: 8 }}>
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
