import React, { useRef, useState } from 'react';
import { MediaItem, DEBUG_USE_PLACEHOLDERS } from './types';
import { API } from '../../lib/api';

interface FileCardProps {
  item: MediaItem;
  index: number;
  selectionMode: boolean;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onClick: (shiftKey?: boolean) => void;
  onLongPress?: (id: string) => void; // 长按回调（用于进入选择模式）
  onToggleFavorite?: (path: string, isFavorite: boolean) => void; // 收藏切换回调
}

// 调试模式：生成调试名称
function getDebugName(item: MediaItem): string {
  if (item.isDir) {
    return `📁 调试文件夹 ${item.id.slice(0, 8)}`;
  }
  if (item.type === 'video') {
    return `🎬 调试视频 ${item.id.slice(0, 8)}`;
  }
  return `🖼️ 调试图片 ${item.id.slice(0, 8)}`;
}

// 格式化文件大小
function formatFileSize(bytes?: number): string {
  if (bytes === undefined || bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

export function FileCard({
  item,
  // index,
  selectionMode,
  selected,
  onToggleSelect,
  onClick,
  onLongPress,
  onToggleFavorite,
}: FileCardProps) {
  const rel = item.relativePath || item.name;
  const thumbUrl = item.thumb || `${API.thumb}?path=${encodeURIComponent(rel)}`;
  const displayName = DEBUG_USE_PLACEHOLDERS ? getDebugName(item) : item.name;

  // 长按检测（带滑动距离限制）
  const longPressTimerRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const longPressDoneRef = useRef<boolean>(false);
  const [isLongPressing, setIsLongPressing] = useState(false);

  // 允许的滑动距离阈值（像素）
  const TOUCH_MOVE_THRESHOLD = 10;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartTimeRef.current = Date.now();
    touchStartPosRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    longPressDoneRef.current = false;

    longPressTimerRef.current = window.setTimeout(() => {
      // 长按成功，触发长按回调
      setIsLongPressing(true);
      longPressDoneRef.current = true;
      if (onLongPress) {
        onLongPress(item.id);
      }
      longPressTimerRef.current = null;
    }, 500); // 500ms 长按判定
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    // 如果用户在滑动，取消长按
    if (touchStartPosRef.current && longPressTimerRef.current) {
      const dx = e.touches[0].clientX - touchStartPosRef.current.x;
      const dy = e.touches[0].clientY - touchStartPosRef.current.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      // 如果移动距离超过阈值，取消长按
      if (distance > TOUCH_MOVE_THRESHOLD) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  };

  const handleTouchEnd = () => {
    // 如果计时器还在，说明不是长按，清除计时器
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    // 延迟重置长按状态，避免影响点击事件
    setTimeout(() => {
      setIsLongPressing(false);
      longPressDoneRef.current = false;
    }, 100);
    touchStartTimeRef.current = null;
    touchStartPosRef.current = null;
  };

  const handleTouchCancel = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setIsLongPressing(false);
    longPressDoneRef.current = false;
    touchStartTimeRef.current = null;
    touchStartPosRef.current = null;
  };

  // 桌面端长按（普通左键长按，不使用右键避免触发浏览器菜单）
  const handleMouseDown = (e: React.MouseEvent) => {
    // 仅在左键按下时启用长按
    if (e.button === 0) {
      longPressTimerRef.current = window.setTimeout(() => {
        setIsLongPressing(true);
        if (onLongPress) {
          onLongPress(item.id);
        }
        longPressTimerRef.current = null;
      }, 500);
    }
  };

  const handleMouseUp = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    // 延迟重置长按状态
    setTimeout(() => {
      setIsLongPressing(false);
    }, 100);
  };

  // 防止右键菜单
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleClick = (e: React.MouseEvent) => {
    // 如果刚刚完成长按，则忽略此次点击
    if (longPressDoneRef.current) {
      longPressDoneRef.current = false;
      return;
    }
    onClick(e.shiftKey);
  };

  return (
    <div
      className={`card ${selectionMode ? 'is-selecting' : ''} ${selected ? 'is-selected' : ''} ${item.isDir ? 'is-folder' : ''}`}
      data-item-id={item.id}
      onClick={handleClick}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onContextMenu={handleContextMenu}
      role="button"
      tabIndex={0}
      onKeyDown={e => {
        if (e.currentTarget !== e.target) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(e.shiftKey);
        }
      }}
      aria-label={item.isDir ? `打开文件夹 ${displayName}` : `打开 ${displayName}`}
    >
      {selectionMode && (
        <button
          type="button"
          className={`select-check ${selected ? 'is-selected' : ''}`}
          onClick={e => {
            e.stopPropagation();
            onToggleSelect(item.id);
          }}
          aria-label={selected ? '取消选择' : '选择'}
          aria-pressed={selected}
        >
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path
              d="M2.5 8.2l3.2 3.2 7.8-7.2"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
      {!selectionMode && (
        <button
          className={`favorite-btn ${item.isFavorite ? 'is-favorite' : ''}`}
          onClick={e => {
            e.stopPropagation();
            if (onToggleFavorite && item.relativePath) {
              onToggleFavorite(item.relativePath, !item.isFavorite);
            }
          }}
          title={item.isFavorite ? '取消收藏' : '加入收藏'}
          aria-label={item.isFavorite ? '取消收藏' : '加入收藏'}
          aria-pressed={!!item.isFavorite}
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
      <div
        className="media-wrap"
        style={{
          position: 'relative',
          opacity: isLongPressing ? 0.7 : 1,
          transform: isLongPressing ? 'scale(0.95)' : 'scale(1)',
          transition: 'all 0.15s ease-out',
        }}
      >
        {DEBUG_USE_PLACEHOLDERS ? (
          <div
            onContextMenu={e => e.preventDefault()}
            style={{
              minHeight: 100,
              background: item.isDir ? '#4a90e2' : item.type === 'video' ? '#666' : '#ddd',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '32px',
              color: '#fff',
              userSelect: 'none',
              WebkitUserSelect: 'none',
              MozUserSelect: 'none',
              msUserSelect: 'none',
            }}
          >
            {item.isDir ? '📁' : item.type === 'video' ? '🎬' : '🖼️'}
          </div>
        ) : (
          <img
            src={thumbUrl}
            alt={item.name}
            loading="lazy"
            onContextMenu={e => e.preventDefault()}
            onDragStart={e => e.preventDefault()}
            style={{
              display: 'block',
              pointerEvents: 'none',
              userSelect: 'none',
              WebkitUserSelect: 'none',
              MozUserSelect: 'none',
              msUserSelect: 'none',
            }}
          />
        )}
        {/* 长按时显示的反馈覆盖层 */}
        {isLongPressing && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(255, 255, 255, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '4px',
              zIndex: 10,
              backdropFilter: 'blur(2px)',
            }}
          >
            <span style={{ fontSize: '24px' }}>✓</span>
          </div>
        )}
        {item.isDir && item.count !== undefined && (
          <div className="card-meta-overlay">
            <span className="card-meta-left">
              <span className="card-meta-icon" aria-hidden="true">
                ▦
              </span>
              {item.count} 项
            </span>
            <span className="card-meta-right">{formatFileSize(item.size)}</span>
          </div>
        )}
        {!item.isDir && (
          <div className="card-meta-overlay">
            <span className="card-meta-left">
              {item.type === 'video' ? (
                <>
                  <span className="card-meta-pill">视频</span>
                  {item.playCount !== undefined && item.playCount > 0 && (
                    <span className="card-meta-plays">▶ {item.playCount}</span>
                  )}
                </>
              ) : (
                <span className="card-meta-pill card-meta-pill-muted">图片</span>
              )}
            </span>
            <span className="card-meta-right">{formatFileSize(item.size)}</span>
          </div>
        )}
      </div>
      <div className="name">{displayName}</div>
    </div>
  );
}
