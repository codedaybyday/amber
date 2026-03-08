import React, { useState, useCallback, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Tabs } from './Tabs'
import { FileGallery } from './FileGallery'
import { FilterBar, SortBy, SortOrder } from './FilterBar'
import Modal from '../Modal'
import RenameDialog from '../RenameDialog'
import { BreadcrumbNav } from '../BreadcrumbNav'
import { SkeletonLoader } from '../SkeletonLoader'
import { useToast, useConfirm } from '../../hooks/useToast'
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
  const modalCloseTimeRef = useRef<number>(0)
  const MODAL_CLOSE_DEBOUNCE = 300
  const toast = useToast()
  const confirm = useConfirm()

  // Folder view state - enable groupByFolder by default for better UX
  const [groupByFolder, setGroupByFolder] = useState(true)
  const [dirItems, setDirItems] = useState<MediaItem[]>([])
  const [fileOffset, setFileOffset] = useState(0)
  const [fileLimit] = useState(50)
  const [totalItems, setTotalItems] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  
  // Track all items in directory (for determining if folders exist, regardless of tab/filter)
  const [allDirItems, setAllDirItems] = useState<MediaItem[]>([])

  // Selection mode state
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Rename state
  const [renameItem, setRenameItem] = useState<MediaItem | null>(null)

  // Sort and filter state
  const [sortBy, setSortBy] = useState<SortBy>('name')
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')
  const [showFoldersOnly, setShowFoldersOnly] = useState(false)
  const [showFilesOnly, setShowFilesOnly] = useState(false)
  const [minSize, setMinSize] = useState(0) // in MB
  const [maxSize, setMaxSize] = useState(Infinity) // in MB

  // Column layout state
  const [cols, setCols] = useState(4)
  const [visiblePerCol, setVisiblePerCol] = useState<number[]>(new Array(4).fill(COL_BATCH))

  // Scroll position and data cache by directory
  const scrollPositionRef = useRef<Map<string, number>>(new Map())
  const galleryContainerRef = useRef<HTMLDivElement | null>(null)
  
  // Cache: directory+sort -> { dirItems, totalItems, hasMore }
  const dataCacheRef = useRef<Map<string, {
    dirItems: MediaItem[]
    totalItems: number
    hasMore: boolean
    fileOffset: number
  }>>(new Map())
  
  // Track whether each directory has folders (directory -> boolean)
  // This persists even when tab/filter changes
  const dirHasFoldersRef = useRef<Map<string, boolean>>(new Map())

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
  // Use unified API for both modes: dirItems contains the loaded data
  let displayItems = dirItems.length > 0 ? dirItems : items

  // Check if there are any folders in the directory
  // Strategy: Use the ref to remember if we've ever seen folders in this directory
  // This way, even if current tab filters out folders, we still show the toggle button
  let hasFolders = false
  
  const dirKey = effectiveDir || 'root'
  
  // 1. First check allDirItems (independent loading of all types)
  if (allDirItems.length > 0) {
    hasFolders = allDirItems.some((item) => item.isDir)
    dirHasFoldersRef.current.set(dirKey, hasFolders)
  }
  // 2. Then check displayItems (current tab data)
  else if (displayItems.some((item) => item.isDir)) {
    hasFolders = true
    dirHasFoldersRef.current.set(dirKey, true)
  }
  // 3. Finally check ref (remember if we've seen folders in this directory before)
  else {
    hasFolders = dirHasFoldersRef.current.get(dirKey) ?? false
  }

  // Apply client-side filtering based on user preferences
  displayItems = displayItems.filter((item) => {
    if (showFoldersOnly && !item.isDir) return false
    if (showFilesOnly && item.isDir) return false
    
    // Apply size filter (in MB)
    if (item.size !== undefined) {
      const sizeInMB = item.size / (1024 * 1024)
      if (sizeInMB < minSize || sizeInMB > maxSize) return false
    }
    
    return true
  })

  // Reset visible items when cols or items change
  // 根据模式决定显示多少项目
  // - 聚合模式：只显示已加载的数据（由 dirItems 控制）
  // - 非聚合模式：显示所有数据
  useEffect(() => {
    let totalCount = 0
    if (groupByFolder) {
      totalCount = dirItems.length
    } else {
      totalCount = displayItems.length
    }
    
    // 行优先布局：每列显示 ceil(totalCount / cols) 个项目
    const itemsPerCol = Math.ceil(totalCount / cols)
    const perCol = new Array(cols).fill(itemsPerCol)
    setVisiblePerCol(perCol)
  }, [cols, displayItems.length, dirItems.length, groupByFolder])

  // Load items using unified API (supports both folders and files)
  const loadItems = useCallback(async (offset = 0) => {
    if (loadingMore) return

    setLoadingMore(true)

    try {
      const params = new URLSearchParams()
      const offset_val = String(offset)
      const limit_val = String(fileLimit)
      
      // Add sort parameters
      params.set('sortBy', sortBy)
      params.set('sortOrder', sortOrder)
      params.set('offset', offset_val)
      params.set('limit', limit_val)
      
      // Set mode based on groupByFolder
      // - groupByFolder=true: mode=folder (return folders + direct files)
      // - groupByFolder=false: mode=flat (return all files flattened)
      const mode = groupByFolder ? 'folder' : 'flat'
      params.set('mode', mode)
      
      let url: string
      
      if (tab === 'favorite') {
        // 收藏 tab 使用 /api/favorites 端点
        params.set('type', 'all')
        // 支持在收藏 tab 中导航到收藏文件夹的内容
        if (effectiveDir) {
          params.set('dir', effectiveDir)
        }
        url = `/api/favorites?${params.toString()}`
      } else {
        // 其他 tab 使用 /api/items 端点
        params.set('type', tab)
        if (effectiveDir) {
          params.set('dir', effectiveDir)
        }
        url = `/api/items?${params.toString()}`
      }
      
      console.log('[loadItems] Loading items:', {
        url,
        offset,
        limit: fileLimit,
        dir: effectiveDir,
        type: tab,
        mode,
        sortBy,
        sortOrder,
      })

      const r = await fetch(url)
      const data = await r.json()
      const items = data.items || []
      
      console.log('[loadItems] Response:', {
        total: data.total,
        itemsCount: items.length,
        offset: data.offset,
        hasMore: data.hasMore,
      })

      const mappedItems: MediaItem[] = items.map((item: any) => ({
        id: item.id,
        name: item.name,
        url: item.url,
        type: item.type,
        relativePath: item.relativePath,
        isDir: item.isDir,
        count: item.count,
        thumb: item.thumb,
        ext: item.ext,
        size: item.size,
        isFavorite: item.isFavorite,
      }))

      if (offset === 0) {
        setDirItems(mappedItems)
        setTotalItems(data.total || 0)
      } else {
        setDirItems(prev => [...prev, ...mappedItems])
      }
      
      setFileOffset(offset + mappedItems.length)
      setHasMore(data.hasMore !== false)
    } catch (e) {
      console.error('[loadItems] Error:', e)
    }
    setLoadingMore(false)
  }, [effectiveDir, tab, fileLimit, groupByFolder, sortBy, sortOrder])

  // Save scroll position before navigating away from current directory
  const saveScrollPosition = useCallback(() => {
    if (!galleryContainerRef.current) return
    const currentKey = effectiveDir || 'root'
    const scrollY = window.scrollY || document.documentElement.scrollTop
    scrollPositionRef.current.set(currentKey, scrollY)
  }, [effectiveDir])

  // Clear cache for current and all parent directories (when content changes)
  const clearDirCache = useCallback((dirPath?: string) => {
    const dir = dirPath || effectiveDir || 'root'
    // Clear all cache entries that start with this directory path (considering all sort combinations)
    for (const key of dataCacheRef.current.keys()) {
      if (key.startsWith(dir)) {
        dataCacheRef.current.delete(key)
      }
    }
    // Also clear parent directory caches
    if (dir !== 'root' && dir) {
      const parts = dir.split('/').filter(Boolean)
      for (let i = 0; i < parts.length; i++) {
        const parentKey = parts.slice(0, i).join('/') || 'root'
        for (const key of dataCacheRef.current.keys()) {
          if (key.startsWith(parentKey)) {
            dataCacheRef.current.delete(key)
          }
        }
      }
    }
    console.log('[clearDirCache] Cleared cache for:', dir, 'and parents')
  }, [effectiveDir])

  // Clear cache and refresh data when tab changes
  useEffect(() => {
    console.log('[useEffect tab change] Tab changed to:', tab)
    // Clear all cached data for current directory when tab changes to force refresh
    const cacheKeyPrefix = effectiveDir || 'root'
    for (const key of dataCacheRef.current.keys()) {
      // Clear cache entries for the current directory regardless of tab
      if (key.startsWith(cacheKeyPrefix + ':::')) {
        dataCacheRef.current.delete(key)
        console.log('[useEffect tab change] Cleared cache key:', key)
      }
    }
  }, [tab])

  // Load items to check if directory has folders (independent of current tab and mode)
  const loadAllItemsForFolderCheck = useCallback(async () => {
    // 收藏 tab 不需要检查文件夹
    if (tab === 'favorite') {
      setAllDirItems([])
      return
    }
    
    try {
      const params = new URLSearchParams()
      params.set('type', 'all')  // Always fetch all types to check for folders
      params.set('offset', '0')
      params.set('limit', '100')  // Limit for performance, we just need to know if folders exist
      params.set('mode', 'folder')  // Always use 'folder' mode to ensure we get folders in response
      
      if (effectiveDir) {
        params.set('dir', effectiveDir)
      }
      
      const url = `/api/items?${params.toString()}`
      const r = await fetch(url)
      const data = await r.json()
      const items = data.items || []
      
      const mappedItems: MediaItem[] = items.map((item: any) => ({
        id: item.id,
        name: item.name,
        url: item.url,
        type: item.type,
        relativePath: item.relativePath,
        isDir: item.isDir,
        count: item.count,
        thumb: item.thumb,
        ext: item.ext,
        size: item.size,
      }))
      
      setAllDirItems(mappedItems)
      console.log('[loadAllItemsForFolderCheck] Found', mappedItems.length, 'items, has folders:', mappedItems.some(it => it.isDir))
    } catch (e) {
      console.error('[loadAllItemsForFolderCheck] Error:', e)
    }
  }, [effectiveDir, tab])

  // Initialize or reinitialize data when entering directory or changing mode/tab
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    console.log('[useEffect loadItems] Triggered with:', { groupByFolder, effectiveDir, tab, sortBy, sortOrder })
    
    // When entering a new directory, load all items to check for folders
    if (effectiveDir !== undefined) {
      setAllDirItems([])
      loadAllItemsForFolderCheck()
    }
    
    // 缓存键需要包含 groupByFolder 和 tab，因为不同模式/tab 返回不同数据
    const cacheKey = `${effectiveDir || 'root'}:::${groupByFolder ? 'folder' : 'flat'}:::${sortBy}:${sortOrder}:::${tab}`
    const cached = dataCacheRef.current.get(cacheKey)
    
    // 切换 tab 时，清除缓存并强制刷新数据
    if (cached) {
      // Restore from cache
      console.log('[useEffect] Restoring from cache for:', cacheKey)
      setDirItems(cached.dirItems)
      setTotalItems(cached.totalItems)
      setHasMore(cached.hasMore)
      setFileOffset(cached.fileOffset)
    } else {
      // Load fresh data
      console.log('[useEffect] No cache, loading fresh data for:', cacheKey)
      setFileOffset(0)
      setDirItems([])
      setTotalItems(0)
      setHasMore(true)
      loadItems(0)
    }
  }, [groupByFolder, effectiveDir, tab, sortBy, sortOrder])

  // Cache data for current directory (including sort parameters AND tab in key)
  useEffect(() => {
    const cacheKey = `${effectiveDir || 'root'}:::${groupByFolder ? 'folder' : 'flat'}:::${sortBy}:${sortOrder}:::${tab}`
    dataCacheRef.current.set(cacheKey, {
      dirItems,
      totalItems,
      hasMore,
      fileOffset,
    })
    console.log('[useEffect] Cached data for:', cacheKey, { 
      itemCount: dirItems.length, 
      totalItems, 
      hasMore,
      fileOffset 
    })
  }, [dirItems, totalItems, hasMore, fileOffset, effectiveDir, groupByFolder, sortBy, sortOrder, tab])

  // Restore scroll position after items are loaded or when directory changes
  useEffect(() => {
    const currentKey = effectiveDir || 'root'
    const savedScrollY = scrollPositionRef.current.get(currentKey)
    
    if (savedScrollY !== undefined) {
      // Use requestAnimationFrame to ensure DOM is ready before scrolling
      requestAnimationFrame(() => {
        window.scrollTo(0, savedScrollY)
      })
    }
  }, [effectiveDir])

  // Load more items (for infinite scroll)
  const loadMoreItems = useCallback(() => {
    if (!hasMore || loadingMore) return
    loadItems(fileOffset)
  }, [hasMore, loadingMore, fileOffset, loadItems])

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
    // Save current scroll position before navigating
    saveScrollPosition()
    
    const params = new URLSearchParams(location.search)
    if (dirPath) {
      params.set('dir', dirPath)
    } else {
      params.delete('dir')
    }
    const newSearch = params.toString()
    console.log('[navigateToDir] Navigating to:', newSearch)
    navigate({ search: newSearch })
  }, [location, navigate, saveScrollPosition])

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

  // 长按卡片处理：进入选择模式并选中该卡片
  const handleCardLongPress = useCallback((id: string) => {
    // 进入选择模式
    if (!selectionMode) {
      setSelectionMode(true)
    }

    // 选中当前卡片
    setSelectedIds((prev) => {
      const next = new Set(prev)
      // 如果已经选中，则取消选中；否则选中
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })

    console.log('[handleCardLongPress] Long pressed item:', id, 'Entering selection mode')
  }, [selectionMode])

  const deleteSelected = useCallback(async () => {
    if (selectedIds.size === 0) return
    const confirmed = await confirm.show(
      `确定删除 ${selectedIds.size} 个文件吗？（将移至回收目录）`,
      '删除确认',
      { isDangerous: true }
    )
    if (!confirmed) return
    const ids = Array.from(selectedIds)
    try {
      const res = await fetch('/api/dislike', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error('批量删除失败')
        return
      }
      setDirItems((prev) => prev.filter((it) => !ids.includes(it.id)))
      if (onRemoveItems) onRemoveItems(ids)
      clearSelection()
      // Clear cache when content changes
      clearDirCache()
      loadItems()
      toast.success(`已删除 ${data.results?.moved?.length || ids.length} 个文件`)
    } catch (e) {
      console.error(e)
      toast.error('批量删除失败')
    }
  }, [selectedIds, onRemoveItems, clearSelection, loadItems, clearDirCache, toast, confirm])

  // Rename handler
  const handleRenameConfirm = useCallback(async (newName: string) => {
    if (!renameItem) return
    try {
      const res = await fetch('/api/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: renameItem.relativePath,
          newName,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(`重命名失败: ${data.error}`)
        return
      }
      // Update item in dirItems
      setDirItems((prev) =>
        prev.map((it) =>
          it.id === renameItem.id ? { ...it, name: newName, relativePath: data.newPath } : it
        )
      )
      // Clear cache to force reload
      clearDirCache()
      loadItems()
      toast.success('重命名成功')
      setRenameItem(null)
    } catch (e) {
      console.error(e)
      toast.error('重命名失败')
    }
  }, [renameItem, loadItems, clearDirCache, toast])

  // Handle rename selected (called from Tabs when one item is selected)
  const handleRenameSelected = useCallback(() => {
    if (selectedIds.size !== 1) return
    const selectedId = Array.from(selectedIds)[0]
    const itemToRename = displayItems.find((it) => it.id === selectedId)
    if (itemToRename) {
      setRenameItem(itemToRename)
    }
  }, [selectedIds, displayItems])

  // Check if current directory has only one subdirectory (no files)
  const singleSubdir = React.useMemo(() => {
    if (!effectiveDir || displayItems.length !== 1) return null
    const item = displayItems[0]
    if (item.isDir) return item
    return null
  }, [effectiveDir, displayItems])

  // Flatten directory: move all files from subdirectory to parent, then delete the empty subdirectory
  const handleFlattenDirectory = useCallback(async () => {
    if (!singleSubdir || !effectiveDir) return
    const confirmed = await confirm.show(
      `确定要将 "${singleSubdir.name}" 中的所有文件移动到上一级目录，并删除该目录吗？`,
      '目录打平确认',
      { isDangerous: true }
    )
    if (!confirmed) return

    try {
      const res = await fetch('/api/flatten-dir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dirPath: singleSubdir.relativePath,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(`操作失败: ${data.error || res.statusText}`)
        return
      }
      // Clear cache when content changes
      clearDirCache()
      // Reload items to reflect the changes
      loadItems(0)
      toast.success('目录已打平，文件已移动到上一级')
    } catch (e) {
      console.error('Flatten directory failed:', e)
      toast.error('操作失败')
    }
  }, [singleSubdir, effectiveDir, loadItems, clearDirCache, toast, confirm])

  // Toggle favorite status for an item
  const handleToggleFavorite = useCallback(async (path: string, isFavorite: boolean) => {
    try {
      const res = await fetch('/api/favorite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path,
          isFavorite,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(`操作失败: ${data.error}`)
        return
      }
      
      if (isFavorite) {
        // 添加到收藏：只更新状态
        setDirItems((prev) =>
          prev.map((it) =>
            it.relativePath === path ? { ...it, isFavorite } : it
          )
        )
        toast.success('已添加到收藏')
      } else {
        // 取消收藏：删除该项（从列表中移除）
        setDirItems((prev) => prev.filter((it) => it.relativePath !== path))
        toast.success('已从收藏中移除')
      }
    } catch (e) {
      console.error('Toggle favorite failed:', e)
      toast.error('操作失败')
    }
  }, [toast])

  // Column distribution and infinite scroll (row-major layout for masonry)
  // 按行优先分配：1,2,3,4 在第一行，5,6,7,8 在第二行，等等
  // 而不是列优先：1,5,9 在第一列，2,6,10 在第二列
  const columns: MediaItem[][] = Array.from({ length: cols }, () => [])
  const columnGlobalIndices: number[][] = Array.from({ length: cols }, () => [])
  
  // 行优先算法：计算每项应该分配到哪一列
  // item index i 在第 row = floor(i / cols) 行，col = i % cols 列
  displayItems.forEach((it, i) => {
    const col = i % cols  // 项目的列索引：0, 1, 2, 3, 0, 1, 2, 3, ...
    columns[col].push(it)
    columnGlobalIndices[col].push(i)
  })

  // IntersectionObserver for infinite scroll (similar to App.tsx)
  // 使用 IntersectionObserver 实现自动加载更多，与文件模式保持一致
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!sentinelRef.current) return
    if (!hasMore) return

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        // 只在 sentinel 进入可视区域 AND 没有加载中 AND 有更多数据时触发
        // 关键：!loadingMore 防止重复请求
        // 两种模式（文件模式和文件夹聚合模式）都支持无限滚动
        if (e.isIntersecting && !loadingMore && hasMore) {
          console.log('[Gallery IntersectionObserver] Loading more items, offset:', fileOffset)
          loadMoreItems()
        }
      }
    })
    io.observe(sentinelRef.current)
    return () => io.disconnect()
  }, [hasMore, loadingMore, fileOffset, loadMoreItems])

  // Handle card click - support both file and folder navigation
  const handleCardClick = useCallback((index: number) => {
    console.log('[handleCardClick] Clicked index:', index, 'displayItems.length:', displayItems.length, 'item:', displayItems[index])
    const item = displayItems[index]
    if (!item) return

    if (selectionMode) {
      // In selection mode, both files and folders can be selected
      toggleSelect(item.id)
    } else {
      if (item.isDir) {
        // Navigate into folder - support in all tabs including favorite
        navigateToDir(item.relativePath || null)
      } else {
        // Prevent reopening modal if just closed (avoid event bubble)
        const now = Date.now()
        if (now - modalCloseTimeRef.current < MODAL_CLOSE_DEBOUNCE) {
          console.log('[handleCardClick] Ignoring click - modal just closed')
          return
        }
        // 在打开 Modal 前，立即冻结当前状态
        const frozenDisplay = displayItems
        const frozenFiles = frozenDisplay.filter(item => !item.isDir)
        console.log('[handleCardClick] Freezing state before opening Modal:', { totalItems: frozenDisplay.length, fileItems: frozenFiles.length })
        setFrozenDisplayItemsForModal(frozenDisplay)
        setFrozenModalItems(frozenFiles)
        // Open media modal
        setSelectedIndex(index)
      }
    }
  }, [displayItems, selectionMode, toggleSelect, navigateToDir])

  // Freeze modal items and index mapping when modal is open to prevent index mismatch
  // when displayItems changes during infinite scroll
  const [frozenModalItems, setFrozenModalItems] = React.useState<MediaItem[]>([])
  const [frozenDisplayItemsForModal, setFrozenDisplayItemsForModal] = React.useState<MediaItem[]>([])

  // Get items for modal (filter out folders)
  const modalItems = selectedIndex !== null ? frozenModalItems : displayItems.filter(item => !item.isDir)

  // Calculate modal index based on filtered items
  const getModalIndex = useCallback((displayIndex: number): number => {
    const itemsToSearch = selectedIndex !== null ? frozenDisplayItemsForModal : displayItems
    return itemsToSearch.slice(0, displayIndex).filter(item => !item.isDir).length
  }, [displayItems, frozenDisplayItemsForModal, selectedIndex])

  // Handle modal index change (convert back to display index)
  const handleModalIndexChange = useCallback((modalIdx: number) => {
    const itemsToSearch = selectedIndex !== null ? frozenDisplayItemsForModal : displayItems
    let fileCount = 0
    for (let i = 0; i < itemsToSearch.length; i++) {
      if (!itemsToSearch[i].isDir) {
        if (fileCount === modalIdx) {
          setSelectedIndex(i)
          return
        }
        fileCount++
      }
    }
  }, [displayItems, frozenDisplayItemsForModal, selectedIndex])

  // Clear frozen state when modal closes
  React.useEffect(() => {
    if (selectedIndex === null) {
      // Modal is closing, clear frozen state
      setFrozenDisplayItemsForModal([])
      setFrozenModalItems([])
    }
  }, [selectedIndex])

  // Responsive bottom padding for action bar
  const [isMobile, setIsMobile] = React.useState(window.innerWidth < 700)
  
  React.useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 700)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])
  
  // Bottom action bar height: always show to support selection in root directory
  const bottomPaddingHeight = isMobile ? 52 : 60

  return (
    <div ref={galleryContainerRef}>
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
        onRenameSelected={handleRenameSelected}
        singleSubdir={singleSubdir}
        onFlattenDirectory={handleFlattenDirectory}
        hasFolders={hasFolders}
      />

      {effectiveDir && (
        <BreadcrumbNav currentPath={effectiveDir} onNavigate={navigateToDir} />
      )}

      <FilterBar
        sortBy={sortBy}
        setSortBy={setSortBy}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
        showFoldersOnly={showFoldersOnly}
        setShowFoldersOnly={setShowFoldersOnly}
        showFilesOnly={showFilesOnly}
        setShowFilesOnly={setShowFilesOnly}
        minSize={minSize}
        setMinSize={setMinSize}
        maxSize={maxSize}
        setMaxSize={setMaxSize}
      />

      <div style={{ marginTop: effectiveDir ? 0 : 16, paddingBottom: bottomPaddingHeight }}>
        {dirItems.length === 0 && loadingMore ? (
          <SkeletonLoader count={12} cols={cols} />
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
            onCardLongPress={handleCardLongPress}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        <div style={{ textAlign: 'center', padding: '12px' }}>
          {loadingMore && <div className="loading">加载中…</div>}
          {!hasMore && <div style={{ color: '#666' }}>没有更多内容</div>}
          <div ref={sentinelRef} style={{ height: 1 }} />
        </div>
      </div>

      {selectedIndex !== null && (
        <Modal
          items={modalItems}
          index={getModalIndex(selectedIndex)}
          onIndexChange={handleModalIndexChange}
          onNeedMoreItems={() => {
            // 用户在 Modal 中试图超出范围，加载更多数据
            if (hasMore && !loadingMore) {
              loadMoreItems()
            }
          }}
          onClose={() => {
            modalCloseTimeRef.current = Date.now()
            // 关闭 Modal 时，滚动到当前查看的媒体项
            if (selectedIndex !== null && frozenDisplayItemsForModal.length > 0) {
              // 获取当前查看的媒体项
              const currentItem = frozenDisplayItemsForModal[selectedIndex]
              // 在实时的 displayItems 中找到对应的项
              const currentDisplayIndex = displayItems.findIndex(item => item.id === currentItem.id)
              if (currentDisplayIndex >= 0) {
                // 使用 scrollIntoView 将元素滚动到可视区
                requestAnimationFrame(() => {
                  const selector = `[data-item-id="${currentItem.id}"]`
                  const element = document.querySelector(selector)
                  if (element) {
                    // 使用 block: 'center' 将元素居中显示，而不是 'nearest'
                    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }
                })
              }
            }
            setSelectedIndex(null)
          }}
          onRemoveItem={(id: string) => {
            modalCloseTimeRef.current = Date.now()
            setSelectedIndex(null)
            if (effectiveDir) setDirItems((prev) => prev.filter((it) => it.id !== id))
            if (onRemoveItems) onRemoveItems([id])
            else onRemoveItem(id)
            // Clear cache when content changes
            clearDirCache()
            // Don't reload from offset 0 - this would reset hasMore and lose pagination state
            // The item is already removed from the UI above
          }}
        />
      )}

      <RenameDialog
        isOpen={renameItem !== null}
        currentName={renameItem?.name || ''}
        onConfirm={handleRenameConfirm}
        onCancel={() => setRenameItem(null)}
      />
    </div>
  )
}
