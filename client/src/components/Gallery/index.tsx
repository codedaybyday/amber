import React, { useState, useCallback, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Tabs } from './Tabs'
import { FolderGallery } from './FolderGallery'
import { FileGallery } from './FileGallery'
import Modal from '../Modal'
import { GalleryProps, Item, Folder } from './types'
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
  const [folders, setFolders] = useState<Folder[]>([])
  const [foldersLoading, setFoldersLoading] = useState(false)
  const [dirItems, setDirItems] = useState<Item[]>([])
  const [expandedPreviews, setExpandedPreviews] = useState<Record<string, Item[]>>({})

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
  const displayItems = groupByFolder ? [] : effectiveDir ? dirItems : items

  // Reset visible items when cols or items change
  useEffect(() => {
    const perCol = new Array(cols).fill(COL_BATCH)
    setVisiblePerCol(perCol)
  }, [cols, displayItems.length])

  // Load folders
  const loadFolders = useCallback(async () => {
    setFoldersLoading(true)
    try {
      const dirParam = effectiveDir ? `&dir=${encodeURIComponent(effectiveDir)}` : ''
      console.log('[loadFolders] Loading folders for dir:', effectiveDir, 'type:', tab)
      const r = await fetch(`/api/folders?type=${encodeURIComponent(tab)}${dirParam}`)
      const data = await r.json()
      console.log('[loadFolders] Response:', data)
      setFolders(data.folders || [])
    } catch (e) {
      console.error(e)
    }
    setFoldersLoading(false)
  }, [effectiveDir, tab])

  useEffect(() => {
    console.log('[useEffect loadFolders] Triggered with:', { groupByFolder, loadFolders })
    if (!groupByFolder) return
    loadFolders()
  }, [groupByFolder, loadFolders])

  // Fetch files for directory
  const fetchDirItems = useCallback(async (dir: string) => {
    try {
      console.log('[fetchDirItems] Fetching files for dir:', dir, 'type:', tab)
      const res = await fetch(
        `/api/files?dir=${encodeURIComponent(dir)}&limit=1000&type=${encodeURIComponent(tab)}&recursive=false`
      )
      const data = await res.json()
      console.log('[fetchDirItems] Response:', data)
      setDirItems(data.files || [])
    } catch (e) {
      console.error(e)
    }
  }, [tab])

  useEffect(() => {
    if (effectiveDir) fetchDirItems(effectiveDir)
    else setDirItems([])
  }, [effectiveDir, tab, fetchDirItems])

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

  // Expand/collapse folder preview
  const expandFolderPreview = useCallback(async (folder: Folder) => {
    if (expandedPreviews[folder.relativePath]) {
      setExpandedPreviews((prev) => {
        const next = { ...prev }
        delete next[folder.relativePath]
        return next
      })
      return
    }
    try {
      const res = await fetch(
        `/api/files?dir=${encodeURIComponent(folder.relativePath)}&limit=${COL_BATCH}&type=${encodeURIComponent(tab)}&recursive=false`
      )
      const data = await res.json()
      setExpandedPreviews((prev) => ({
        ...prev,
        [folder.relativePath]: data.files || [],
      }))
    } catch (e) {
      console.error(e)
    }
  }, [expandedPreviews, tab])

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
      loadFolders()
      alert(`已删除 ${data.results?.moved?.length || ids.length} 个文件`)
    } catch (e) {
      console.error(e)
      alert('批量删除失败')
    }
  }, [effectiveDir, selectedIds, onRemoveItems, clearSelection, loadFolders])

  // Column distribution and infinite scroll
  const columns: Item[][] = Array.from({ length: cols }, () => [])
  displayItems.forEach((it, i) => columns[i % cols].push(it))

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

  const handleCardClick = useCallback((index: number) => {
    if (selectionMode && effectiveDir) {
      const item = displayItems[index]
      if (item) toggleSelect(item.id)
    } else {
      setSelectedIndex(index)
    }
  }, [displayItems, selectionMode, effectiveDir, toggleSelect])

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
            foldersLength: folders.length,
            displayItemsLength: displayItems.length,
          })
          return null
        })()}
        {groupByFolder ? (
          <FolderGallery
            folders={folders}
            tab={tab}
            cols={cols}
            expandedPreviews={expandedPreviews}
            onNavigateToDir={navigateToDir}
            onToggleExpand={expandFolderPreview}
          />
        ) : (
          <FileGallery
            columns={columns}
            visiblePerCol={visiblePerCol}
            selectionMode={selectionMode}
            effectiveDir={effectiveDir}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onCardClick={handleCardClick}
            onSentinelRef={handleSentinelRef}
          />
        )}
      </div>

      {selectedIndex !== null && (
        <Modal
          items={displayItems}
          index={selectedIndex}
          onIndexChange={(i: number) => setSelectedIndex(i)}
          onClose={() => setSelectedIndex(null)}
          onRemoveItem={(id: string) => {
            setSelectedIndex(null)
            if (effectiveDir) setDirItems((prev) => prev.filter((it) => it.id !== id))
            if (onRemoveItems) onRemoveItems([id])
            else onRemoveItem(id)
            loadFolders()
          }}
        />
      )}
    </div>
  )
}
