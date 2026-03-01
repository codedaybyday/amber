import React from 'react'
import { Item, DEBUG_USE_PLACEHOLDERS } from './types'

interface FileCardProps {
  item: Item
  index: number
  selectionMode: boolean
  inDirectory: boolean
  selected: boolean
  onToggleSelect: (id: string) => void
  onClick: () => void
}

// 调试模式：生成调试名称
function getDebugName(item: Item): string {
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
  const thumbUrl = `/api/thumb?path=${encodeURIComponent(rel)}`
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
              background: item.type === 'video' ? '#666' : '#ddd',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '32px',
              color: '#fff',
            }}
          >
            {item.type === 'video' ? '🎬' : '🖼️'}
          </div>
        ) : (
          <img
            src={thumbUrl}
            alt={item.name}
            loading="lazy"
          />
        )}
      </div>
      <div className="name">{displayName}</div>
    </div>
  )
}
