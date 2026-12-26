import React from 'react';
import ImageViewer from './ImageViewer';
import { useToast, useConfirm } from '../hooks/useToast';
import { apiFetch, AuthError, API } from '../lib/api';

// 临时关闭热力图能力：heatmap 的 tick 每秒上报一次 + stats 每 10s 轮询，
// 是限流配额（15min/1000）的主要消耗源。恢复时改回 true 即可。
const HEATMAP_ENABLED: boolean = false;

export default function Modal({
  items,
  index,
  onIndexChange,
  onClose,
  onRemoveItem,
  onNeedMoreItems,
  onToggleFavorite,
}: {
  items: any[]; // MediaItem[] but with url guaranteed (filtered by parent)
  index: number;
  onIndexChange: (i: number) => void;
  onClose: () => void;
  onRemoveItem?: (id: string) => void;
  onNeedMoreItems?: () => void; // 当用户试图超出范围时触发
  onToggleFavorite?: (path: string, isFavorite: boolean) => void; // 收藏切换回调
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const mediaRef = React.useRef<HTMLVideoElement | HTMLImageElement | null>(null);
  const innerRef = React.useRef<HTMLDivElement | null>(null);
  const touchStartYRef = React.useRef<number | null>(null);
  const touchingControlRef = React.useRef(false);
  const lastNavTimeRef = React.useRef(0);
  const NAV_COOLDOWN = 400;

  // Playback tracking refs
  const playCountSentRef = React.useRef(false); // prevent duplicate play count sends
  const tickSecondRef = React.useRef(-1); // last second sent as tick

  // Gesture and touch event refs
  const touchStartXRef = React.useRef(0);
  const longPressMoveTrackRef = React.useRef({ x: 0, y: 0, hasMoved: false });
  const longPressTimerRef = React.useRef<number | null>(null);
  const doubleTapTimerRef = React.useRef<number | null>(null);
  const doubleTapCountRef = React.useRef(0);
  const controlsTimeoutRef = React.useRef<number | null>(null);
  const playingRef = React.useRef(false); // 镜像 playing 状态，供定时器闭包读取，避免陈旧闭包
  const isMultiTouchRef = React.useRef(false); // Track if multi-touch is active
  const TOUCH_MOVE_THRESHOLD = 10; // 移动超过 10 像素则认为是平移，不触发长按

  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [playing, setPlaying] = React.useState(false);
  const [duration, setDuration] = React.useState(0);
  const [current, setCurrent] = React.useState(0);
  const [disliking, setDisliking] = React.useState(false);
  const [showControls, setShowControls] = React.useState(true);
  const [isGestureActive, setIsGestureActive] = React.useState(false);
  const [showLoadingDuringSwipe, setShowLoadingDuringSwipe] = React.useState(false);
  const [justNavigated, setJustNavigated] = React.useState(false); // 抑制 onIndexChange 后的二次过渡
  const [showHint, setShowHint] = React.useState(() => {
    try {
      return localStorage.getItem('amber.viewerHintSeen') !== '1';
    } catch {
      return true;
    }
  });
  const transitioningRef = React.useRef(false); // 同步 transitioning 状态给事件回调
  const skipPositionRestoreRef = React.useRef(false); // 滑动切换时跳过进度恢复
  const [posterVisible, setPosterVisible] = React.useState(true); // 封面可见（首帧渲染后隐藏）
  const [heatmapData, setHeatmapData] = React.useState<number[] | null>(null); // 播放热力图

  // 手势跟随：抖音式滑动切换
  const [dragY, setDragY] = React.useState(0); // 当前手指位移 (px)
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStartTimeRef = React.useRef(0);
  const containerHeightRef = React.useRef(window.innerHeight);

  const item = items[index];

  const currentIsImage = item?.type === 'image';
  const targetIsImage = (targetIndex: number | null) =>
    targetIndex !== null ? items[targetIndex]?.type === 'image' : false;

  // Storage key for video playback positions
  const getStorageKey = (itemId: string) => `video_position_${itemId}`;

  // Load saved playback position from localStorage
  const getSavedPosition = (itemId: string): number => {
    try {
      const saved = localStorage.getItem(getStorageKey(itemId));
      return saved ? parseFloat(saved) : 0;
    } catch (e) {
      return 0;
    }
  };

  // Save playback position to localStorage
  const savePosition = (itemId: string, position: number) => {
    try {
      localStorage.setItem(getStorageKey(itemId), position.toString());
    } catch (e) {
      // ignore storage errors
    }
  };

  // No preloading: all preload/prefetch logic removed per request

  React.useEffect(() => {
    function onFullChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFullChange);
    return () => document.removeEventListener('fullscreenchange', onFullChange);
  }, []);

  // prevent background scrolling while modal is open
  React.useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // --- smooth navigation with CSS slide; keep fullscreen active during navigation ---
  const [transitioning, setTransitioning] = React.useState(false);
  const [targetIndex, setTargetIndex] = React.useState<number | null>(null);
  const [direction, setDirection] = React.useState<'next' | 'prev' | null>(null);
  const [entering, setEntering] = React.useState(false);
  const TRANS_DUR = 320;

  function doNavigate(newIndex: number, dir: 'next' | 'prev') {
    if (transitioning) return;
    // Reset playback tracking for new video
    playCountSentRef.current = false;
    tickSecondRef.current = -1;
    // set navigation timestamp to avoid immediate subsequent navigations
    lastNavTimeRef.current = Date.now();
    // debug: log navigation direction
    try {
      console.debug('doNavigate', { newIndex, dir });
    } catch {
      /* debug logging must not break navigation */
    }
    setTargetIndex(newIndex);
    setDirection(dir);
    setTransitioning(true);
    transitioningRef.current = true;
    setEntering(false);
    setShowLoadingDuringSwipe(false);
    // Reset video playback state for next item
    setPlaying(false);
    skipPositionRestoreRef.current = true;
    setPosterVisible(true);
    setCurrent(0);
    setDuration(0);

    // ensure initial transform is applied before we toggle entering
    requestAnimationFrame(() => {
      // read layout to force style flush
      try {
        innerRef.current?.getBoundingClientRect();
      } catch {
        /* force layout only */
      }
      requestAnimationFrame(() => setEntering(true));
    });

    setTimeout(() => {
      // 先禁止当前 slide-item 的 CSS 过渡，避免二次动画
      setJustNavigated(true);
      onIndexChange(newIndex);
      setTransitioning(false);
      transitioningRef.current = false;
      setEntering(false);
      setTargetIndex(null);
      setDirection(null);
      setShowLoadingDuringSwipe(false);
      setDragY(0);
      setIsDragging(false);
      // 下一帧恢复过渡
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setJustNavigated(false));
      });
      // try to play new video if present
      setTimeout(() => {
        const v = mediaRef.current as unknown as HTMLVideoElement | null;
        if (v && !v.paused) return;
        if (v) v.play().catch(() => {});
      }, 50);
    }, TRANS_DUR);
  }
  function next() {
    if (index < items.length - 1) {
      doNavigate(index + 1, 'next');
    } else if (index === items.length - 1) {
      // 用户试图继续下滑，但已到达最后一项 - 触发加载更多
      onNeedMoreItems?.();
    }
  }
  function prev() {
    if (index > 0) {
      doNavigate(index - 1, 'prev');
    }
    // 无需处理上滑超出范围的情况，因为没有"前面还有数据"的概念
  }

  function toggleFullscreen() {
    const el = mediaRef.current as unknown as HTMLElement | null;
    const target = el || innerRef.current;
    if (!target) return;
    if (!document.fullscreenElement) {
      target.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  function onVideoRef(v: HTMLVideoElement | null) {
    if (v) {
      mediaRef.current = v;
    }
  }

  function seekTo(seconds: number) {
    const v = mediaRef.current as unknown as HTMLVideoElement | null;
    if (!v) return;
    const validTime = Math.max(0, Math.min(seconds, v.duration || 0));
    v.currentTime = validTime;
    // Update UI immediately during drag
    setCurrent(validTime);
  }

  // Setup video event listeners with proper cleanup
  React.useEffect(() => {
    const v = mediaRef.current as unknown as HTMLVideoElement | null;
    if (!v || item.type === 'image') return;

    // Create event handlers
    const handlePlay = () => {
      setPlaying(true);
      playingRef.current = true;
      // 开始播放即启动隐藏计时，无操作则 3 秒后自动淡出控件
      resetControlsTimeout();
    };
    const handlePause = () => {
      setPlaying(false);
      playingRef.current = false;
      // 暂停时立即显示控件，方便用户操作进度/播放
      resetControlsTimeout();
    };
    const handleLoadedMetadata = () => {
      setDuration(v.duration || 0);
      // Reset current time to 0 on new video load
      setCurrent(0);
      // Restore saved playback position when metadata is loaded
      const savedPos = getSavedPosition(item.id);
      const shouldSkip = skipPositionRestoreRef.current;
      skipPositionRestoreRef.current = false;
      if (!shouldSkip && savedPos > 0 && savedPos < v.duration) {
        v.currentTime = savedPos;
        setCurrent(savedPos);
      }
    };
    const handleTimeUpdate = () => {
      const currentTime = v.currentTime || 0;
      // Always update current time display
      setCurrent(currentTime);
      // 首帧渲染后隐藏封面
      if (v.readyState >= 2 && !transitioningRef.current) setPosterVisible(false);

      // ── Playback tracking ──────────────────────────────────────────
      // Send play count once on first real playback
      if (!playCountSentRef.current && currentTime > 0.1 && item.relativePath) {
        playCountSentRef.current = true;
        apiFetch('/api/playback/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: item.relativePath }),
        }).catch(() => {});
      }

      // Send tick for heatmap (one per second)
      if (HEATMAP_ENABLED) {
        const sec = Math.floor(currentTime);
        if (sec >= 0 && sec !== tickSecondRef.current && item.relativePath) {
          tickSecondRef.current = sec;
          apiFetch('/api/playback/tick', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: item.relativePath, second: sec }),
          }).catch(() => {});
        }
      }

      // Save position periodically (skip if dragging to reduce writes)
      if (!isDraggingProgressRef.current && Math.round(currentTime) % 1 === 0) {
        savePosition(item.id, currentTime);
      }
    };

    // Add event listeners
    v.addEventListener('play', handlePlay);
    v.addEventListener('pause', handlePause);
    v.addEventListener('timeupdate', handleTimeUpdate);

    // loadedmetadata may fire during React commit (before effects run)
    // for fast-loading local videos. Check readyState to avoid missing it.
    if (v.readyState >= 1) {
      handleLoadedMetadata();
    } else {
      v.addEventListener('loadedmetadata', handleLoadedMetadata);
    }

    // Cleanup: remove event listeners when video changes
    return () => {
      v.removeEventListener('play', handlePlay);
      v.removeEventListener('pause', handlePause);
      v.removeEventListener('loadedmetadata', handleLoadedMetadata);
      v.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [item.id, item.type]);

  // Fetch heatmap data when video item changes
  React.useEffect(() => {
    if (!HEATMAP_ENABLED || item.type !== 'video' || !item.relativePath) {
      setHeatmapData(null);
      return;
    }

    const fetchHeatmap = () => {
      apiFetch(`/api/playback/stats?path=${encodeURIComponent(item.relativePath)}`)
        .then(r => r.json())
        .then(data => {
          setHeatmapData(data.heatmap ?? null);
        })
        .catch(() => {});
    };

    fetchHeatmap();

    // Refresh heatmap periodically during playback
    const interval = setInterval(fetchHeatmap, 10000);
    return () => clearInterval(interval);
  }, [item.id, item.type, item.relativePath]);

  // Progress bar interaction handlers (mouse/touch drag)
  const getTimeFromEvent = (clientX: number): number => {
    if (!progressBarRef.current) return 0;
    const rect = progressBarRef.current.getBoundingClientRect();
    // Account for padding: 12px on both sides = 24px total
    const paddingX = 12;
    const clickX = clientX - rect.left - paddingX;
    const usableWidth = rect.width - paddingX * 2;
    const percentage = Math.max(0, Math.min(1, clickX / usableWidth));
    return percentage * (duration || 0);
  };

  const handleProgressMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingProgressRef.current = true;
    const v = mediaRef.current as unknown as HTMLVideoElement | null;
    if (v) videoBeforeDragTimeRef.current = v.currentTime;
    seekTo(getTimeFromEvent(e.clientX));
    resetControlsTimeout();
  };

  const handleProgressTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isDraggingProgressRef.current = true;
    const v = mediaRef.current as unknown as HTMLVideoElement | null;
    if (v) videoBeforeDragTimeRef.current = v.currentTime;
    seekTo(getTimeFromEvent(e.touches[0].clientX));
    resetControlsTimeout();
  };

  // Global handlers for drag end and move
  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingProgressRef.current) return;
      e.preventDefault();
      seekTo(getTimeFromEvent(e.clientX));
    };

    const handleMouseUp = () => {
      if (isDraggingProgressRef.current) {
        // Save position after dragging ends
        const v = mediaRef.current as unknown as HTMLVideoElement | null;
        if (v) savePosition(item.id, v.currentTime);
      }
      isDraggingProgressRef.current = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDraggingProgressRef.current) return;
      e.preventDefault();
      seekTo(getTimeFromEvent(e.touches[0].clientX));
    };

    const handleTouchEnd = () => {
      if (isDraggingProgressRef.current) {
        // Save position after dragging ends
        const v = mediaRef.current as unknown as HTMLVideoElement | null;
        if (v) savePosition(item.id, v.currentTime);
      }
      isDraggingProgressRef.current = false;
    };

    if (isDraggingProgressRef.current) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('touchmove', handleTouchMove, { passive: false });
      document.addEventListener('touchend', handleTouchEnd);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, [duration, item.id]);

  // Auto fullscreen when modal mounts; exit on unmount
  React.useEffect(() => {
    const t = setTimeout(() => {
      try {
        toggleFullscreen();
        const v = mediaRef.current as unknown as HTMLVideoElement | null;
        if (item.type === 'video' && v) v.play().catch(() => {});
      } catch {
        /* fullscreen / autoplay may be blocked by the browser */
      }
    }, 8);

    // cleanup when modal unmounts
    return () => {
      clearTimeout(t);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
    // intentionally only run on mount/unmount to keep fullscreen during item changes
  }, []);

  // keyboard navigation
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (transitioning) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        (e.target as HTMLElement | null)?.isContentEditable
      )
        return;
      if (
        [
          'ArrowDown',
          'PageDown',
          'ArrowRight',
          'ArrowUp',
          'PageUp',
          'ArrowLeft',
          'Escape',
        ].includes(e.key)
      ) {
        if (showHint) {
          setShowHint(false);
          try {
            localStorage.setItem('amber.viewerHintSeen', '1');
          } catch (err: any) {
            console.log(err);
          }
        }
      }
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'ArrowLeft') prev();
      else if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, items, transitioning]);

  function onTouchStart(e: React.TouchEvent) {
    // 立即阻止默认行为，防止文本选择、放大等浏览器默认行为
    e.preventDefault();
    if (showHint) {
      setShowHint(false);
      try {
        localStorage.setItem('amber.viewerHintSeen', '1');
      } catch (err: any) {
        console.log(err);
      }
    }

    // 如果是多点触控（捏合），标记并取消长按，让 ImageViewer 处理
    if (e.touches.length > 1) {
      isMultiTouchRef.current = true;
      // 立即取消长按定时器
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      return;
    }

    // 单指触控，重置多触标记
    isMultiTouchRef.current = false;

    // if touch starts on a control (close button or video controls), don't treat it as navigation
    const target = e.target as HTMLElement;
    if (target && target.closest && target.closest('.video-controls, .topbar')) {
      touchingControlRef.current = true;
      resetControlsTimeout();
      return;
    }
    touchingControlRef.current = false;
    e.stopPropagation();

    // 记录触摸开始位置，用于检测是否移动
    const startX = e.touches[0].clientX;
    const startY = e.touches[0].clientY;
    touchStartXRef.current = startX;
    touchStartYRef.current = startY;
    dragStartTimeRef.current = Date.now();
    containerHeightRef.current = window.innerHeight;

    // 初始化长按移动追踪
    longPressMoveTrackRef.current = { x: startX, y: startY, hasMoved: false };

    resetControlsTimeout();

    // 处理长按删除（1秒），但要检测是否在平移或多触
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      // 只在没有移动过、没有多触、且不在删除中的情况下才执行删除
      if (
        !longPressMoveTrackRef.current.hasMoved &&
        !isMultiTouchRef.current &&
        !disliking &&
        onRemoveItem
      ) {
        // 使用同步 ask() 方法立即显示确认对话框
        confirm.ask('确定标记为"不喜欢"吗？', '删除确认', {
          isDangerous: true,
          onConfirm: () => {
            performDislike();
          },
        });
      }
      longPressTimerRef.current = null;
    }, 1000);
  }
  function onTouchMove(e: React.TouchEvent) {
    // 检测多点触控（捏合操作开始）
    if (e.touches.length > 1) {
      isMultiTouchRef.current = true;
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      return;
    }

    // 单指移动，检测是否达到滑动阈值
    if (e.touches.length === 1 && longPressTimerRef.current) {
      const deltaX = Math.abs(e.touches[0].clientX - longPressMoveTrackRef.current.x);
      const deltaY = Math.abs(e.touches[0].clientY - longPressMoveTrackRef.current.y);
      const totalDelta = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

      if (totalDelta > TOUCH_MOVE_THRESHOLD) {
        longPressMoveTrackRef.current.hasMoved = true;
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
      }
    }

    // 手势跟随：实时更新 dragY，视频跟随手指移动
    if (
      !touchingControlRef.current &&
      !isMultiTouchRef.current &&
      !isGestureActive &&
      !transitioning &&
      touchStartYRef.current !== null
    ) {
      const rawDeltaY = e.touches[0].clientY - touchStartYRef.current;

      // 边界保护：不能滑出第一项或最后一项
      let clampedDeltaY = rawDeltaY;
      if (rawDeltaY > 0 && index === 0) {
        // 第一项向下拉：橡皮筋效果（30% 阻力）
        clampedDeltaY = rawDeltaY * 0.3;
      } else if (rawDeltaY < 0 && index >= items.length - 1) {
        // 最后一项向上拉：橡皮筋效果
        clampedDeltaY = rawDeltaY * 0.3;
      }

      setDragY(clampedDeltaY);
      setIsDragging(true);
      e.preventDefault();
    }
  }

  function onTouchEnd(e: React.TouchEvent) {
    // 清除长按计时器
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    if (touchingControlRef.current) {
      touchingControlRef.current = false;
      return;
    }

    // 如果捏合手势活跃，不处理导航
    if (isGestureActive) {
      touchStartYRef.current = null;
      touchStartXRef.current = 0;
      return;
    }

    if (transitioning) return;
    e.stopPropagation();

    // 处理双击关闭（仅在非拖拽时）
    const now = Date.now();

    // 如果正在拖拽，处理手势跟随的吸附/回弹
    if (isDragging) {
      e.preventDefault();
      const rawDeltaY = e.changedTouches[0].clientY - (touchStartYRef.current ?? 0);
      const elapsed = now - dragStartTimeRef.current;
      const velocity = elapsed > 0 ? Math.abs(rawDeltaY) / elapsed : 0; // px/ms
      const pct =
        containerHeightRef.current > 0 ? Math.abs(rawDeltaY) / containerHeightRef.current : 0;

      // 判定切换：位移 > 30% 或 速度 > 0.5 px/ms
      const shouldCommit = pct > 0.3 || velocity > 0.5;

      if (shouldCommit) {
        if (rawDeltaY < 0 && index < items.length - 1) {
          // 向上滑 → 下一个
          doNavigate(index + 1, 'next');
        } else if (rawDeltaY > 0 && index > 0) {
          // 向下滑 → 上一个
          doNavigate(index - 1, 'prev');
        } else {
          // 边界外，回弹
          setIsDragging(false);
          setDragY(0);
        }
      } else {
        // 位移不够，回弹到原位
        setIsDragging(false);
        setDragY(0);
      }
      touchStartYRef.current = null;
      touchStartXRef.current = 0;
      return;
    }

    // 非拖拽：双击检测
    if (!doubleTapTimerRef.current) {
      doubleTapCountRef.current = 1;
      doubleTapTimerRef.current = window.setTimeout(() => {
        doubleTapCountRef.current = 0;
        doubleTapTimerRef.current = null;
      }, 300);
    } else {
      doubleTapCountRef.current++;
      if (doubleTapCountRef.current === 2) {
        e.stopPropagation();
        e.preventDefault();
        clearTimeout(doubleTapTimerRef.current);
        doubleTapTimerRef.current = null;
        doubleTapCountRef.current = 0;
        document.exitFullscreen?.();
        onIndexChange(index);
        onClose();
        return;
      }
    }

    touchStartYRef.current = null;
    touchStartXRef.current = 0;
  }

  // Progress bar drag state
  const progressBarRef = React.useRef<HTMLDivElement | null>(null);
  const isDraggingProgressRef = React.useRef(false);
  const videoBeforeDragTimeRef = React.useRef(0);

  const resetControlsTimeout = () => {
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(true);
    // 播放中自动隐藏：3 秒无操作后淡出控件，避免遮挡画面
    // 暂停时保持显示，方便用户操作进度/播放按钮
    if (playingRef.current) {
      controlsTimeoutRef.current = window.setTimeout(() => {
        setShowControls(false);
      }, 3000);
    }
  };

  React.useEffect(() => {
    resetControlsTimeout();
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, []);

  // 实际执行删除的逻辑
  async function performDislike() {
    if (disliking) return;
    if (!onRemoveItem) return;
    setDisliking(true);
    try {
      // 使用 relativePath 而不是 id，确保收藏 tab 中的文件也能正确删除
      const deletePayload = item.relativePath ? { path: item.relativePath } : { id: item.id };

      const res = await apiFetch(API.listItem.dislike, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(deletePayload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error('移除失败: ' + (data?.error || res.status));
        setDisliking(false);
        return;
      }
      // inform parent to remove from UI and close modal
      onRemoveItem(item.id);
      toast.success('已标记为"不喜欢"');
    } catch (e) {
      if (e instanceof AuthError) return;
      console.error('dislike failed', e);
      toast.error('移除失败');
    } finally {
      setDisliking(false);
    }
  }

  // 弹出确认对话框后删除
  async function doDislike() {
    if (disliking) return;
    if (!onRemoveItem) return;
    const confirmed = await confirm.show('确定标记为"不喜欢"吗？', '删除确认', {
      isDangerous: true,
    });
    if (!confirmed) return;
    performDislike();
  }

  function onMouseMove() {
    // 桌面端：鼠标移动时显示控件。
    // 若已显示则不重置计时（停止移动 3s 后自然隐藏），避免移动期间永不退隐；
    // 若已隐藏则立即显示并启动隐藏计时。
    if (!showControls) {
      resetControlsTimeout();
    } else if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
      controlsTimeoutRef.current = window.setTimeout(() => setShowControls(false), 3000);
    }
  }
  function onWheel(e: React.WheelEvent) {
    if (transitioning) return;
    e.stopPropagation();
    e.preventDefault();
    const now = Date.now();
    if (Math.abs(e.deltaY) > 30 && now - lastNavTimeRef.current > NAV_COOLDOWN) {
      if (e.deltaY > 0) next();
      else prev();
      lastNavTimeRef.current = now;
    }
  }

  const handleViewerNavNext = e => {
    e.stopPropagation();
    if (showHint) {
      setShowHint(false);
      try {
        localStorage.setItem('amber.viewerHintSeen', '1');
      } catch (err: any) {
        console.log(err);
      }
    }
    next();
  };

  const handleViewNavPrev = e => {
    e.stopPropagation();
    if (showHint) {
      setShowHint(false);
      try {
        localStorage.setItem('amber.viewerHintSeen', '1');
      } catch (err: any) {
        console.log(err);
      }
    }
    prev();
  };

  return (
    <div className="modal" onClick={onClose}>
      <div
        className={`modal-inner ${isFullscreen ? 'is-fullscreen' : ''}`}
        ref={innerRef}
        onClick={e => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onWheel={onWheel}
        onMouseMove={onMouseMove}
        style={{
          userSelect: 'none',
          WebkitUserSelect: 'none',
          WebkitTouchCallout: 'none',
          touchAction: 'manipulation',
        }}
      >
        {/* 顶部快速访问按钮 - 需要时可开启 */}

        {showControls && (
          <div className="topbar viewer-topbar">
            <div className="viewer-topbar-left">
              {onRemoveItem && (
                <button
                  className="viewer-icon-btn viewer-icon-btn-danger"
                  onClick={e => {
                    e.stopPropagation();
                    doDislike();
                  }}
                  aria-label="移入回收目录"
                  disabled={disliking}
                  title="移入回收目录"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    aria-hidden="true"
                  >
                    <path d="M4 7h16" />
                    <path d="M9 7V5h6v2" />
                    <path d="M7 7l1 12h8l1-12" />
                  </svg>
                </button>
              )}
              {items.length > 1 && (
                <span
                  className="viewer-counter"
                  aria-label={`第 ${index + 1} 项，共 ${items.length} 项`}
                >
                  {index + 1} / {items.length}
                </span>
              )}
            </div>
            <div className="viewer-topbar-right">
              {onToggleFavorite && item.relativePath && (
                <button
                  className={`viewer-icon-btn ${item.isFavorite ? 'is-favorite' : ''}`}
                  onClick={e => {
                    e.stopPropagation();
                    if (onToggleFavorite && item.relativePath)
                      onToggleFavorite(item.relativePath, !item.isFavorite);
                  }}
                  aria-label={item.isFavorite ? '取消收藏' : '加入收藏'}
                  aria-pressed={!!item.isFavorite}
                  title={item.isFavorite ? '取消收藏' : '加入收藏'}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path
                      d="M12 3.8l2.7 5.47 6.03.88-4.36 4.25 1.03 6-5.4-2.84L6.6 20.4l1.03-6L3.27 10.15l6.03-.88L12 3.8z"
                      fill={item.isFavorite ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              )}
              <button
                className="viewer-icon-btn"
                onClick={e => {
                  e.stopPropagation();
                  toggleFullscreen();
                }}
                aria-label={isFullscreen ? '退出全屏' : '全屏'}
                title={isFullscreen ? '退出全屏' : '全屏'}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  aria-hidden="true"
                >
                  {isFullscreen ? (
                    <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
                  ) : (
                    <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
                  )}
                </svg>
              </button>
              <button
                className="viewer-icon-btn"
                onClick={() => {
                  document.exitFullscreen?.();
                  onClose();
                }}
                aria-label="关闭"
                title="关闭 (Esc)"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
          </div>
        )}
        <div className="modal-body">
          {items.length > 1 && showControls && (
            <>
              <button
                type="button"
                className="viewer-nav viewer-nav-prev"
                onClick={handleViewNavPrev}
                aria-label="上一项"
                title="上一项 (←)"
                disabled={index === 0 || transitioning}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <button
                type="button"
                className="viewer-nav viewer-nav-next"
                onClick={handleViewerNavNext}
                aria-label="下一项"
                title="下一项 (→)"
                disabled={transitioning}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            </>
          )}
          <div
            className="slide-container"
            style={{
              transform: `translateY(${dragY}px)`,
              transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.25, 0.1, 0.25, 1)',
              // 拖拽时允许内容溢出容器边界，让下一项从底部露出
              overflow: isDragging ? 'visible' : undefined,
              contain: isDragging ? 'none' : undefined,
            }}
          >
            {/* 拖拽时下一项预览 — target 类定位在 translateY(100%) 视口下方 */}
            {isDragging &&
              dragY < 0 &&
              index < items.length - 1 &&
              (() => {
                const preview = items[index + 1];
                const previewSrc =
                  preview.type === 'image' ? preview.url : preview.thumb || preview.url;
                const isVideo = preview.type === 'video';
                return (
                  <div
                    className="slide-item target"
                    style={{
                      zIndex: 0,
                      transition: 'none',
                      opacity: Math.min(1, Math.abs(dragY) / 150),
                      background: '#000',
                    }}
                  >
                    {isVideo ? (
                      <div className="video-wrap">
                        <img
                          src={previewSrc}
                          alt={preview.name}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                      </div>
                    ) : (
                      <div className="image-wrap">
                        <img src={previewSrc} alt={preview.name} />
                      </div>
                    )}
                  </div>
                );
              })()}
            {/* 拖拽时上一项预览 — enter-from-top 定位在 translateY(-100%) 视口上方 */}
            {isDragging &&
              dragY > 0 &&
              index > 0 &&
              (() => {
                const preview = items[index - 1];
                const previewSrc =
                  preview.type === 'image' ? preview.url : preview.thumb || preview.url;
                const isVideo = preview.type === 'video';
                return (
                  <div
                    className="slide-item target enter-from-top"
                    style={{
                      zIndex: 0,
                      transition: 'none',
                      opacity: Math.min(1, Math.abs(dragY) / 150),
                      background: '#000',
                    }}
                  >
                    {isVideo ? (
                      <div className="video-wrap">
                        <img
                          src={previewSrc}
                          alt={preview.name}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                      </div>
                    ) : (
                      <div className="image-wrap">
                        <img src={previewSrc} alt={preview.name} />
                      </div>
                    )}
                  </div>
                );
              })()}
            {/* current item */}
            <div
              className={`slide-item current ${transitioning ? (direction === 'prev' ? 'move-up' : 'move-down') : 'active'}`}
              style={{
                transitionDuration: `${currentIsImage ? 0 : TRANS_DUR}ms`,
                transition: isDragging || justNavigated ? 'none' : undefined,
              }}
            >
              {item.type === 'image' ? (
                <div className="image-wrap" ref={el => (mediaRef.current = el as any)}>
                  <ImageViewer
                    src={item.url}
                    alt={item.name}
                    onGestureStart={() => setIsGestureActive(true)}
                    onGestureEnd={() => setIsGestureActive(false)}
                  />
                </div>
              ) : (
                <div className="video-wrap" style={{ position: 'relative', background: '#000' }}>
                  <video
                    ref={onVideoRef}
                    src={item.url}
                    playsInline
                    preload="auto"
                    style={{ maxWidth: '100%', pointerEvents: 'none' }}
                  />
                  {/* 封面覆盖层 — 视频渲染首帧后隐藏 */}
                  {posterVisible && item.thumb && (
                    <img
                      src={item.thumb}
                      alt=""
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        transition: 'opacity 0.15s',
                        opacity: 1,
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            {/* target item shown during transition */}
            {transitioning &&
              targetIndex !== null &&
              (() => {
                const t = items[targetIndex];
                const tSrc = t.type === 'image' ? t.url : t.thumb || t.url;
                return (
                  <div
                    className={`slide-item target ${direction === 'next' ? 'enter-from-bottom' : 'enter-from-top'} ${entering ? 'entering' : ''}`}
                    style={{
                      transitionDuration: `${targetIsImage(targetIndex) ? 0 : TRANS_DUR}ms`,
                      zIndex: 2,
                      background: '#000',
                    }}
                  >
                    {t.type === 'video' ? (
                      <div className="video-wrap">
                        <img
                          src={tSrc}
                          alt={t.name}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                      </div>
                    ) : (
                      <div className="image-wrap">
                        <img src={tSrc} alt={t.name} />
                      </div>
                    )}
                  </div>
                );
              })()}
            {/* Loading indicator shown during swipe transition */}
            {showLoadingDuringSwipe && (
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  zIndex: 99,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    width: '40px',
                    height: '40px',
                    border: '3px solid rgba(255,255,255,0.3)',
                    borderTop: '3px solid #fff',
                    borderRadius: '50%',
                    animation: 'spin 0.8s linear infinite',
                  }}
                />
              </div>
            )}
          </div>
        </div>
        {/* Fixed controls so they stay visible even when video is taller than viewport */}
        {item.type === 'video' && (
          <div
            className="video-controls"
            style={{
              position: 'fixed',
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 70,
              display: 'flex',
              flexDirection: 'column',
              background: 'linear-gradient(to top, rgba(0,0,0,0.8), rgba(0,0,0,0.5), transparent)',
              color: '#fff',
              fontSize: '12px',
              paddingBottom: 'env(safe-area-inset-bottom)',
              transition: 'opacity 0.3s ease-in-out',
              opacity: showControls ? 1 : 0,
              pointerEvents: showControls ? 'auto' : 'none',
            }}
          >
            {/* Progress bar row - full width, takes up its own space */}
            <div
              ref={progressBarRef}
              onMouseDown={handleProgressMouseDown}
              onTouchStart={handleProgressTouchStart}
              style={{
                width: '100%',
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                cursor: 'pointer',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                padding: '8px 12px',
                boxSizing: 'border-box',
                position: 'relative',
              }}
            >
              {/* Progress track - simple and clean */}
              <div
                style={{
                  flex: 1,
                  height: '6px',
                  background: 'rgba(255,255,255,0.25)',
                  borderRadius: '3px',
                  overflow: 'visible',
                  position: 'relative',
                }}
              >
                {/* Heatmap overlay — div bars showing watch density.
                    Only render when duration is known so bars align to the
                    actual video timeline. (duration may be 0 when metadata
                    hasn't loaded yet — see readyState check in video effect.) */}
                {HEATMAP_ENABLED &&
                  duration > 0 &&
                  heatmapData &&
                  heatmapData.length > 0 &&
                  (() => {
                    const MAX_BARS = 400;
                    const videoSeconds = Math.ceil(duration);
                    // Align heatmap to video duration: pad with zeros for
                    // unwatched seconds so each bar maps to a proportional
                    // position on the timeline instead of stretching across
                    // the full width regardless of video length.
                    let aligned = heatmapData;
                    if (videoSeconds > heatmapData.length) {
                      aligned = [
                        ...heatmapData,
                        ...new Array(videoSeconds - heatmapData.length).fill(0),
                      ];
                    }
                    // Downsample for performance if too many buckets
                    let buckets = aligned;
                    if (aligned.length > MAX_BARS) {
                      const step = Math.ceil(aligned.length / MAX_BARS);
                      buckets = [];
                      for (let i = 0; i < aligned.length; i += step) {
                        let sum = 0;
                        for (let j = i; j < Math.min(i + step, aligned.length); j++)
                          sum += aligned[j];
                        buckets.push(sum);
                      }
                    }
                    const maxCount = Math.max(...buckets, 1);
                    return (
                      <div
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          right: 0,
                          bottom: 0,
                          display: 'flex',
                          alignItems: 'flex-end',
                          pointerEvents: 'none',
                          zIndex: 0,
                        }}
                      >
                        {buckets.map((count, i) => {
                          const heightPct = (count / maxCount) * 100;
                          return (
                            <div
                              key={i}
                              style={{
                                flex: 1,
                                height: `${heightPct}%`,
                                minWidth: 1,
                                background: count > 0 ? 'rgba(255, 255, 255, 0.35)' : 'transparent',
                                borderRadius: '0 0 1px 1px',
                              }}
                            />
                          );
                        })}
                      </div>
                    );
                  })()}

                {/* Filled progress */}
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    height: '100%',
                    width: `${duration > 0 ? (current / duration) * 100 : 0}%`,
                    background: 'var(--color-primary)',
                    borderRadius: '3px',
                    zIndex: 2,
                    transition: isDraggingProgressRef.current ? 'none' : 'width 0.1s linear',
                  }}
                />

                {/* Thumb - positioned inside track */}
                <div
                  style={{
                    position: 'absolute',
                    left: `${duration > 0 ? (current / duration) * 100 : 0}%`,
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: '12px',
                    height: '12px',
                    background: '#fff',
                    borderRadius: '50%',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.6)',
                    pointerEvents: 'none',
                    transition: isDraggingProgressRef.current ? 'none' : 'left 0.05s linear',
                    zIndex: 10,
                  }}
                />
              </div>
            </div>

            {/* Control buttons row */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  onClick={() => {
                    const v = mediaRef.current as unknown as HTMLVideoElement | null;
                    if (!v) return;
                    if (v.paused) v.play();
                    else v.pause();
                  }}
                  aria-label={playing ? 'Pause' : 'Play'}
                  style={{
                    background: 'transparent',
                    color: '#fff',
                    border: 'none',
                    cursor: 'pointer',
                    padding: '6px',
                    fontSize: '18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    lineHeight: 1,
                  }}
                >
                  {playing ? '⏸' : '▶'}
                </button>
                <div
                  style={{ fontSize: '13px', fontVariantNumeric: 'tabular-nums', minWidth: '60px' }}
                >
                  {Math.floor(current / 60)}:{String(Math.floor(current % 60)).padStart(2, '0')} /{' '}
                  {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, '0')}
                </div>
              </div>

              <button
                onClick={toggleFullscreen}
                aria-label="Toggle fullscreen"
                style={{
                  background: 'transparent',
                  color: '#fff',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '6px',
                  fontSize: '18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1,
                }}
              >
                {isFullscreen ? '🗖' : '⛶'}
              </button>
            </div>
          </div>
        )}
        <div className={`modal-caption ${showControls ? 'is-visible' : ''}`}>
          <span className="modal-caption-name" title={item.name}>
            {item.name}
          </span>
        </div>

        {/* 手势提示 - 首次进入时显示 */}
        {showHint && showControls && (
          <div className="viewer-hint" role="status">
            <span className="viewer-hint-desktop">←/→ 或 ↑/↓ 切换 · Esc 关闭 · 双击图片缩放</span>
            <span className="viewer-hint-mobile">上下滑动切换 · 双击关闭 · 长按删除</span>
          </div>
        )}

        <style>{`
          @keyframes fadeInOut {
            0% { opacity: 0; }
            20% { opacity: 1; }
            80% { opacity: 1; }
            100% { opacity: 0; }
          }
        `}</style>
      </div>
    </div>
  );
}
