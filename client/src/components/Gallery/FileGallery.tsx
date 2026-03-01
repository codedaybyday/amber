import React from 'react'
import { Item } from './types'
import { FileCard } from './FileCard'
interface FileGalleryProps {
  columns: Item[][]
  visiblePerCol: number[]
  selectionMode: boolean
  effectiveDir: string | null
  selectedIds: Set<string>
  onToggleSelect: (id: string) => void
  onCardClick: (index: number) => void
  onSentinelRef: (col: number) => (el: HTMLDivElement | null) => void
}

export function FileGallery({
  columns,
  visiblePerCol,
  selectionMode,
  effectiveDir,
  selectedIds,
  onToggleSelect,
  onCardClick,
  onSentinelRef,
}: FileGalleryProps) {
  return (
    <div className="gallery gallery-cols">
      {columns.map((col, ci) => (
        <div key={ci} className="gallery-col">
          {col.slice(0, visiblePerCol[ci] || 0).map((item, idx) => (
            <FileCard
              key={item.id}
              item={item}
              index={idx}
              selectionMode={selectionMode}
              inDirectory={!!effectiveDir}
              selected={selectedIds.has(item.id)}
              onToggleSelect={onToggleSelect}
              onClick={() => onCardClick(idx)}
            />
          ))}
          <div
            data-col={ci}
            ref={onSentinelRef(ci)}
            style={{ height: 10 }}
          />
        </div>
      ))}
    </div>
  )
}
