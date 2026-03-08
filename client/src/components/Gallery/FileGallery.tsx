import React from 'react'
import { MediaItem } from './types'
import { FileCard } from './FileCard'

interface FileGalleryProps {
  columns: MediaItem[][]
  columnGlobalIndices: number[][]
  visiblePerCol: number[]
  selectionMode: boolean
  effectiveDir: string | null
  selectedIds: Set<string>
  onToggleSelect: (id: string) => void
  onCardClick: (index: number) => void
  onCardLongPress?: (id: string) => void  // 长按回调
  onToggleFavorite?: (path: string, isFavorite: boolean) => void  // 收藏切换回调
}

export function FileGallery({
  columns,
  columnGlobalIndices,
  visiblePerCol,
  selectionMode,
  effectiveDir,
  selectedIds,
  onToggleSelect,
  onCardClick,
  onCardLongPress,
  onToggleFavorite,
}: FileGalleryProps) {
  return (
    <div className="gallery gallery-cols">
      {columns.map((col, ci) => (
        <div key={ci} className="gallery-col">
          {col.slice(0, visiblePerCol[ci] || 0).map((item, idx) => {
            const globalIndex = columnGlobalIndices[ci]?.[idx]
            return (
              <FileCard
                key={item.id}
                item={item}
                index={idx}
                selectionMode={selectionMode}
                selected={selectedIds.has(item.id)}
                onToggleSelect={onToggleSelect}
                onClick={() => globalIndex !== undefined ? onCardClick(globalIndex) : undefined}
                onLongPress={onCardLongPress}
                onToggleFavorite={onToggleFavorite}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}
