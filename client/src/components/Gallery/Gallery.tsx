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
  const [fileOffset, setFileOffset] = useState(0)
  const [fileLimit] = useState(50)
  const [totalFiles, setTotalFiles] = useState(0)
  const [loadingMoreFiles, setLoadingMoreFiles] = useState(false)
  const [hasMoreFiles, setHasMoreFiles] = useState(true)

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

  // Load folders
  const loadFolders = useCallback(async (offset = 0, append = false) => {
    if (loadingMoreFiles) return

    if (offset === 0) {
      setFoldersLoading(true)
    } else {
      setLoadingMoreFiles(true)
    }

    try {
      const dirParam = effectiveDir ? `&dir=${encodeURIComponent(effectiveDir)}` : ''
      const offsetParam = `&offset=${offset}&limit=${fileLimit}`
      console.log('[loadFolders] Loading folders for dir:', effectiveDir, 'type:', tab, 'offset:', offset)
      const r = await fetch(`/api/folders?type=${encodeURIComponent(tab)}${dirParam}${offsetParam}`)
      const data = await r.json()
      console.log('[loadFolders] Response:', {
        files: data.files?.length || 0,
        totalFiles: data.totalFiles,
        folders: data.folders?.map((f: Folder) => ({ name: f.name, relativePath: f.relativePath, count: f.count }))
      })

      // 只在首次加载时设置文件夹
      if (offset === 0) {
        setFolders(data.folders || [])
        setTotalFiles(data.totalFiles || 0)
        setFileOffset(data.files?.length || 0)
        setHasMoreFiles((data.totalFiles || 0) > (data.files?.length || 0))
        // 设置当前目录下的文件
        setDirItems(data.files?.map((f: any) => ({
          id: f.id,
          name: f.name,
          url: f.url,
          type: f.type,
          relativePath: f.relativePath
        })) || [])
      } else {
        // 追加更多文件
        setDirItems(prev => [...prev, ...(data.files?.map((f: any) => ({
          id: f.id,
          name: f.name,
          url: f.url,
          type: f.type,
          relativePath: f.relativePath
        })) || [])])
        setFileOffset(offset + (data.files?.length || 0))
        setHasMoreFiles((offset + (data.files?.length || 0)) < (data.totalFiles || 0))
      }
    } catch (e) {
      console.error(e)
    }
    if (offset === 0) {
      setFoldersLoading(false)
    } else {
      setLoadingMoreFiles(false)
    }
  }, [effectiveDir, tab, fileLimit, loadingMoreFiles])

  useEffect(() => {
    console.log('[useEffect loadFolders] Triggered with:', { groupByFolder, loadFolders })
    if (!groupByFolder) return
    loadFolders()
  }, [groupByFolder, loadFolders])

  // 加载更多文件
  const loadMoreFiles = useCallback(() => {
    if (!hasMoreFiles || loadingMoreFiles || !groupByFolder) return
    loadFolders(fileOffset, true)
  }, [hasMoreFiles, loadingMoreFiles, groupByFolder, fileOffset, loadFolders])

  // Fetch files for directory
  const fetchDirItems = useCallback(async (dir: string) => {
    try {
      console.log('[fetchDirItems] Fetching files for dir:', dir, 'type:', tab)
      const res = await fetch(
        `/api/files?dir=${encodeURIComponent(dir)}&limit=1000&type=${encodeURIComponent(tab)}&recursive=true`
      )
      const data = await res.json()
      console.log('[fetchDirItems] Response:', data)
      setDirItems(data.files || [])
    } catch (e) {
      console.error(e)
    }
  }, [tab])

  useEffect(() => {
    // 在文件夹聚合模式下，由 loadFolders 设置 dirItems，不需要单独调用 fetchDirItems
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

  // Expand/collapse folder preview
  const expandFolderPreview = useCallback(async (folder: Folder) => {
    console.log('[expandFolderPreview] Called with folder:', { name: folder.name, relativePath: folder.relativePath })

    // 检查路径是否是文件路径
    if (folder.relativePath && folder.relativePath.includes('.')) {
      const ext = folder.relativePath.split('.').pop()?.toLowerCase()
      const isFile = ext && ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v'].includes(ext)
      if (isFile) {
        console.warn('[expandFolderPreview] Detected file path instead of folder path:', folder.relativePath)
        return
      }
    }

    if (expandedPreviews[folder.relativePath]) {
      setExpandedPreviews((prev) => {
        const next = { ...prev }
        delete next[folder.relativePath]
        return next
      })
      return
    }
    try {
      const apiUrl = `/api/files?dir=${encodeURIComponent(folder.relativePath)}&limit=${COL_BATCH}&type=${encodeURIComponent(tab)}&recursive=false`
      console.log('[expandFolderPreview] Fetching:', apiUrl)
      const res = await fetch(apiUrl)
      const data = await res.json()
      console.log('[expandFolderPreview] Response:', data)
      setExpandedPreviews((prev) => ({
        ...prev,
        [folder.relativePath]: data.files || [],
      }))
    } catch (e) {
      console.error('[expandFolderPreview] Error:', e)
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

  const handleCardClick = useCallback((index: number) => {
    console.log('[handleCardClick] Clicked index:', index, 'displayItems.length:', displayItems.length, 'item:', displayItems[index])
    if (selectionMode && effectiveDir) {
      const item = displayItems[index]
      if (item) toggleSelect(item.id)
    } else {
      setSelectedIndex(index)
    }
  }, [displayItems, selectionMode, effectiveDir, toggleSelect])

  // 处理文件夹聚合视图中的文件点击
  const handleDirFileClick = useCallback((item: Item, index: number) => {
    if (selectionMode && effectiveDir) {
      toggleSelect(item.id)
    } else {
      // 在文件夹聚合视图中，计算文件在 displayItems 中的索引
      const itemIndex = displayItems.findIndex(i => i.id === item.id)
      if (itemIndex !== -1) {
        setSelectedIndex(itemIndex)
      }
    }
  }, [selectionMode, effectiveDir, displayItems, toggleSelect])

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
            files={dirItems}
            tab={tab}
            cols={cols}
            expandedPreviews={expandedPreviews}
            onNavigateToDir={navigateToDir}
            onToggleExpand={expandFolderPreview}
            onCardClick={handleDirFileClick}
            hasMoreFiles={hasMoreFiles}
            loadingMoreFiles={loadingMoreFiles}
            onLoadMore={loadMoreFiles}
          />
        ) : (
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
