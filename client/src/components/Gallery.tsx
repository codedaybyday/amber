import React, { useState } from 'react'
import Modal from './Modal'

type Item = {
  id: string
  name: string
  url: string
  type: 'image' | 'video'
}

export default function Gallery({ items, tab, setTab, onRemoveItem, onRemoveItems }: { items: Item[]; tab: 'all' | 'image' | 'video'; setTab: (t: 'all' | 'image' | 'video') => void; onRemoveItem: (id: string) => void; onRemoveItems?: (ids: string[]) => void }) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [failedThumbs, setFailedThumbs] = useState<Set<string>>(new Set())

  function markThumbFailed(id: string) {
    setFailedThumbs((prev) => new Set(prev).add(id))
  }

  // grouping / folder view
  const [groupByFolder, setGroupByFolder] = useState(false)
  const [currentDir, setCurrentDir] = useState<string | null>(null) // relative path
  type Folder = { id: string; name: string; relativePath: string; count: number; thumb?: string }
  const [folders, setFolders] = useState<Folder[]>([])
  const [foldersLoading, setFoldersLoading] = useState(false)
  const [dirItems, setDirItems] = useState<Item[]>([])
  const [expandedPreviews, setExpandedPreviews] = useState<Record<string, Item[]>>({})
  // selection / batch delete
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  function clearSelection(){ setSelectedIds(new Set()); setSelectionMode(false) }

  // columnized, left-to-right rendering
  const [cols, setCols] = useState(4)
  const COL_BATCH = 8 // how many items to reveal per "load more"
  const [visiblePerCol, setVisiblePerCol] = useState<number[]>(new Array(cols).fill(COL_BATCH))

  React.useEffect(() => {
    function onResize() {
      const w = window.innerWidth
      let c = 4
      if (w < 700) c = 2
      else if (w < 1000) c = 3
      setCols(c)
    }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // filtered items according to tab
  const filteredItems = tab === 'all' ? items : items.filter((it) => it.type === tab)
  const displayItems = currentDir ? dirItems : filteredItems

  // init visible counts when cols or display items change
  React.useEffect(() => {
    const perCol = new Array(cols).fill(COL_BATCH)
    setVisiblePerCol(perCol)
  }, [cols, displayItems.length])

  // fetch folders when in grouped mode or when dir changes
  async function loadFolders(){
    setFoldersLoading(true)
    try{
      const dirParam = currentDir ? `&dir=${encodeURIComponent(currentDir)}` : ''
      const r = await fetch(`/api/folders?type=${encodeURIComponent(tab)}${dirParam}`)
      const data = await r.json()
      setFolders(data.folders || [])
    }catch(e){ console.error(e) }
    setFoldersLoading(false)
  }

  React.useEffect(() => {
    if (!groupByFolder) return
    let cancelled = false
    loadFolders()
    return () => { cancelled = true }
  }, [groupByFolder, tab, currentDir])

  // fetch files for a directory when entering it
  async function fetchDirItems(dir: string) {
    try {
      const res = await fetch(`/api/files?dir=${encodeURIComponent(dir)}&limit=1000&type=${encodeURIComponent(tab)}`)
      const data = await res.json()
      setDirItems(data.files || [])
    } catch (e) { console.error(e) }
  }

  // expand/collapse preview for a folder
  async function expandFolderPreview(folder: Folder) {
    if (expandedPreviews[folder.relativePath]) {
      setExpandedPreviews((prev) => { const next = { ...prev }; delete next[folder.relativePath]; return next })
      return
    }
    try {
      const res = await fetch(`/api/files?dir=${encodeURIComponent(folder.relativePath)}&limit=${COL_BATCH}&type=${encodeURIComponent(tab)}`)
      const data = await res.json()
      setExpandedPreviews((prev) => ({ ...prev, [folder.relativePath]: data.files || [] }))
    } catch (e) { console.error(e) }
  }

  // batch delete (selection mode) inside a directory
  async function deleteSelected() {
    if (!currentDir || selectedIds.size === 0) return
    if (!confirm(`确定删除 ${selectedIds.size} 个文件吗？（将移至回收目录）`)) return
    const ids = Array.from(selectedIds)
    try {
      const res = await fetch('/api/dislike', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids })
      })
      const data = await res.json()
      if (!res.ok) {
        alert('批量删除失败')
        return
      }
      // remove from dirItems and notify parent
      setDirItems((prev) => prev.filter((it) => !ids.includes(it.id)))
      if (onRemoveItems) onRemoveItems(ids)
      clearSelection()
      loadFolders()
      alert(`已删除 ${data.results?.moved?.length || ids.length} 个文件`) 
    } catch (e) { console.error(e); alert('批量删除失败') }
  }

  React.useEffect(() => {
    if (currentDir) fetchDirItems(currentDir)
    else setDirItems([])
  }, [currentDir, tab])

  // distribute display items left-to-right into columns
  const columns: Item[][] = Array.from({ length: cols }, () => [])
  displayItems.forEach((it, i) => columns[i % cols].push(it))

  // refs and observers for incremental loading per column
  const sentinels = React.useRef<Array<HTMLDivElement | null>>([])
  const observerRef = React.useRef<IntersectionObserver | null>(null)

  React.useEffect(() => {
    observerRef.current = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          const idx = Number((e.target as HTMLElement).dataset.col)
          setVisiblePerCol((prev) => {
            const next = [...prev]
            next[idx] = Math.min(next[idx] + COL_BATCH, columns[idx].length)
            return next
          })
        }
      }
    }, { root: null, rootMargin: '300px' })

    return () => {
      observerRef.current?.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cols, displayItems.length])

  React.useEffect(() => {
    const obs = observerRef.current
    if (!obs) return
    sentinels.current.forEach((el) => {
      if (el) obs.observe(el)
    })
    return () => {
      sentinels.current.forEach((el) => {
        if (el) obs.unobserve(el)
      })
    }
  }, [visiblePerCol, columns])

  return (
    <div>
      {/* hide tabs while modal is open */}
      {selectedIndex === null && (
        <div>
            <div className="tabs" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
                <button className={`tab ${tab === 'all' ? 'active' : ''}`} onClick={() => { setTab('all'); setSelectedIndex(null) }}>全部</button>
                <button className={`tab ${tab === 'image' ? 'active' : ''}`} onClick={() => { setTab('image'); setSelectedIndex(null) }}>图片</button>
                <button className={`tab ${tab === 'video' ? 'active' : ''}`} onClick={() => { setTab('video'); setSelectedIndex(null) }}>视频</button>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button onClick={() => { setGroupByFolder((s) => !s); setCurrentDir(null) }}>{groupByFolder ? '按文件显示' : '按文件夹聚合'}</button>
            </div>
            </div>
            {currentDir && (
              <div className="opration">
                <button onClick={() => {
                  const parts = currentDir.split('/').filter(Boolean)
                  if (parts.length <= 1) setCurrentDir(null)
                  else {
                    parts.pop()
                    setCurrentDir(parts.join('/'))
                  }
                }}>返回</button>
                <button onClick={() => setSelectionMode((s) => !s)}>{selectionMode ? '取消选择' : '选择'}</button>
                {selectionMode && (
                  <>
                    <button disabled={selectedIds.size === 0} onClick={() => deleteSelected()}>删除所选 ({selectedIds.size})</button>
                    <button onClick={() => { setSelectedIds(new Set()) }}>全不选</button>
                  </>
                )}
              </div>
            )}
        </div>
      )}

      {groupByFolder && !currentDir ? (
        // folder aggregation view
        <div className="gallery gallery-cols">
          {(() => {
            const folderCols: Folder[][] = Array.from({ length: cols }, () => [])
            folders.forEach((f, i) => folderCols[i % cols].push(f))
            return folderCols.map((col, ci) => (
              <div key={ci} className="gallery-col">
                {col.map((folder) => (
                  <div key={folder.id} className="card folder-card">
                    <div className="media-wrap" onClick={() => setCurrentDir(folder.relativePath)} style={{ cursor: 'pointer' }}>
                      {folder.thumb ? <img src={folder.thumb} alt={folder.name} /> : <div style={{ height: 120, background: '#eee' }} />}
                      <div className="name">{folder.name}</div>
                      <div style={{ position: 'absolute', left: 8, bottom: 8, background: 'rgba(0,0,0,0.5)', color: '#fff', padding: '2px 6px', borderRadius: 6 }}>{folder.count}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                      <button onClick={(e) => { e.stopPropagation(); expandFolderPreview(folder) }}>{expandedPreviews[folder.relativePath] ? '收起' : '展开'}</button>
                      <button onClick={(e) => { e.stopPropagation(); setCurrentDir(folder.relativePath) }}>进入目录</button>
                    </div>
                    {expandedPreviews[folder.relativePath] && (
                      <div className="folder-preview" style={{ marginTop: 8 }}>
                        {expandedPreviews[folder.relativePath].map((it) => {
                          const rel = (it as any).relativePath || it.name
                          const thumbUrl = `/api/thumb?path=${encodeURIComponent(rel)}`
                          return <img key={it.id} src={thumbUrl} alt={it.name} style={{ width: '100%', maxHeight: 80, objectFit: 'cover', marginTop: 6 }} />
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))
          })()}
        </div>
      ) : (
        <div className="gallery gallery-cols">
          {columns.map((col, ci) => (
            <div key={ci} className="gallery-col">
              {col.slice(0, visiblePerCol[ci] || 0).map((it, idx) => {
                const rel = (it as any).relativePath || it.name
                const thumbUrl = `/api/thumb?path=${encodeURIComponent(rel)}`
                // compute index in filtered array to open modal properly
                const flatIndex = displayItems.findIndex((f) => f.id === it.id)
                return (
                  <div key={it.id} className="card" onClick={() => { if (selectionMode && currentDir) toggleSelect(it.id); else setSelectedIndex(flatIndex) }} style={{ position: 'relative' }}>
                    {selectionMode && currentDir && (
                      <label style={{ position: 'absolute', left: 8, top: 8, zIndex: 12 }}>
                        <input type="checkbox" checked={selectedIds.has(it.id)} onChange={(e) => { e.stopPropagation(); toggleSelect(it.id) }} />
                      </label>
                    )}
                    <div className="media-wrap">
                      {failedThumbs.has(it.id) && it.type === 'video' ? (
                        <div className="video-thumb">
                          <video src={it.url} muted preload="metadata" />
                          <div className="play-overlay">▶</div>
                        </div>
                      ) : (
                        <img src={thumbUrl} alt={it.name} loading="lazy" onError={() => markThumbFailed(it.id)} />
                      )}
                    </div>
                    <div className="name">{it.name}</div>
                  </div>
                )
              })}
              {/* sentinel to load more items for this column */}
              <div
                data-col={ci}
                ref={(el) => (sentinels.current[ci] = el)}
                style={{ height: 10 }}
              />
            </div>
          ))}
        </div>

      )}

      {selectedIndex !== null && (
        <Modal
          items={displayItems}
          index={selectedIndex}
          onIndexChange={(i: number) => setSelectedIndex(i)}
          onClose={() => setSelectedIndex(null)}
          onRemoveItem={(id: string) => {
            setSelectedIndex(null)
            if (currentDir) setDirItems((prev) => prev.filter((it) => it.id !== id))
            if (onRemoveItems) onRemoveItems([id])
            else onRemoveItem(id)
            loadFolders()
          }}
        />
      )}
    </div>
  )
}
