import React from 'react'
import { Folder } from './types'
import { FolderCard } from './FolderCard'
interface FolderGalleryProps {
  folders: Folder[]
  tab: 'all' | 'image' | 'video'
  cols: number
  expandedPreviews: Record<string, any[]>
  onNavigateToDir: (dirPath: string) => void
  onToggleExpand: (folder: Folder) => Promise<void>
}

export function FolderGallery({
  folders,
  tab,
  cols,
  expandedPreviews,
  onNavigateToDir,
  onToggleExpand,
}: FolderGalleryProps) {
  if (folders.length === 0) {
    return (
      <div
        style={{
          padding: 20,
          textAlign: 'center',
          color: '#999',
        }}
      >
        当前目录没有子文件夹
      </div>
    )
  }

  const folderCols: Folder[][] = Array.from({ length: cols }, () => [])
  folders.forEach((f, i) => folderCols[i % cols].push(f))

  return (
    <div className="gallery gallery-cols">
      {folderCols.map((col, ci) => (
        <div key={ci} className="gallery-col">
          {col.map((folder) => (
            <FolderCard
              key={folder.id}
              folder={folder}
              tab={tab}
              expanded={!!expandedPreviews[folder.relativePath]}
              expandedFiles={expandedPreviews[folder.relativePath] || []}
              onClick={() => onNavigateToDir(folder.relativePath)}
              onToggleExpand={() => onToggleExpand(folder)}
              onEnter={() => onNavigateToDir(folder.relativePath)}
            />
          ))}
        </div>
      ))}
    </div>
  )
}
