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
    v.addEventListener('loadedmetadata', () => setDuration(v.duration || 0))
    v.addEventListener('timeupdate', () => setCurrent(v.currentTime || 0))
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
    if (target && target.closest && target.closest('.video-controls, .close, .exit-fullscreen')) {
      touchingControlRef.current = true
      return
    }
    touchingControlRef.current = false
    e.stopPropagation()
    touchStartYRef.current = e.touches[0].clientY
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchingControlRef.current) {
      touchingControlRef.current = false
      return
    }
    if (transitioning) return
    e.stopPropagation()
    if (touchStartYRef.current == null) return
    const delta = e.changedTouches[0].clientY - touchStartYRef.current
    const now = Date.now()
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
        <div className="topbar" style={{ position: 'fixed', top: '12px', right: '12px', zIndex: 80, display: 'flex', gap: 8 }}>
          <div className="dislike" onClick={(e) => { e.stopPropagation(); if (!disliking) doDislike() }} style={{ color: '#ff6b6b', opacity: disliking ? 0.5 : 1, cursor: disliking ? 'default' : 'pointer' }}>{disliking ? '删除中…' : '删除'}</div>
          <div className="exit-fullscreen" onClick={() => { document.exitFullscreen?.(); setIsFullscreen(false); }} aria-label="Exit fullscreen">
            🔍
          </div>
          <div className="close" onClick={() => { document.exitFullscreen?.(); onClose(); }} style={{ marginLeft: 6 }}>
            关闭
          </div>
        </div>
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
                  <video ref={onVideoRef} src={item.url} playsInline preload="auto" muted style={{ maxWidth: '100%', pointerEvents: 'none' }} />
                </div>
              )}
            </div>

            {/* target item shown during transition */}
            {transitioning && targetIndex !== null && (
              <div
                className={`slide-item target ${direction === 'next' ? 'enter-from-bottom' : 'enter-from-top'} ${entering ? 'entering' : ''}`}
                style={{ transitionDuration: `${targetIsImage(targetIndex) ? 0 : TRANS_DUR}ms`, zIndex: entering ? 3 : 1 }}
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
              style={{ background: 'transparent', color: 'inherit', border: 'none' }}
            >
              {playing ? 'Pause' : 'Play'}
            </button>
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.01}
              value={current}
              onChange={(e) => seekTo(Number(e.target.value))}
              style={{ flex: 1, margin: '0 8px' }}
            />
            <button onClick={toggleFullscreen} aria-label="Toggle fullscreen" style={{ background: 'transparent', color: 'inherit', border: 'none' }}>
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            </button>
          </div>
        )}
        <div className="modal-caption">
          {item.name} ({index + 1}/{items.length})
        </div>
      </div>
    </div>
  )
}
