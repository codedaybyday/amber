import React, { useRef, useState } from 'react';

interface ImageViewerProps {
  src: string;
  alt?: string;
  onGestureStart?: () => void;
  onGestureEnd?: () => void;
}

export default function ImageViewer({ src, alt, onGestureStart, onGestureEnd }: ImageViewerProps) {
  const [scale, setScale] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const touchDistanceRef = useRef(0);
  const initialScaleRef = useRef(1);
  const touchStartXRef = useRef(0);
  const touchStartYRef = useRef(0);
  const panStartXRef = useRef(0);
  const panStartYRef = useRef(0);
  const isMultiTouchRef = useRef(false);

  // 重置缩放和平移
  const resetView = () => {
    setScale(1);
    setPanX(0);
    setPanY(0);
    setIsPanning(false);
  };

  // 处理捏合手势（缩放）和平移
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // 两根手指 - 捏合缩放
      isMultiTouchRef.current = true;
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
      touchDistanceRef.current = distance;
      initialScaleRef.current = scale;
      onGestureStart?.();
      e.preventDefault();
    } else if (e.touches.length === 1) {
      // 一根手指
      isMultiTouchRef.current = false;
      touchStartXRef.current = e.touches[0].clientX;
      touchStartYRef.current = e.touches[0].clientY;

      if (scale > 1) {
        // 已缩放 - 准备平移
        panStartXRef.current = panX;
        panStartYRef.current = panY;
        setIsPanning(true);
        onGestureStart?.();
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // 捏合缩放
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);

      const scaleRatio = distance / touchDistanceRef.current;
      const newScale = Math.max(1, Math.min(4, initialScaleRef.current * scaleRatio));
      setScale(newScale);
      e.preventDefault();
    } else if (e.touches.length === 1 && isPanning && scale > 1) {
      // 单手指平移（仅在缩放状态下）
      const deltaX = e.touches[0].clientX - touchStartXRef.current;
      const deltaY = e.touches[0].clientY - touchStartYRef.current;

      // 计算图片实际可平移的范围
      const container = containerRef.current;
      if (!container) return;

      const maxPanX = ((container.clientWidth / 2) * (scale - 1)) / scale;
      const maxPanY = ((container.clientHeight / 2) * (scale - 1)) / scale;

      const newPanX = Math.max(-maxPanX, Math.min(maxPanX, panStartXRef.current + deltaX));
      const newPanY = Math.max(-maxPanY, Math.min(maxPanY, panStartYRef.current + deltaY));

      setPanX(newPanX);
      setPanY(newPanY);
      e.preventDefault();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length === 0) {
      // 所有手指都抬起
      isMultiTouchRef.current = false;
      setIsPanning(false);
      onGestureEnd?.();
      // 如果缩放小于1.2，重置为1
      if (scale < 1.2) {
        resetView();
      }
    } else if (e.touches.length === 1 && isMultiTouchRef.current) {
      // 从两根手指变为一根 - 继续单手指平移
      isMultiTouchRef.current = false;
      touchStartXRef.current = e.touches[0].clientX;
      touchStartYRef.current = e.touches[0].clientY;
      panStartXRef.current = panX;
      panStartYRef.current = panY;
      if (scale > 1) {
        setIsPanning(true);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    // 禁用滚轮缩放，避免与页面滚动冲突
  };

  const handleDoubleClick = () => {
    if (scale > 1) {
      resetView();
    } else {
      setScale(2);
    }
  };

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        position: 'relative',
        touchAction: 'none',
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
      onDoubleClick={handleDoubleClick}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        style={{
          maxWidth: '90vw',
          maxHeight: '90vh',
          objectFit: 'contain',
          display: 'block',
          transform: `scale(${scale}) translate(${panX}px, ${panY}px)`,
          transformOrigin: 'center',
          transition: isPanning ? 'none' : 'transform 0.15s ease-out',
          cursor: scale > 1 ? 'grab' : 'default',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          MozUserSelect: 'none',
          msUserSelect: 'none',
          WebkitTouchCallout: 'none',
        }}
      />
      {scale > 1 && (
        <div
          style={{
            position: 'absolute',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0, 0, 0, 0.7)',
            color: '#fff',
            padding: '8px 12px',
            borderRadius: '6px',
            fontSize: '12px',
            pointerEvents: 'none',
          }}
        >
          缩放 {Math.round(scale * 100)}% | 双击关闭 | 捏合调整
        </div>
      )}
    </div>
  );
}
