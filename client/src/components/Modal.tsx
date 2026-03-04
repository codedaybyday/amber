import React from 'react'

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
}: {
  items: any[] // MediaItem[] but with url guaranteed (filtered by parent)
  index: number
  onIndexChange: (i: number) => void
  onClose: () => void
  onRemoveItem?: (id: string) => void
}) {
  const mediaRef = React.useRef<HTMLVideoElement | HTMLImageElement | null>(null)
  const innerRef = React.useRef<HTMLDivElement | null>(null)
  const touchStartYRef = React.useRef<number | null>(null)
  const touchingControlRef = React.useRef(false)
  const lastNavTimeRef = React.useRef(0)
  const NAV_COOLDOWN = 400

  const [isFullscreen, setIsFullscreen] = React.useState(false)
  const [playing, setPlaying] = React.useState(false)
  const [duration, setDuration] = React.useState(0)
  const [current, setCurrent] = React.useState(0)

  const item = items[index]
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
      // try to play new video if present
      setTimeout(() => {
        const v = mediaRef.current as unknown as HTMLVideoElement | null
        if (v && !v.paused) return
        if (v) v.play().catch(() => {})
      }, 50)
    }, TRANS_DUR)
  }
  function next() {
    if (index < items.length - 1) doNavigate(index + 1, 'next')
  }
  function prev() {
    if (index > 0) doNavigate(index - 1, 'prev')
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
    if (!v) return
    mediaRef.current = v
    v.addEventListener('play', () => setPlaying(true))
    v.addEventListener('pause', () => setPlaying(false))
    v.addEventListener('loadedmetadata', () => {
      setDuration(v.duration || 0)
      // Restore saved playback position when metadata is loaded
      const savedPos = getSavedPosition(item.id)
      if (savedPos > 0 && savedPos < v.duration) {
        v.currentTime = savedPos
      }
    })
    v.addEventListener('timeupdate', () => {
      const currentTime = v.currentTime || 0
      setCurrent(currentTime)
      // Save position every second to avoid too frequent writes
      if (Math.round(currentTime) % 1 === 0) {
        savePosition(item.id, currentTime)
      }
    })
    // autoplay is triggered on mount / navigation finish
  }

  function seekTo(seconds: number) {
    const v = mediaRef.current as unknown as HTMLVideoElement | null
    if (!v) return
    v.currentTime = seconds
  }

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



  // play when item changes (no toggling fullscreen)
  React.useEffect(() => {
    const v = mediaRef.current as unknown as HTMLVideoElement | null
    if (item.type === 'video' && v) v.play().catch(() => {})
  }, [item])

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
    // if touch starts on a control (close button or video controls), don't treat it as navigation
    const target = e.target as HTMLElement
    if (target && target.closest && target.closest('.video-controls, .topbar')) {
      touchingControlRef.current = true
      resetControlsTimeout()
      return
    }
    touchingControlRef.current = false
    e.stopPropagation()
    touchStartYRef.current = e.touches[0].clientY
    resetControlsTimeout()

    // 处理长按删除（1秒）
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current)
    longPressTimerRef.current = window.setTimeout(() => {
      if (!disliking && onRemoveItem) {
        doDislike()
      }
      longPressTimerRef.current = null
    }, 1000)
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
    if (transitioning) return
    e.stopPropagation()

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
        // 双击关闭 - 阻止事件穿透
        e.stopPropagation()
        e.preventDefault()
        clearTimeout(doubleTapTimerRef.current)
        doubleTapTimerRef.current = null
        doubleTapCountRef.current = 0
        document.exitFullscreen?.()
        onClose()
        return
      }
    }

    if (touchStartYRef.current == null) return
    const delta = e.changedTouches[0].clientY - touchStartYRef.current
    if (Math.abs(delta) > 50 && now - lastNavTimeRef.current > NAV_COOLDOWN) {
      // only prevent default if we actually perform a swipe navigation
      e.preventDefault()
      if (delta < 0) next()
      else prev()
      lastNavTimeRef.current = now
    }
    touchStartYRef.current = null
  }

  const [disliking, setDisliking] = React.useState(false)
  const [showControls, setShowControls] = React.useState(true)
  const controlsTimeoutRef = React.useRef<number | null>(null)
  const doubleTapTimerRef = React.useRef<number | null>(null)
  const doubleTapCountRef = React.useRef(0)
  const longPressTimerRef = React.useRef<number | null>(null)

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

  async function doDislike(){
    if (disliking) return
    if (!onRemoveItem) return
    if (!confirm('确定标记为“不喜欢”并将文件移至回收目录吗？')) return
    setDisliking(true)
    try{
      const res = await fetch('/api/dislike', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id })
      })
      const data = await res.json().catch(()=>({}))
      if (!res.ok) {
        alert('移除失败: ' + (data?.error || res.status))
        setDisliking(false)
        return
      }
      // inform parent to remove from UI and close modal
      onRemoveItem(item.id)
      alert('已标记为“不喜欢”，文件已移动到回收目录')
    }catch(e){
      console.error('dislike failed', e)
      alert('移除失败')
    }finally{
      setDisliking(false)
    }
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
        onTouchMove={(e) => { e.stopPropagation(); e.preventDefault(); }}
        onTouchEnd={onTouchEnd}
        onWheel={onWheel}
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
                  <img src={item.url} alt={item.name} />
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
          </div>
        </div>
        {/* Fixed controls so they stay visible even when video is taller than viewport */}
        {item.type === 'video' && (
          <div
            className="video-controls"
            style={{
              position: 'fixed',
              left: '50%',
              bottom: 'calc(16px + env(safe-area-inset-bottom))',
              transform: 'translateX(-50%)',
              zIndex: 70,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 10px',
              background: 'rgba(0,0,0,0.45)',
              borderRadius: 8,
              color: '#fff',
              maxWidth: 'min(95vw, 760px)',
              fontSize: '12px',
            }}
          >
            <button
              onClick={() => {
                const v = mediaRef.current as unknown as HTMLVideoElement | null
                if (!v) return
                if (v.paused) v.play()
                else v.pause()
              }}
              aria-label={playing ? 'Pause' : 'Play'}
              style={{ background: 'transparent', color: 'inherit', border: 'none', cursor: 'pointer', padding: '2px 4px' }}
            >
              {playing ? '⏸' : '▶'}
            </button>
            <div style={{ minWidth: '40px', textAlign: 'center' }}>
              {Math.floor(current / 60)}:{String(Math.floor(current % 60)).padStart(2, '0')}
            </div>
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.01}
              value={current}
              onChange={(e) => seekTo(Number(e.target.value))}
              style={{ flex: 1, margin: '0 4px', minWidth: '100px' }}
            />
            <div style={{ minWidth: '40px', textAlign: 'center' }}>
              {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, '0')}
            </div>
            <button 
              onClick={toggleFullscreen} 
              aria-label="Toggle fullscreen" 
              style={{ background: 'transparent', color: 'inherit', border: 'none', cursor: 'pointer', padding: '2px 4px' }}
            >
              {isFullscreen ? '🗖' : '⛶'}
            </button>
          </div>
        )}
        <div className="modal-caption">
          {item.name} ({index + 1}/{items.length})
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
