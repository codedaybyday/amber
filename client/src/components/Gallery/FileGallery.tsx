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
                inDirectory={!!effectiveDir}
                selected={selectedIds.has(item.id)}
                onToggleSelect={onToggleSelect}
                onClick={() => globalIndex !== undefined ? onCardClick(globalIndex) : undefined}
                onLongPress={onCardLongPress}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}
