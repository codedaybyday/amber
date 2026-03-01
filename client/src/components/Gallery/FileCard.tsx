import React from 'react'
import { MediaItem, DEBUG_USE_PLACEHOLDERS } from './types'

interface FileCardProps {
  item: MediaItem
  index: number
  selectionMode: boolean
  inDirectory: boolean
  selected: boolean
  onToggleSelect: (id: string) => void
  onClick: () => void
}

// 调试模式：生成调试名称
function getDebugName(item: MediaItem): string {
  if (item.isDir) {
    return `📁 调试文件夹 ${item.id.slice(0, 8)}`
  }
  if (item.type === 'video') {
    return `🎬 调试视频 ${item.id.slice(0, 8)}`
  }
  return `🖼️ 调试图片 ${item.id.slice(0, 8)}`
}

export function FileCard({
  item,
  index,
  selectionMode,
  inDirectory,
  selected,
  onToggleSelect,
  onClick,
}: FileCardProps) {
  const rel = item.relativePath || item.name
  const thumbUrl = item.isDir ? item.thumb : `/api/thumb?path=${encodeURIComponent(rel)}`
  const displayName = DEBUG_USE_PLACEHOLDERS ? getDebugName(item) : item.name

  return (
    <div
      className="card"
      onClick={onClick}
      style={{ position: 'relative' }}
    >
      {selectionMode && inDirectory && (
        <label style={{ position: 'absolute', left: 8, top: 8, zIndex: 12 }}>
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => {
              e.stopPropagation()
              onToggleSelect(item.id)
            }}
          />
        </label>
      )}
      <div className="media-wrap">
        {DEBUG_USE_PLACEHOLDERS ? (
          <div
            style={{
              minHeight: 100,
              background: item.isDir ? '#4a90e2' : (item.type === 'video' ? '#666' : '#ddd'),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '32px',
              color: '#fff',
            }}
          >
            {item.isDir ? '📁' : (item.type === 'video' ? '🎬' : '🖼️')}
          </div>
        ) : (
          <img
            src={thumbUrl}
            alt={item.name}
            loading="lazy"
          />
        )}
        {item.isDir && item.count !== undefined && (
          <div style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            background: 'rgba(0,0,0,0.6)',
            color: 'white',
            padding: '4px 8px',
            fontSize: '12px',
          }}>
            {item.count} 个文件
          </div>
        )}
      </div>
      <div className="name">{displayName}</div>
    </div>
  )
}
