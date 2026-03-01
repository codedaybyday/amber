import React, { useState, useCallback, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Tabs } from './Tabs'
import { FileGallery } from './FileGallery'
import Modal from '../Modal'
import { GalleryProps, MediaItem } from './types'
import { DEBUG_USE_PLACEHOLDERS } from './types'
const COL_BATCH = 8

export default function Gallery({
  items,
  tab,
  setTab,
  currentDir,
  onRemoveItem,
  onRemoveItems,
}: GalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const navigate = useNavigate()
  const location = useLocation()

  // Folder view state
  const [groupByFolder, setGroupByFolder] = useState(false)
  const [dirItems, setDirItems] = useState<MediaItem[]>([])
  const [fileOffset, setFileOffset] = useState(0)
  const [fileLimit] = useState(50)
  const [totalItems, setTotalItems] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)

  // Selection mode state
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Column layout state
  const [cols, setCols] = useState(4)
  const [visiblePerCol, setVisiblePerCol] = useState<number[]>(new Array(4).fill(COL_BATCH))

  // Responsive columns
  useEffect(() => {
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

  const effectiveDir = currentDir
  const displayItems = groupByFolder ? dirItems : effectiveDir ? dirItems : items

  // Reset visible items when cols or items change
  useEffect(() => {
    const perCol = new Array(cols).fill(COL_BATCH)
    setVisiblePerCol(perCol)
  }, [cols, displayItems.length])

  // Load items (files or folders)
  const loadItems = useCallback(async (offset = 0, append = false) => {
    if (loadingMore) return

    if (offset === 0) {
      setLoadingMore(true)
    } else {
      setLoadingMore(true)
    }

    try {
      const dirParam = effectiveDir ? `&dir=${encodeURIComponent(effectiveDir)}` : ''
      const offsetParam = `&offset=${offset}&limit=${fileLimit}`
      console.log('[loadItems] Loading items for dir:', effectiveDir, 'type:', tab, 'offset:', offset)

      // 使用统一接口
      const r = await fetch(`/api/folders?type=${encodeURIComponent(tab)}${dirParam}${offsetParam}`)
      const data = await r.json()
      console.log('[loadItems] Response:', {
        total: data.total,
        itemsCount: data.items?.length || 0,
      })

      const mappedItems: MediaItem[] = (data.items || []).map((item: any) => ({
        id: item.id,
        name: item.name,
        url: item.url,
        type: item.type,
        relativePath: item.relativePath,
        isDir: item.isDir,
        count: item.count,
        thumb: item.thumb,
        ext: item.ext,
      }))

      if (offset === 0) {
        setDirItems(mappedItems)
        setTotalItems(data.total || 0)
        setFileOffset(mappedItems.length)
        setHasMore((data.total || 0) > mappedItems.length)
      } else {
        setDirItems(prev => [...prev, ...mappedItems])
        setFileOffset(offset + mappedItems.length)
        setHasMore((offset + mappedItems.length) < (data.total || 0))
      }
    } catch (e) {
      console.error(e)
    }
    setLoadingMore(false)
  }, [effectiveDir, tab, fileLimit, loadingMore])

  useEffect(() => {
    console.log('[useEffect loadItems] Triggered with:', { groupByFolder, loadItems })
    if (!groupByFolder) return
    loadItems()
  }, [groupByFolder, loadItems])

  // Load more items
  const loadMoreItems = useCallback(() => {
    if (!hasMore || loadingMore || !groupByFolder) return
    loadItems(fileOffset, true)
  }, [hasMore, loadingMore, groupByFolder, fileOffset, loadItems])

  // Fetch files for directory (non-group mode)
  const fetchDirItems = useCallback(async (dir: string) => {
    try {
      console.log('[fetchDirItems] Fetching files for dir:', dir, 'type:', tab)
      const res = await fetch(
        `/api/files?dir=${encodeURIComponent(dir)}&limit=1000&type=${encodeURIComponent(tab)}&recursive=true`
      )
      const data = await res.json()
      console.log('[fetchDirItems] Response:', data)
      const mappedItems: MediaItem[] = (data.files || []).map((f: any) => ({
        id: f.id,
        name: f.name,
        url: f.url,
        type: f.type,
        relativePath: f.relativePath,
        isDir: false,
        ext: f.ext,
      }))
      setDirItems(mappedItems)
    } catch (e) {
      console.error(e)
    }
  }, [tab])

  useEffect(() => {
    // 在文件夹聚合模式下，由 loadItems 设置 dirItems，不需要单独调用 fetchDirItems
    if (groupByFolder) return
    if (effectiveDir) fetchDirItems(effectiveDir)
    else setDirItems([])
  }, [effectiveDir, tab, fetchDirItems, groupByFolder])

  // Check if effectiveDir is a file path
  useEffect(() => {
    if (effectiveDir && effectiveDir.includes('.')) {
      const ext = effectiveDir.split('.').pop()?.toLowerCase()
      const isFile = ext &&
        ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v'].includes(ext)
      if (isFile) {
        console.warn('[effectiveDir check] Detected file path instead of folder path:', effectiveDir)
        navigateToDir(null)
      }
    }
  }, [effectiveDir])

  // Navigation
  const navigateToDir = useCallback((dirPath: string | null) => {
    console.log('[navigateToDir] Called with dirPath:', dirPath)
    const params = new URLSearchParams(location.search)
    if (dirPath) {
      params.set('dir', dirPath)
    } else {
      params.delete('dir')
    }
    const newSearch = params.toString()
    console.log('[navigateToDir] Navigating to:', newSearch)
    navigate({ search: newSearch })
  }, [location, navigate])

  const goBack = useCallback(() => {
    if (!effectiveDir) return
    const parts = effectiveDir.split('/').filter(Boolean)
    if (parts.length === 0) {
      navigateToDir(null)
    } else {
      parts.pop()
      navigateToDir(parts.join('/') || null)
    }
  }, [effectiveDir, navigateToDir])

  // Selection handlers
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set())
    setSelectionMode(false)
  }, [])

  const deleteSelected = useCallback(async () => {
    if (!effectiveDir || selectedIds.size === 0) return
    if (!confirm(`确定删除 ${selectedIds.size} 个文件吗？（将移至回收目录）`)) return
    const ids = Array.from(selectedIds)
    try {
      const res = await fetch('/api/dislike', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      const data = await res.json()
      if (!res.ok) {
        alert('批量删除失败')
        return
      }
      setDirItems((prev) => prev.filter((it) => !ids.includes(it.id)))
      if (onRemoveItems) onRemoveItems(ids)
      clearSelection()
      loadItems()
      alert(`已删除 ${data.results?.moved?.length || ids.length} 个文件`)
    } catch (e) {
      console.error(e)
      alert('批量删除失败')
    }
  }, [effectiveDir, selectedIds, onRemoveItems, clearSelection, loadItems])

  // Column distribution and infinite scroll
  const columns: MediaItem[][] = Array.from({ length: cols }, () => [])
  const columnGlobalIndices: number[][] = Array.from({ length: cols }, () => [])
  displayItems.forEach((it, i) => {
    columns[i % cols].push(it)
    columnGlobalIndices[i % cols].push(i)
  })

  const sentinels = useRef<Array<HTMLDivElement | null>>([])
  const observerRef = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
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
  }, [cols, displayItems.length])

  useEffect(() => {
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

  const handleSentinelRef = useCallback((col: number) => (el: HTMLDivElement | null) => {
    sentinels.current[col] = el
  }, [])

  // Handle card click - support both file and folder navigation
  const handleCardClick = useCallback((index: number) => {
    console.log('[handleCardClick] Clicked index:', index, 'displayItems.length:', displayItems.length, 'item:', displayItems[index])
    const item = displayItems[index]
    if (!item) return

    if (selectionMode && effectiveDir) {
      // In selection mode, only files can be selected (not folders)
      if (!item.isDir) {
        toggleSelect(item.id)
      }
    } else {
      if (item.isDir) {
        // Navigate into folder
        navigateToDir(item.relativePath || null)
      } else {
        // Open media modal
        setSelectedIndex(index)
      }
    }
  }, [displayItems, selectionMode, effectiveDir, toggleSelect, navigateToDir])

  // Get items for modal (filter out folders)
  const modalItems = displayItems.filter(item => !item.isDir)

  // Calculate modal index based on filtered items
  const getModalIndex = useCallback((displayIndex: number): number => {
    return displayItems.slice(0, displayIndex).filter(item => !item.isDir).length
  }, [displayItems])

  // Handle modal index change (convert back to display index)
  const handleModalIndexChange = useCallback((modalIdx: number) => {
    let fileCount = 0
    for (let i = 0; i < displayItems.length; i++) {
      if (!displayItems[i].isDir) {
        if (fileCount === modalIdx) {
          setSelectedIndex(i)
          return
        }
        fileCount++
      }
    }
  }, [displayItems])

  return (
    <div>
      <Tabs
        tab={tab}
        setTab={setTab}
        groupByFolder={groupByFolder}
        onToggleGroupByFolder={() => setGroupByFolder((prev) => !prev)}
        effectiveDir={effectiveDir}
        onGoBack={goBack}
        selectionMode={selectionMode}
        onToggleSelectionMode={() => setSelectionMode((s) => !s)}
        selectedCount={selectedIds.size}
        onDeleteSelected={deleteSelected}
        onClearSelection={clearSelection}
      />

      <div style={{ marginTop: effectiveDir ? 0 : 16 }}>
        {(() => {
          console.log('[Render] State:', {
            groupByFolder,
            effectiveDir,
            displayItemsLength: displayItems.length,
            hasMore,
          })
          return null
        })()}

        <FileGallery
          columns={columns}
          columnGlobalIndices={columnGlobalIndices}
          visiblePerCol={visiblePerCol}
          selectionMode={selectionMode}
          effectiveDir={effectiveDir}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onCardClick={handleCardClick}
          onSentinelRef={handleSentinelRef}
        />

        {groupByFolder && hasMore && (
          <div style={{ textAlign: 'center', padding: '20px' }}>
            <button
              onClick={loadMoreItems}
              disabled={loadingMore}
              style={{
                padding: '10px 20px',
                background: loadingMore ? '#ccc' : '#4a90e2',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: loadingMore ? 'not-allowed' : 'pointer',
              }}
            >
              {loadingMore ? '加载中...' : '加载更多'}
            </button>
          </div>
        )}
      </div>

      {selectedIndex !== null && (
        <Modal
          items={modalItems}
          index={getModalIndex(selectedIndex)}
          onIndexChange={handleModalIndexChange}
          onClose={() => setSelectedIndex(null)}
          onRemoveItem={(id: string) => {
            setSelectedIndex(null)
            if (effectiveDir) setDirItems((prev) => prev.filter((it) => it.id !== id))
            if (onRemoveItems) onRemoveItems([id])
            else onRemoveItem(id)
            loadItems()
          }}
        />
      )}
    </div>
  )
}
