import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Tabs } from './Tabs';
import { FileGallery } from './FileGallery';
import { FilterBar, SortBy, SortOrder } from './FilterBar';
import Modal from '../Modal';
import RenameDialog from '../RenameDialog';
import { BreadcrumbNav } from '../BreadcrumbNav';
import { SkeletonLoader } from '../SkeletonLoader';
import { useToast, useConfirm } from '../../hooks/useToast';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { apiFetch, AuthError, API } from '../../lib/api';
import { GalleryProps, MediaItem } from './types';

export default function Gallery({
  items,
  tab,
  setTab,
  currentDir,
  onRemoveItem,
  onRemoveItems,
}: GalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const modalCloseTimeRef = useRef<number>(0);
  const MODAL_CLOSE_DEBOUNCE = 300;
  const toast = useToast();
  const confirm = useConfirm();

  // Folder view state - enable groupByFolder by default for better UX
  const [groupByFolder, setGroupByFolder] = useState(true);
  const [dirItems, setDirItems] = useState<MediaItem[]>([]);
  const [fileOffset, setFileOffset] = useState(0);
  const [fileLimit] = useState(50);
  const [totalItems, setTotalItems] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  // Refs for race-condition-free async guards (avoid stale closures in useCallback)
  const loadingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Track all items in directory (for determining if folders exist, regardless of tab/filter)
  const [allDirItems, setAllDirItems] = useState<MediaItem[]>([]);

  // Selection mode state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Rename state
  const [renameItem, setRenameItem] = useState<MediaItem | null>(null);

  // Sort and filter state
  const [sortBy, setSortBy] = useState<SortBy>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [showFoldersOnly, setShowFoldersOnly] = useState(false);
  const [showFilesOnly, setShowFilesOnly] = useState(false);
  const [minSize, setMinSize] = useState(0); // in MB
  const [maxSize, setMaxSize] = useState(Infinity); // in MB

  const hasActiveFilter = showFoldersOnly || showFilesOnly || minSize > 0 || maxSize !== Infinity;

  // Selection range tracking (for Shift+click)
  const lastSelectedIndexRef = useRef<number | null>(null);

  // Scroll position and data cache by directory
  const scrollPositionRef = useRef<Map<string, number>>(new Map());
  const galleryContainerRef = useRef<HTMLDivElement | null>(null);

  // Cache: directory+sort -> { dirItems, totalItems, hasMore }
  const dataCacheRef = useRef<
    Map<
      string,
      {
        dirItems: MediaItem[];
        totalItems: number;
        hasMore: boolean;
        fileOffset: number;
      }
    >
  >(new Map());

  // Track whether each directory has folders (directory -> boolean)
  // This persists even when tab/filter changes
  const dirHasFoldersRef = useRef<Map<string, boolean>>(new Map());

  const { isMobile } = useMediaQuery();

  const effectiveDir = currentDir;
  // Use unified API for both modes: dirItems contains the loaded data
  let displayItems = dirItems.length > 0 ? dirItems : items;

  // Check if there are any folders in the directory
  // Strategy: Use the ref to remember if we've ever seen folders in this directory
  // This way, even if current tab filters out folders, we still show the toggle button
  let hasFolders = false;

  const dirKey = effectiveDir || 'root';

  // 1. First check allDirItems (independent loading of all types)
  if (allDirItems.length > 0) {
    hasFolders = allDirItems.some(item => item.isDir);
    dirHasFoldersRef.current.set(dirKey, hasFolders);
  }
  // 2. Then check displayItems (current tab data)
  else if (displayItems.some(item => item.isDir)) {
    hasFolders = true;
    dirHasFoldersRef.current.set(dirKey, true);
  }
  // 3. Finally check ref (remember if we've seen folders in this directory before)
  else {
    hasFolders = dirHasFoldersRef.current.get(dirKey) ?? false;
  }

  // Apply client-side filtering based on user preferences
  displayItems = displayItems.filter(item => {
    if (showFoldersOnly && !item.isDir) return false;
    if (showFilesOnly && item.isDir) return false;

    // Apply size filter (in MB)
    if (item.size !== undefined) {
      const sizeInMB = item.size / (1024 * 1024);
      if (sizeInMB < minSize || sizeInMB > maxSize) return false;
    }

    return true;
  });

  // Load items using unified API (supports both folders and files)
  const loadItems = useCallback(
    async (offset = 0) => {
      // Use ref to avoid stale closure on loadingMore
      if (loadingRef.current) return;
      loadingRef.current = true;
      setLoadingMore(true);

      // Cancel any in-flight request before starting a new one
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      try {
        const params = new URLSearchParams();
        const offset_val = String(offset);
        const limit_val = String(fileLimit);

        // Add sort parameters
        params.set('sortBy', sortBy);
        params.set('sortOrder', sortOrder);
        params.set('offset', offset_val);
        params.set('limit', limit_val);

        // Set mode based on groupByFolder
        // - groupByFolder=true: mode=folder (return folders + direct files)
        // - groupByFolder=false: mode=flat (return all files flattened)
        const mode = groupByFolder ? 'folder' : 'flat';
        params.set('mode', mode);

        let url: string;

        if (tab === 'favorite') {
          // 收藏 tab 使用 /api/favorites 端点
          params.set('type', 'all');
          // 支持在收藏 tab 中导航到收藏文件夹的内容
          if (effectiveDir) {
            params.set('dir', effectiveDir);
          }
          url = `${API.favorites.list}?${params.toString()}`;
        } else {
          // 其他 tab 使用 /items 端点
          params.set('type', tab);
          if (effectiveDir) {
            params.set('dir', effectiveDir);
          }
          url = `${API.list}?${params.toString()}`;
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
        });

        const r = await apiFetch(url, { signal: abortController.signal });
        if (!r.ok) {
          // 非 2xx 响应（如 429 限流 / 5xx 错误）：停止无限滚动，避免在错误响应下持续空转请求
          console.warn('[loadItems] Non-OK response:', r.status);
          setHasMore(false);
          return;
        }
        const data = await r.json();
        const items = data.items || [];

        console.log('[loadItems] Response:', {
          total: data.total,
          itemsCount: items.length,
          offset: data.offset,
          hasMore: data.hasMore,
        });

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
        }));

        if (offset === 0) {
          setDirItems(mappedItems);
          setTotalItems(data.total || 0);
        } else {
          setDirItems(prev => [...prev, ...mappedItems]);
        }

        setFileOffset(offset + mappedItems.length);
        setHasMore(data.hasMore !== false);
      } catch (e: any) {
        // Silently ignore aborted requests — they're expected during navigation
        if (e.name === 'AbortError') {
          console.log('[loadItems] Request aborted (navigation)');
          return;
        }
        // 任何非中断错误（鉴权失效 / 限流 / 网络错误）都停止无限滚动，避免持续空转请求
        setHasMore(false);
        if (!(e instanceof AuthError)) {
          console.error('[loadItems] Error:', e);
        }
      } finally {
        // Only clear loading state if this is still the active controller
        if (abortControllerRef.current === abortController) {
          loadingRef.current = false;
          setLoadingMore(false);
        }
      }
    },
    [effectiveDir, tab, fileLimit, groupByFolder, sortBy, sortOrder]
  );

  // Save scroll position before navigating away from current directory
  const saveScrollPosition = useCallback(() => {
    if (!galleryContainerRef.current) return;
    const currentKey = effectiveDir || 'root';
    const scrollY = window.scrollY || document.documentElement.scrollTop;
    scrollPositionRef.current.set(currentKey, scrollY);
  }, [effectiveDir]);

  // Clear cache for current and all parent directories (when content changes)
  const clearDirCache = useCallback(
    (dirPath?: string) => {
      const dir = dirPath || effectiveDir || 'root';
      // Clear all cache entries that start with this directory path (considering all sort combinations)
      for (const key of dataCacheRef.current.keys()) {
        if (key.startsWith(dir)) {
          dataCacheRef.current.delete(key);
        }
      }
      // Also clear parent directory caches
      if (dir !== 'root' && dir) {
        const parts = dir.split('/').filter(Boolean);
        for (let i = 0; i < parts.length; i++) {
          const parentKey = parts.slice(0, i).join('/') || 'root';
          for (const key of dataCacheRef.current.keys()) {
            if (key.startsWith(parentKey)) {
              dataCacheRef.current.delete(key);
            }
          }
        }
      }
      console.log('[clearDirCache] Cleared cache for:', dir, 'and parents');
    },
    [effectiveDir]
  );

  // Clear cache and refresh data when tab changes
  useEffect(() => {
    console.log('[useEffect tab change] Tab changed to:', tab);
    // Clear all cached data for current directory when tab changes to force refresh
    const cacheKeyPrefix = effectiveDir || 'root';
    for (const key of dataCacheRef.current.keys()) {
      // Clear cache entries for the current directory regardless of tab
      if (key.startsWith(cacheKeyPrefix + ':::')) {
        dataCacheRef.current.delete(key);
        console.log('[useEffect tab change] Cleared cache key:', key);
      }
    }
  }, [tab]);

  // Load items to check if directory has folders (independent of current tab and mode)
  const loadAllItemsForFolderCheck = useCallback(async () => {
    // 收藏 tab 不需要检查文件夹
    if (tab === 'favorite') {
      setAllDirItems([]);
      return;
    }

    try {
      const params = new URLSearchParams();
      params.set('type', 'all'); // Always fetch all types to check for folders
      params.set('offset', '0');
      params.set('limit', '100'); // Limit for performance, we just need to know if folders exist
      params.set('mode', 'folder'); // Always use 'folder' mode to ensure we get folders in response

      if (effectiveDir) {
        params.set('dir', effectiveDir);
      }

      const url = `${API.list}?${params.toString()}`;
      const r = await apiFetch(url);
      if (!r.ok) return;
      const data = await r.json();
      const items = data.items || [];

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
      }));

      setAllDirItems(mappedItems);
      console.log(
        '[loadAllItemsForFolderCheck] Found',
        mappedItems.length,
        'items, has folders:',
        mappedItems.some(it => it.isDir)
      );
    } catch (e) {
      if (e instanceof AuthError) return;
      console.error('[loadAllItemsForFolderCheck] Error:', e);
    }
  }, [effectiveDir, tab]);

  // Initialize or reinitialize data when entering directory or changing mode/tab
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    console.log('[useEffect loadItems] Triggered with:', {
      groupByFolder,
      effectiveDir,
      tab,
      sortBy,
      sortOrder,
    });

    // When entering a new directory, load all items to check for folders
    if (effectiveDir !== undefined) {
      setAllDirItems([]);
      loadAllItemsForFolderCheck();
    }

    // 缓存键需要包含 groupByFolder 和 tab，因为不同模式/tab 返回不同数据
    const cacheKey = `${effectiveDir || 'root'}:::${groupByFolder ? 'folder' : 'flat'}:::${sortBy}:${sortOrder}:::${tab}`;
    const cached = dataCacheRef.current.get(cacheKey);

    // 切换 tab 时，清除缓存并强制刷新数据
    if (cached) {
      // Restore from cache
      console.log('[useEffect] Restoring from cache for:', cacheKey);
      setDirItems(cached.dirItems);
      setTotalItems(cached.totalItems);
      setHasMore(cached.hasMore);
      setFileOffset(cached.fileOffset);
    } else {
      // Load fresh data
      console.log('[useEffect] No cache, loading fresh data for:', cacheKey);
      setFileOffset(0);
      setDirItems([]);
      setTotalItems(0);
      setHasMore(true);
      loadItems(0);
    }
  }, [groupByFolder, effectiveDir, tab, sortBy, sortOrder]);

  // Cache data for current directory (including sort parameters AND tab in key)
  useEffect(() => {
    const cacheKey = `${effectiveDir || 'root'}:::${groupByFolder ? 'folder' : 'flat'}:::${sortBy}:${sortOrder}:::${tab}`;
    dataCacheRef.current.set(cacheKey, {
      dirItems,
      totalItems,
      hasMore,
      fileOffset,
    });
    console.log('[useEffect] Cached data for:', cacheKey, {
      itemCount: dirItems.length,
      totalItems,
      hasMore,
      fileOffset,
    });
  }, [
    dirItems,
    totalItems,
    hasMore,
    fileOffset,
    effectiveDir,
    groupByFolder,
    sortBy,
    sortOrder,
    tab,
  ]);

  // Restore scroll position after items are loaded or when directory changes
  useEffect(() => {
    const currentKey = effectiveDir || 'root';
    const savedScrollY = scrollPositionRef.current.get(currentKey);

    if (savedScrollY !== undefined) {
      // Use requestAnimationFrame to ensure DOM is ready before scrolling
      requestAnimationFrame(() => {
        window.scrollTo(0, savedScrollY);
      });
    }
  }, [effectiveDir]);

  // Load more items (for infinite scroll)
  const loadMoreItems = useCallback(() => {
    if (!hasMore || loadingRef.current) return;
    loadItems(fileOffset);
  }, [hasMore, fileOffset, loadItems]);

  // Check if effectiveDir is a file path
  useEffect(() => {
    if (effectiveDir && effectiveDir.includes('.')) {
      const ext = effectiveDir.split('.').pop()?.toLowerCase();
      const isFile =
        ext &&
        [
          'jpg',
          'jpeg',
          'png',
          'gif',
          'webp',
          'bmp',
          'svg',
          'mp4',
          'mkv',
          'webm',
          'mov',
          'avi',
          'm4v',
        ].includes(ext);
      if (isFile) {
        console.warn(
          '[effectiveDir check] Detected file path instead of folder path:',
          effectiveDir
        );
        navigateToDir(null);
      }
    }
  }, [effectiveDir]);

  // Navigation
  const navigateToDir = useCallback(
    (dirPath: string | null) => {
      console.log('[navigateToDir] Called with dirPath:', dirPath);
      // Save current scroll position before navigating
      saveScrollPosition();

      const params = new URLSearchParams(location.search);
      if (dirPath) {
        params.set('dir', dirPath);
      } else {
        params.delete('dir');
      }
      const newSearch = params.toString();
      console.log('[navigateToDir] Navigating to:', newSearch);
      navigate({ search: newSearch });
    },
    [location, navigate, saveScrollPosition]
  );

  const goBack = useCallback(() => {
    if (!effectiveDir) return;
    const parts = effectiveDir.split('/').filter(Boolean);
    if (parts.length === 0) {
      navigateToDir(null);
    } else {
      parts.pop();
      navigateToDir(parts.join('/') || null);
    }
  }, [effectiveDir, navigateToDir]);

  // Selection handlers
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setSelectionMode(false);
    lastSelectedIndexRef.current = null;
  }, []);

  const clearSelectedOnly = useCallback(() => {
    setSelectedIds(new Set());
    lastSelectedIndexRef.current = null;
  }, []);

  const handleSelectAll = useCallback(() => {
    const nonDirItems = displayItems.filter(it => !it.isDir);
    setSelectedIds(new Set(nonDirItems.map(it => it.id)));
  }, [displayItems]);

  const selectableCount = React.useMemo(
    () => displayItems.filter(it => !it.isDir).length,
    [displayItems]
  );

  // 长按卡片处理：进入选择模式并选中该卡片
  const handleCardLongPress = useCallback(
    (id: string) => {
      // 进入选择模式
      if (!selectionMode) {
        setSelectionMode(true);
      }

      // 选中当前卡片
      setSelectedIds(prev => {
        const next = new Set(prev);
        // 如果已经选中，则取消选中；否则选中
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });

      console.log('[handleCardLongPress] Long pressed item:', id, 'Entering selection mode');
    },
    [selectionMode]
  );

  const deleteSelected = useCallback(async () => {
    if (selectedIds.size === 0) return;
    const confirmed = await confirm.show(
      `将 ${selectedIds.size} 个项目移入回收目录？此操作可在回收目录中找回。`,
      '移入回收目录',
      { isDangerous: true, confirmText: `移入回收目录 (${selectedIds.size})`, cancelText: '取消' }
    );
    if (!confirmed) return;
    const ids = Array.from(selectedIds);
    try {
      const res = await apiFetch(API.listItem.dislike, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error('批量删除失败');
        return;
      }
      const movedCount = data.results?.moved?.length || ids.length;
      setDirItems(prev => prev.filter(it => !ids.includes(it.id)));
      if (onRemoveItems) onRemoveItems(ids);
      setSelectedIds(new Set());
      lastSelectedIndexRef.current = null;
      // 保持选择模式，方便继续整理；清空当前选择
      // Clear cache when content changes
      clearDirCache();
      toast.success(`已移入回收目录 ${movedCount} 个项目`);
    } catch (e) {
      if (e instanceof AuthError) return;
      console.error(e);
      toast.error('批量删除失败');
    }
  }, [selectedIds, onRemoveItems, clearSelection, loadItems, clearDirCache, toast, confirm]);

  // Rename handler
  const handleRenameConfirm = useCallback(
    async (newName: string) => {
      if (!renameItem) return;
      try {
        const res = await apiFetch(API.listItem.rename, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: renameItem.relativePath,
            newName,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(`重命名失败: ${data.error}`);
          return;
        }
        // Update item in dirItems
        setDirItems(prev =>
          prev.map(it =>
            it.id === renameItem.id ? { ...it, name: newName, relativePath: data.newPath } : it
          )
        );
        // Clear cache to force reload
        clearDirCache();
        loadItems();
        toast.success('重命名成功');
        setRenameItem(null);
      } catch (e) {
        if (e instanceof AuthError) return;
        console.error(e);
        toast.error('重命名失败');
      }
    },
    [renameItem, loadItems, clearDirCache, toast]
  );

  // Handle rename selected (called from Tabs when one item is selected)
  const handleRenameSelected = useCallback(() => {
    if (selectedIds.size !== 1) return;
    const selectedId = Array.from(selectedIds)[0];
    const itemToRename = displayItems.find(it => it.id === selectedId);
    if (itemToRename) {
      setRenameItem(itemToRename);
    }
  }, [selectedIds, displayItems]);

  // Check if current directory has only one subdirectory (no files)
  const singleSubdir = React.useMemo(() => {
    if (!effectiveDir || displayItems.length !== 1) return null;
    const item = displayItems[0];
    if (item.isDir) return item;
    return null;
  }, [effectiveDir, displayItems]);

  // Flatten directory: move all files from subdirectory to parent, then delete the empty subdirectory
  const handleFlattenDirectory = useCallback(async () => {
    if (!singleSubdir || !effectiveDir) return;
    const confirmed = await confirm.show(
      `确定要将 "${singleSubdir.name}" 中的所有文件移动到上一级目录，并删除该目录吗？`,
      '目录打平确认',
      { isDangerous: true }
    );
    if (!confirmed) return;

    try {
      const res = await apiFetch(API.listItem.flattenDir, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dirPath: singleSubdir.relativePath,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(`操作失败: ${data.error || res.statusText}`);
        return;
      }
      // Clear cache when content changes
      clearDirCache();
      // Reload items to reflect the changes
      loadItems(0);
      toast.success('目录已打平，文件已移动到上一级');
    } catch (e) {
      if (e instanceof AuthError) return;
      console.error('Flatten directory failed:', e);
      toast.error('操作失败');
    }
  }, [singleSubdir, effectiveDir, loadItems, clearDirCache, toast, confirm]);

  // Toggle favorite status for an item
  const handleToggleFavorite = useCallback(
    async (path: string, isFavorite: boolean) => {
      try {
        const res = await apiFetch(API.favorites.add, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path,
            isFavorite,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(`操作失败: ${data.error}`);
          return;
        }

        if (isFavorite) {
          // 添加到收藏：只更新状态
          setDirItems(prev =>
            prev.map(it => (it.relativePath === path ? { ...it, isFavorite } : it))
          );
          toast.success('已添加到收藏');
        } else if (tab === 'favorite') {
          // 在收藏 tab 中取消收藏：从列表中移除该项
          setDirItems(prev => prev.filter(it => it.relativePath !== path));
          toast.success('已从收藏中移除');
        } else {
          // 在其他 tab 中取消收藏：只更新状态，不删除该项
          setDirItems(prev =>
            prev.map(it => (it.relativePath === path ? { ...it, isFavorite: false } : it))
          );
          toast.success('已从收藏中移除');
        }
      } catch (e) {
        if (e instanceof AuthError) return;
        console.error('Toggle favorite failed:', e);
        toast.error('操作失败');
      }
    },
    [toast, tab]
  );

  // IntersectionObserver for infinite scroll (similar to App.tsx)
  // 使用 IntersectionObserver 实现自动加载更多，与文件模式保持一致
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sentinelRef.current) return;
    if (!hasMore) return;

    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        // 只在 sentinel 进入可视区域 AND 没有加载中 AND 有更多数据时触发
        // 关键：!loadingMore 防止重复请求
        // 两种模式（文件模式和文件夹聚合模式）都支持无限滚动
        if (e.isIntersecting && !loadingMore && hasMore) {
          console.log('[Gallery IntersectionObserver] Loading more items, offset:', fileOffset);
          loadMoreItems();
        }
      }
    });
    io.observe(sentinelRef.current);
    return () => io.disconnect();
  }, [hasMore, loadingMore, fileOffset, loadMoreItems]);

  // Keyboard shortcuts: Ctrl/Cmd+A (select all), Escape (exit selection)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        if (selectionMode) {
          e.preventDefault();
          handleSelectAll();
        }
      } else if (e.key === 'Escape') {
        if (selectionMode) {
          e.preventDefault();
          clearSelection();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectionMode, handleSelectAll, clearSelection]);

  // Handle card click - support both file and folder navigation
  const handleCardClick = useCallback(
    (index: number, shiftKey = false) => {
      const item = displayItems[index];
      if (!item) return;

      if (selectionMode) {
        if (item.isDir) {
          toast.info('文件夹暂不支持批量选择，请进入文件夹后操作');
          return;
        }
        if (shiftKey && lastSelectedIndexRef.current !== null) {
          // Shift+click range selection
          const start = Math.min(lastSelectedIndexRef.current, index);
          const end = Math.max(lastSelectedIndexRef.current, index);
          const rangeIds = displayItems
            .slice(start, end + 1)
            .filter(it => !it.isDir)
            .map(it => it.id);
          setSelectedIds(prev => {
            const next = new Set(prev);
            rangeIds.forEach(id => next.add(id));
            return next;
          });
        } else {
          toggleSelect(item.id);
          lastSelectedIndexRef.current = index;
        }
      } else {
        if (item.isDir) {
          // Navigate into folder - support in all tabs including favorite
          navigateToDir(item.relativePath || null);
        } else {
          // Prevent reopening modal if just closed (avoid event bubble)
          const now = Date.now();
          if (now - modalCloseTimeRef.current < MODAL_CLOSE_DEBOUNCE) {
            console.log('[handleCardClick] Ignoring click - modal just closed');
            return;
          }
          // 在打开 Modal 前，立即冻结当前状态
          const frozenDisplay = displayItems;
          const frozenFiles = frozenDisplay.filter(item => !item.isDir);
          console.log('[handleCardClick] Freezing state before opening Modal:', {
            totalItems: frozenDisplay.length,
            fileItems: frozenFiles.length,
          });
          setFrozenDisplayItemsForModal(frozenDisplay);
          setFrozenModalItems(frozenFiles);
          // Open media modal
          setSelectedIndex(index);
        }
      }
    },
    [displayItems, selectionMode, toggleSelect, navigateToDir]
  );

  // Freeze modal items and index mapping when modal is open to prevent index mismatch
  // when displayItems changes during infinite scroll
  const [frozenModalItems, setFrozenModalItems] = React.useState<MediaItem[]>([]);
  const [frozenDisplayItemsForModal, setFrozenDisplayItemsForModal] = React.useState<MediaItem[]>(
    []
  );

  // Get items for modal (filter out folders) - only files
  const modalItems =
    selectedIndex !== null ? frozenModalItems : displayItems.filter(item => !item.isDir);

  // Calculate modal index: find position of file in modal items list
  const getModalIndex = useCallback(
    (displayIndex: number): number => {
      // Get the item at displayIndex
      const displayItemsToSearch =
        selectedIndex !== null ? frozenDisplayItemsForModal : displayItems;
      const item = displayItemsToSearch[displayIndex];
      if (!item || item.isDir) return 0;

      // Find the position of this item in modalItems (only files)
      const itemsToSearch =
        selectedIndex !== null ? frozenModalItems : displayItems.filter(it => !it.isDir);
      const modalIndex = itemsToSearch.findIndex(it => it.id === item.id);
      return modalIndex >= 0 ? modalIndex : 0;
    },
    [displayItems, frozenDisplayItemsForModal, frozenModalItems, selectedIndex]
  );

  // Handle modal index change: convert modal index back to display index
  const handleModalIndexChange = useCallback(
    (modalIdx: number) => {
      const itemsToSearch = selectedIndex !== null ? frozenDisplayItemsForModal : displayItems;
      const fileItems = itemsToSearch.filter(item => !item.isDir);
      const file = fileItems[modalIdx];

      if (file) {
        // Find this file's index in displayItems
        const displayIdx = itemsToSearch.findIndex(it => it.id === file.id);
        if (displayIdx >= 0) {
          setSelectedIndex(displayIdx);
        }
      }
    },
    [displayItems, frozenDisplayItemsForModal, selectedIndex]
  );

  // Clear frozen state when modal closes
  React.useEffect(() => {
    if (selectedIndex === null) {
      // Modal is closing, clear frozen state
      setFrozenDisplayItemsForModal([]);
      setFrozenModalItems([]);
    }
  }, [selectedIndex]);

  // Bottom padding: only when bar is visible
  const showBottomBar = effectiveDir || selectionMode;
  const bottomPaddingHeight = showBottomBar ? (isMobile ? 96 : 88) : 0;

  return (
    <div ref={galleryContainerRef}>
      <Tabs
        tab={tab}
        setTab={setTab}
        groupByFolder={groupByFolder}
        onToggleGroupByFolder={() => setGroupByFolder(prev => !prev)}
        effectiveDir={effectiveDir}
        onGoBack={goBack}
        selectionMode={selectionMode}
        onToggleSelectionMode={() => setSelectionMode(s => !s)}
        selectedCount={selectedIds.size}
        onDeleteSelected={deleteSelected}
        onClearSelection={clearSelection}
        onDeselectAll={clearSelectedOnly}
        onRenameSelected={handleRenameSelected}
        singleSubdir={singleSubdir}
        onFlattenDirectory={handleFlattenDirectory}
        hasFolders={hasFolders}
        onSelectAll={handleSelectAll}
        totalSelectableCount={selectableCount}
      />

      {effectiveDir && <BreadcrumbNav currentPath={effectiveDir} onNavigate={navigateToDir} />}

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
        {dirItems.length > 0 && (
          <div className="gallery-summary" aria-live="polite">
            <div className="gallery-summary-left">
              <span className="gallery-summary-count">共 {displayItems.length} 项</span>
              <span className="gallery-summary-meta">
                {displayItems.filter(i => i.isDir).length > 0 &&
                  `${displayItems.filter(i => i.isDir).length} 个文件夹`}
                {displayItems.filter(i => i.isDir).length > 0 &&
                  displayItems.filter(i => !i.isDir).length > 0 &&
                  ' · '}
                {displayItems.filter(i => !i.isDir).length > 0 &&
                  `${displayItems.filter(i => !i.isDir).length} 个文件`}
              </span>
            </div>
            {hasActiveFilter && (
              <div className="gallery-summary-filters">
                {showFoldersOnly && <span className="summary-chip">仅文件夹</span>}
                {showFilesOnly && <span className="summary-chip">仅文件</span>}
                {(minSize > 0 || maxSize !== Infinity) && (
                  <span className="summary-chip">
                    大小 {minSize}–{maxSize === Infinity ? '∞' : maxSize} MB
                  </span>
                )}
                <button
                  type="button"
                  className="summary-clear"
                  onClick={() => {
                    setShowFoldersOnly(false);
                    setShowFilesOnly(false);
                    setMinSize(0);
                    setMaxSize(Infinity);
                  }}
                >
                  清除筛选
                </button>
              </div>
            )}
          </div>
        )}

        {dirItems.length === 0 && loadingMore ? (
          <SkeletonLoader count={12} />
        ) : (
          <FileGallery
            items={displayItems}
            selectionMode={selectionMode}
            effectiveDir={effectiveDir}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onCardClick={handleCardClick}
            onCardLongPress={handleCardLongPress}
            onToggleFavorite={handleToggleFavorite}
            emptyState={
              hasActiveFilter && dirItems.length > 0
                ? {
                    icon: '⌕',
                    title: '没有符合筛选条件的内容',
                    description: '试试放宽大小范围，或切换“全部/文件夹/文件”。',
                    actionLabel: '清除筛选',
                    onAction: () => {
                      setShowFoldersOnly(false);
                      setShowFilesOnly(false);
                      setMinSize(0);
                      setMaxSize(Infinity);
                    },
                  }
                : tab === 'favorite'
                  ? {
                      icon: '★',
                      title: '还没有收藏',
                      description: '在浏览时点亮星标，喜欢的影像会出现在这里。',
                      actionLabel: '去浏览全部',
                      onAction: () => setTab('all'),
                    }
                  : {
                      icon: '▢',
                      title: effectiveDir ? '这个文件夹是空的' : '这里还没有内容',
                      description: effectiveDir
                        ? '可以返回上一级继续浏览。'
                        : '当媒体被扫描到后，会出现在这里。',
                    }
            }
          />
        )}

        <div className="gallery-footer">
          {loadingMore && dirItems.length > 0 && (
            <div className="gallery-status loading">正在加载更多…</div>
          )}
          {!hasMore && dirItems.length > 0 && (
            <div className="gallery-status gallery-end">— 已经到底了 —</div>
          )}
          {!loadingMore && hasMore && dirItems.length > 0 && (
            <button type="button" className="gallery-load-more" onClick={loadMoreItems}>
              加载更多
            </button>
          )}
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
              loadMoreItems();
            }
          }}
          onClose={() => {
            modalCloseTimeRef.current = Date.now();
            // 关闭 Modal 时，滚动到当前查看的媒体项
            if (selectedIndex !== null && frozenDisplayItemsForModal.length > 0) {
              // 获取当前查看的媒体项
              const currentItem = frozenDisplayItemsForModal[selectedIndex];
              // 在实时的 displayItems 中找到对应的项
              const currentDisplayIndex = displayItems.findIndex(
                item => item.id === currentItem.id
              );
              if (currentDisplayIndex >= 0) {
                // 使用 scrollIntoView 将元素滚动到可视区
                requestAnimationFrame(() => {
                  const selector = `[data-item-id="${currentItem.id}"]`;
                  const element = document.querySelector(selector);
                  if (element) {
                    // 使用 block: 'center' 将元素居中显示，而不是 'nearest'
                    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                });
              }
            }
            setSelectedIndex(null);
          }}
          onToggleFavorite={handleToggleFavorite}
          onRemoveItem={(id: string) => {
            modalCloseTimeRef.current = Date.now();
            setSelectedIndex(null);
            if (effectiveDir) setDirItems(prev => prev.filter(it => it.id !== id));
            if (onRemoveItems) onRemoveItems([id]);
            else onRemoveItem(id);
            // Clear cache when content changes
            clearDirCache();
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
  );
}
