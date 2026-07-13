import React from 'react'
import ImageViewer from './ImageViewer'
import { useToast, useConfirm } from '../hooks/useToast'

type Item = {
  id: string
  name: string
  url: string
  type: 'image' | 'video'
}

export default function Modal({
  items,
  index,
  onIndexChange,
  onClose,
  onRemoveItem,
  onNeedMoreItems,
  onToggleFavorite,
}: {
  items: any[] // MediaItem[] but with url guaranteed (filtered by parent)
  index: number
  onIndexChange: (i: number) => void
  onClose: () => void
  onRemoveItem?: (id: string) => void
  onNeedMoreItems?: () => void  // 当用户试图超出范围时触发
  onToggleFavorite?: (path: string, isFavorite: boolean) => void  // 收藏切换回调
}) {
  const toast = useToast()
  const confirm = useConfirm()
  const mediaRef = React.useRef<HTMLVideoElement | HTMLImageElement | null>(null)
  const innerRef = React.useRef<HTMLDivElement | null>(null)
  const touchStartYRef = React.useRef<number | null>(null)
  const touchingControlRef = React.useRef(false)
  const lastNavTimeRef = React.useRef(0)
  const NAV_COOLDOWN = 400
  
  // Gesture and touch event refs
  const touchStartXRef = React.useRef(0)
  const longPressMoveTrackRef = React.useRef({ x: 0, y: 0, hasMoved: false })
  const longPressTimerRef = React.useRef<number | null>(null)
  const doubleTapTimerRef = React.useRef<number | null>(null)
  const doubleTapCountRef = React.useRef(0)
  const controlsTimeoutRef = React.useRef<number | null>(null)
  const isMultiTouchRef = React.useRef(false)  // Track if multi-touch is active
  const TOUCH_MOVE_THRESHOLD = 10 // 移动超过 10 像素则认为是平移，不触发长按

  const [isFullscreen, setIsFullscreen] = React.useState(false)
  const [playing, setPlaying] = React.useState(false)
  const [duration, setDuration] = React.useState(0)
  const [current, setCurrent] = React.useState(0)
  const [disliking, setDisliking] = React.useState(false)
  const [showControls, setShowControls] = React.useState(true)
  const [isGestureActive, setIsGestureActive] = React.useState(false)
  const [showLoadingDuringSwipe, setShowLoadingDuringSwipe] = React.useState(false)

  const item = items[index]
  
  // 防护：如果 items 为空或 index 超出范围，返回空组件
  if (!item) {
    return <div className="modal" onClick={onClose}></div>
  }
  
  const currentIsImage = item.type === 'image'
  const targetIsImage = (targetIndex: number | null) => (targetIndex !== null ? items[targetIndex].type === 'image' : false)

  // Storage key for video playback positions
  const getStorageKey = (itemId: string) => `video_position_${itemId}`

  // Load saved playback position from localStorage
  const getSavedPosition = (itemId: string): number => {
    try {
      const saved = localStorage.getItem(getStorageKey(itemId))
      return saved ? parseFloat(saved) : 0
    } catch (e) {
      return 0
    }
  }

  // Save playback position to localStorage
  const savePosition = (itemId: string, position: number) => {
    try {
      localStorage.setItem(getStorageKey(itemId), position.toString())
    } catch (e) {
      // ignore storage errors
    }
  }

  // No preloading: all preload/prefetch logic removed per request

  React.useEffect(() => {
    function onFullChange() {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFullChange)
    return () => document.removeEventListener('fullscreenchange', onFullChange)
  }, [])


  // prevent background scrolling while modal is open
  React.useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  // --- smooth navigation with CSS slide; keep fullscreen active during navigation ---
  const [transitioning, setTransitioning] = React.useState(false)
  const [targetIndex, setTargetIndex] = React.useState<number | null>(null)
  const [direction, setDirection] = React.useState<'next' | 'prev' | null>(null)
  const [entering, setEntering] = React.useState(false)
  const TRANS_DUR = 320

  function doNavigate(newIndex: number, dir: 'next' | 'prev') {
    if (transitioning) return
    // set navigation timestamp to avoid immediate subsequent navigations
    lastNavTimeRef.current = Date.now()
    // debug: log navigation direction
    try { console.debug('doNavigate', { newIndex, dir }) } catch (e) {}
    setTargetIndex(newIndex)
    setDirection(dir)
    setTransitioning(true)
    setEntering(false)
    setShowLoadingDuringSwipe(true)
    // Reset video playback state for next item
    setCurrent(0)
    setDuration(0)

    // ensure initial transform is applied before we toggle entering
    requestAnimationFrame(() => {
      // read layout to force style flush
      try { innerRef.current?.getBoundingClientRect() } catch (e) {}
      requestAnimationFrame(() => setEntering(true))
    })

    setTimeout(() => {
      onIndexChange(newIndex)
      setTransitioning(false)
      setEntering(false)
      setTargetIndex(null)
      setDirection(null)
      setShowLoadingDuringSwipe(false)
      // try to play new video if present
      setTimeout(() => {
        const v = mediaRef.current as unknown as HTMLVideoElement | null
        if (v && !v.paused) return
        if (v) v.play().catch(() => {})
      }, 50)
    }, TRANS_DUR)
  }
  function next() {
    if (index < items.length - 1) {
      doNavigate(index + 1, 'next')
    } else if (index === items.length - 1) {
      // 用户试图继续下滑，但已到达最后一项 - 触发加载更多
      onNeedMoreItems?.()
    }
  }
  function prev() {
    if (index > 0) {
      doNavigate(index - 1, 'prev')
    }
    // 无需处理上滑超出范围的情况，因为没有"前面还有数据"的概念
  }

  function toggleFullscreen() {
    const el = mediaRef.current as unknown as HTMLElement | null
    const target = el || innerRef.current
    if (!target) return
    if (!document.fullscreenElement) {
      target.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen().catch(() => {})
    }
  }

  function onVideoRef(v: HTMLVideoElement | null) {
    if (v) {
      mediaRef.current = v
    }
  }

  function seekTo(seconds: number) {
    const v = mediaRef.current as unknown as HTMLVideoElement | null
    if (!v) return
    const validTime = Math.max(0, Math.min(seconds, v.duration || 0))
    v.currentTime = validTime
    // Update UI immediately during drag
    setCurrent(validTime)
  }

  // Setup video event listeners with proper cleanup
  React.useEffect(() => {
    const v = mediaRef.current as unknown as HTMLVideoElement | null
    if (!v || item.type === 'image') return

    // Create event handlers
    const handlePlay = () => setPlaying(true)
    const handlePause = () => setPlaying(false)
    const handleLoadedMetadata = () => {
      setDuration(v.duration || 0)
      // Reset current time to 0 on new video load
      setCurrent(0)
      // Restore saved playback position when metadata is loaded
      const savedPos = getSavedPosition(item.id)
      if (savedPos > 0 && savedPos < v.duration) {
        v.currentTime = savedPos
        setCurrent(savedPos)
      }
    }
    const handleTimeUpdate = () => {
      const currentTime = v.currentTime || 0
      // Always update current time display
      setCurrent(currentTime)
      // Save position periodically (skip if dragging to reduce writes)
      if (!isDraggingProgressRef.current && Math.round(currentTime) % 1 === 0) {
        savePosition(item.id, currentTime)
      }
    }

    // Add event listeners
    v.addEventListener('play', handlePlay)
    v.addEventListener('pause', handlePause)
    v.addEventListener('loadedmetadata', handleLoadedMetadata)
    v.addEventListener('timeupdate', handleTimeUpdate)

    // Cleanup: remove event listeners when video changes
    return () => {
      v.removeEventListener('play', handlePlay)
      v.removeEventListener('pause', handlePause)
      v.removeEventListener('loadedmetadata', handleLoadedMetadata)
      v.removeEventListener('timeupdate', handleTimeUpdate)
    }
  }, [item.id, item.type])

  // Progress bar interaction handlers (mouse/touch drag)
  const getTimeFromEvent = (clientX: number): number => {
    if (!progressBarRef.current) return 0
    const rect = progressBarRef.current.getBoundingClientRect()
    // Account for padding: 12px on both sides = 24px total
    const paddingX = 12
    const clickX = clientX - rect.left - paddingX
    const usableWidth = rect.width - paddingX * 2
    const percentage = Math.max(0, Math.min(1, clickX / usableWidth))
    return percentage * (duration || 0)
  }

  const handleProgressMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    isDraggingProgressRef.current = true
    const v = mediaRef.current as unknown as HTMLVideoElement | null
    if (v) videoBeforeDragTimeRef.current = v.currentTime
    seekTo(getTimeFromEvent(e.clientX))
    resetControlsTimeout()
  }

  const handleProgressTouchStart = (e: React.TouchEvent) => {
    e.preventDefault()
    e.stopPropagation()
    isDraggingProgressRef.current = true
    const v = mediaRef.current as unknown as HTMLVideoElement | null
    if (v) videoBeforeDragTimeRef.current = v.currentTime
    seekTo(getTimeFromEvent(e.touches[0].clientX))
    resetControlsTimeout()
  }

  // Global handlers for drag end and move
  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingProgressRef.current) return
      e.preventDefault()
      seekTo(getTimeFromEvent(e.clientX))
    }

    const handleMouseUp = () => {
      if (isDraggingProgressRef.current) {
        // Save position after dragging ends
        const v = mediaRef.current as unknown as HTMLVideoElement | null
        if (v) savePosition(item.id, v.currentTime)
      }
      isDraggingProgressRef.current = false
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDraggingProgressRef.current) return
      e.preventDefault()
      seekTo(getTimeFromEvent(e.touches[0].clientX))
    }

    const handleTouchEnd = () => {
      if (isDraggingProgressRef.current) {
        // Save position after dragging ends
        const v = mediaRef.current as unknown as HTMLVideoElement | null
        if (v) savePosition(item.id, v.currentTime)
      }
      isDraggingProgressRef.current = false
    }

    if (isDraggingProgressRef.current) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.addEventListener('touchmove', handleTouchMove, { passive: false })
      document.addEventListener('touchend', handleTouchEnd)
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('touchmove', handleTouchMove)
      document.removeEventListener('touchend', handleTouchEnd)
    }
  }, [duration, item.id])

  // Auto fullscreen when modal mounts; exit on unmount
  React.useEffect(() => {
    const t = setTimeout(() => {
      try {
        toggleFullscreen()
        const v = mediaRef.current as unknown as HTMLVideoElement | null
        if (item.type === 'video' && v) v.play().catch(() => {})
      } catch (e) {}
    }, 8)

    // cleanup when modal unmounts
    return () => {
      clearTimeout(t)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
    // intentionally only run on mount/unmount to keep fullscreen during item changes
  }, [])

  // keyboard navigation
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (transitioning) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown') next()
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') prev()
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, items, transitioning])

  function onTouchStart(e: React.TouchEvent) {
    // 立即阻止默认行为，防止文本选择、放大等浏览器默认行为
    e.preventDefault()
    
    // 如果是多点触控（捏合），标记并取消长按，让 ImageViewer 处理
    if (e.touches.length > 1) {
      isMultiTouchRef.current = true
      // 立即取消长按定时器
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current)
        longPressTimerRef.current = null
      }
      return
    }
    
    // 单指触控，重置多触标记
    isMultiTouchRef.current = false
    
    // if touch starts on a control (close button or video controls), don't treat it as navigation
    const target = e.target as HTMLElement
    if (target && target.closest && target.closest('.video-controls, .topbar')) {
      touchingControlRef.current = true
      resetControlsTimeout()
      return
    }
    touchingControlRef.current = false
    e.stopPropagation()
    
    // 记录触摸开始位置，用于检测是否移动
    const startX = e.touches[0].clientX
    const startY = e.touches[0].clientY
    touchStartXRef.current = startX
    touchStartYRef.current = startY
    
    // 初始化长按移动追踪
    longPressMoveTrackRef.current = { x: startX, y: startY, hasMoved: false }
    
    resetControlsTimeout()

    // 处理长按删除（1秒），但要检测是否在平移或多触
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current)
    longPressTimerRef.current = window.setTimeout(() => {
      // 只在没有移动过、没有多触、且不在删除中的情况下才执行删除
      if (!longPressMoveTrackRef.current.hasMoved && !isMultiTouchRef.current && !disliking && onRemoveItem) {
        // 使用同步 ask() 方法立即显示确认对话框
        confirm.ask(
          '确定标记为"不喜欢"并将文件移至回收目录吗？',
          '删除确认',
          {
            isDangerous: true,
            onConfirm: () => {
              performDislike()
            }
          }
        )
      }
      longPressTimerRef.current = null
    }, 1000)
  }
  function onTouchMove(e: React.TouchEvent) {
    // 检测多点触控（捏合操作开始）
    if (e.touches.length > 1) {
      isMultiTouchRef.current = true
      // 立即取消长按定时器，防止多点触控中的长按删除
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current)
        longPressTimerRef.current = null
      }
      return
    }
    
    // 单指移动，检测是否超过移动阈值
    if (e.touches.length === 1 && longPressTimerRef.current) {
      const deltaX = Math.abs(e.touches[0].clientX - longPressMoveTrackRef.current.x)
      const deltaY = Math.abs(e.touches[0].clientY - longPressMoveTrackRef.current.y)
      const totalDelta = Math.sqrt(deltaX * deltaX + deltaY * deltaY)
      
      if (totalDelta > TOUCH_MOVE_THRESHOLD) {
        // 移动超过阈值，标记为已移动，取消长按定时器
        longPressMoveTrackRef.current.hasMoved = true
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current)
          longPressTimerRef.current = null
        }
      }
    }
  }

  function onTouchEnd(e: React.TouchEvent) {
    // 清除长按计时器
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }

    if (touchingControlRef.current) {
      touchingControlRef.current = false
      return
    }
    
    // 如果捏合手势活跃，不处理导航
    if (isGestureActive) {
      touchStartYRef.current = null
      touchStartXRef.current = 0
      return
    }
    
    if (transitioning) return
    e.stopPropagation()

    // 检测移动距离 - 如果移动超过阈值，说明是平移/滑动，不是长按
    const deltaX = Math.abs(e.changedTouches[0].clientX - touchStartXRef.current)
    const deltaY = Math.abs(e.changedTouches[0].clientY - (touchStartYRef.current ?? 0))
    const totalDelta = Math.sqrt(deltaX * deltaX + deltaY * deltaY)
    
    // 处理双击关闭
    const now = Date.now()
    if (!doubleTapTimerRef.current) {
      doubleTapCountRef.current = 1
      doubleTapTimerRef.current = window.setTimeout(() => {
        doubleTapCountRef.current = 0
        doubleTapTimerRef.current = null
      }, 300)
    } else {
      doubleTapCountRef.current++
      if (doubleTapCountRef.current === 2) {
        // 双击关闭 - 阻止事件穿透，并确保将最新的索引传回父组件
        e.stopPropagation()
        e.preventDefault()
        clearTimeout(doubleTapTimerRef.current)
        doubleTapTimerRef.current = null
        doubleTapCountRef.current = 0
        document.exitFullscreen?.()
        // 在关闭前，确保将当前索引同步到父组件
        onIndexChange(index)
        onClose()
        return
      }
    }

    if (touchStartYRef.current == null) return
    const deltaSwipe = e.changedTouches[0].clientY - touchStartYRef.current
    if (Math.abs(deltaSwipe) > 50 && now - lastNavTimeRef.current > NAV_COOLDOWN) {
      // only prevent default if we actually perform a swipe navigation
      e.preventDefault()
      if (deltaSwipe < 0) next()
      else prev()
      lastNavTimeRef.current = now
    }
    touchStartYRef.current = null
    touchStartXRef.current = 0
  }

  // Progress bar drag state
  const progressBarRef = React.useRef<HTMLDivElement | null>(null)
  const isDraggingProgressRef = React.useRef(false)
  const videoBeforeDragTimeRef = React.useRef(0)

  const resetControlsTimeout = () => {
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    setShowControls(true)
    controlsTimeoutRef.current = window.setTimeout(() => {
      setShowControls(false)
    }, 3000)
  }

  React.useEffect(() => {
    resetControlsTimeout()
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    }
  }, [])

  // 实际执行删除的逻辑
  async function performDislike(){
    if (disliking) return
    if (!onRemoveItem) return
    setDisliking(true)
    try{
      // 使用 relativePath 而不是 id，确保收藏 tab 中的文件也能正确删除
      const deletePayload = item.relativePath 
        ? { path: item.relativePath }
        : { id: item.id }
      
      const res = await fetch('/api/dislike', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(deletePayload)
      })
      const data = await res.json().catch(()=>({}))
      if (!res.ok) {
        toast.error('移除失败: ' + (data?.error || res.status))
        setDisliking(false)
        return
      }
      // inform parent to remove from UI and close modal
      onRemoveItem(item.id)
      toast.success('已标记为"不喜欢"，文件已移动到回收目录')
    }catch(e){
      console.error('dislike failed', e)
      toast.error('移除失败')
    }finally{
      setDisliking(false)
    }
  }

  // 弹出确认对话框后删除
  async function doDislike(){
    if (disliking) return
    if (!onRemoveItem) return
    const confirmed = await confirm.show(
      '确定标记为"不喜欢"并将文件移至回收目录吗？',
      '删除确认',
      { isDangerous: true }
    )
    if (!confirmed) return
    performDislike()
  }

  function onWheel(e: React.WheelEvent) {
    if (transitioning) return
    e.stopPropagation()
    e.preventDefault()
    const now = Date.now()
    if (Math.abs(e.deltaY) > 30 && now - lastNavTimeRef.current > NAV_COOLDOWN) {
      if (e.deltaY > 0) next()
      else prev()
      lastNavTimeRef.current = now
    }
  }
  return (
    <div className="modal" onClick={onClose}>
      <div
        className={`modal-inner ${isFullscreen ? 'is-fullscreen' : ''}`}
        ref={innerRef}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onWheel={onWheel}
        style={{
          userSelect: 'none',
          WebkitUserSelect: 'none',
          WebkitTouchCallout: 'none',
          touchAction: 'manipulation',
        }}
      >
        {/* 顶部快速访问按钮 - 需要时可开启 */}
        {false && (
        <div 
          className="topbar" 
          style={{ 
            position: 'fixed', 
            top: 0,
            right: 0,
            zIndex: 80, 
            display: 'flex', 
            alignItems: 'center',
            gap: '2px',
            padding: '8px 8px',
            paddingTop: `max(8px, env(safe-area-inset-top))`,
            background: `linear-gradient(to bottom, rgba(0,0,0,0.4), transparent)`,
            transition: `opacity 0.2s ease-in-out`,
            opacity: showControls ? 1 : 0,
            pointerEvents: showControls ? 'auto' : 'none',
            whiteSpace: 'nowrap'
          }}
        >
          <button
            className="control-btn dislike-btn"
            onClick={(e) => { e.stopPropagation(); if (!disliking) doDislike() }}
            disabled={disliking}
            aria-label="Delete item"
            title="删除"
            style={{
              padding: '8px 10px',
              minWidth: '40px',
              minHeight: '40px',
              background: 'rgba(255,107,107,0.2)',
              border: 'none',
              color: '#ff6b6b',
              cursor: disliking ? 'default' : 'pointer',
              opacity: disliking ? 0.5 : 1,
              fontSize: '18px',
              borderRadius: '4px',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1
            }}
          >
            {disliking ? '⏳' : '🗑️'}
          </button>
          <button
            className="control-btn exit-fullscreen"
            onClick={() => { document.exitFullscreen?.(); setIsFullscreen(false); }}
            aria-label="Exit fullscreen"
            title="退出全屏"
            style={{
              padding: '8px 10px',
              minWidth: '40px',
              minHeight: '40px',
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              color: '#fff',
              cursor: 'pointer',
              fontSize: '18px',
              borderRadius: '4px',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1
            }}
          >
            🔍
          </button>
          <button
            className="control-btn close"
            onClick={() => { document.exitFullscreen?.(); onClose(); }}
            aria-label="Close modal"
            title="关闭"
            style={{
              padding: '8px 10px',
              minWidth: '40px',
              minHeight: '40px',
              background: 'rgba(255,255,255,0.1)',
              border: 'none',
              color: '#fff',
              cursor: 'pointer',
              fontSize: '18px',
              borderRadius: '4px',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1
            }}
          >
            ✕
          </button>
        </div>
        )}
        <div className="modal-body">
          <div className="slide-container">
            {/* current item */}
            <div
              className={`slide-item current ${transitioning ? (direction === 'prev' ? 'move-up' : 'move-down') : 'active'}`}
              style={{ transitionDuration: `${currentIsImage ? 0 : TRANS_DUR}ms` }}
            >
              {item.type === 'image' ? (
                <div className="image-wrap" ref={(el) => (mediaRef.current = el as any)}>
                  <ImageViewer 
                    src={item.url} 
                    alt={item.name}
                    onGestureStart={() => setIsGestureActive(true)}
                    onGestureEnd={() => setIsGestureActive(false)}
                  />
                </div>
              ) : (
                <div className="video-wrap">
                  <video ref={onVideoRef} src={item.url} playsInline preload="auto" style={{ maxWidth: '100%', pointerEvents: 'none' }} />
                </div>
              )}
            </div>

            {/* target item shown during transition */}
            {transitioning && targetIndex !== null && (
              <div
                className={`slide-item target ${direction === 'next' ? 'enter-from-bottom' : 'enter-from-top'} ${entering ? 'entering' : ''}`}
                style={{ transitionDuration: `${targetIsImage(targetIndex) ? 0 : TRANS_DUR}ms`, zIndex: 2 }}
              >
                {items[targetIndex].type === 'image' ? (
                  <div className="image-wrap">
                    <img src={items[targetIndex].url} alt={items[targetIndex].name} />
                  </div>
                ) : (
                  // show a neutral placeholder during transition (no thumbnail fetch)
                  <div className="image-wrap poster-placeholder" aria-hidden="true" />
                )}
              </div>
            )}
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
                  justifyContent: 'center'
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
                    animation: 'spin 0.8s linear infinite'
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
                {/* Filled progress */}
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    height: '100%',
                    width: `${duration > 0 ? (current / duration) * 100 : 0}%`,
                    background: '#ef4444',
                    borderRadius: '3px',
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
                    const v = mediaRef.current as unknown as HTMLVideoElement | null
                    if (!v) return
                    if (v.paused) v.play()
                    else v.pause()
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
                <div style={{ fontSize: '13px', fontVariantNumeric: 'tabular-nums', minWidth: '60px' }}>
                  {Math.floor(current / 60)}:{String(Math.floor(current % 60)).padStart(2, '0')} / {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, '0')}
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
        <div className="modal-caption" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
          <span>{item.name} ({index + 1}/{items.length})</span>
          {onToggleFavorite && item.relativePath && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onToggleFavorite(item.relativePath, !item.isFavorite)
              }}
              style={{
                background: 'rgba(255,255,255,0.15)',
                border: 'none',
                borderRadius: '50%',
                width: 36,
                height: 36,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '20px',
                color: '#fff',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.25)'
                ;(e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.1)'
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.15)'
                ;(e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)'
              }}
              title={item.isFavorite ? '取消收藏' : '加入收藏'}
              aria-label={item.isFavorite ? '取消收藏' : '加入收藏'}
            >
              {item.isFavorite ? '⭐' : '☆'}
            </button>
          )}
        </div>
        
        {/* 手势提示 - 首次进入时显示 */}
        {showControls && (
          <div
            style={{
              position: 'fixed',
              bottom: 'calc(80px + env(safe-area-inset-bottom))',
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(0,0,0,0.7)',
              color: '#fff',
              padding: '8px 12px',
              borderRadius: '6px',
              fontSize: '12px',
              whiteSpace: 'nowrap',
              zIndex: 75,
              pointerEvents: 'none',
              animation: 'fadeInOut 4s ease-in-out'
            }}
          >
            💡 双击关闭 | 长按删除 | 上下滑动切换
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
  )
}
