import React from 'react'
import { Folder, Item } from './types'
import { FolderCard } from './FolderCard'
import { FileCard } from './FileCard'

interface FolderGalleryProps {
  folders: Folder[]
  files?: Item[]  // 添加文件列表
  tab: 'all' | 'image' | 'video'
  cols: number
  expandedPreviews: Record<string, any[]>
  onNavigateToDir: (dirPath: string) => void
  onToggleExpand: (folder: Folder) => Promise<void>
  onCardClick?: (item: Item, index: number) => void  // 添加文件点击回调
  hasMoreFiles?: boolean
  loadingMoreFiles?: boolean
  onLoadMore?: () => void
}

export function FolderGallery({
  folders,
  files = [],  // 默认为空数组
  tab,
  cols,
  expandedPreviews,
  onNavigateToDir,
  onToggleExpand,
  onCardClick,
  hasMoreFiles = false,
  loadingMoreFiles = false,
  onLoadMore,
}: FolderGalleryProps) {
  const hasContent = folders.length > 0 || files.length > 0

  if (!hasContent) {
    return (
      <div
        style={{
          padding: 20,
          textAlign: 'center',
          color: '#999',
        }}
      >
        当前目录没有文件或子文件夹
      </div>
    )
  }

  const folderCols: Folder[][] = Array.from({ length: cols }, () => [])
  folders.forEach((f, i) => folderCols[i % cols].push(f))

  // 将文件也分配到多列中，与文件夹混合在同一列中
  const fileCols: Item[][] = Array.from({ length: cols }, () => [])
  files.forEach((f, i) => fileCols[i % cols].push(f))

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
          {/* 将文件添加到同一列中 */}
          {fileCols[ci]?.map((file, fileIndex) => {
            // 计算文件在原始 files 数组中的索引
            const globalFileIndex = files.indexOf(file)
            return (
              <FileCard
                key={file.id}
                item={file}
                index={globalFileIndex}
                selectionMode={false}
                inDirectory={false}
                selected={false}
                onToggleSelect={() => {}}
                onClick={() => onCardClick?.(file, globalFileIndex)}
              />
            )
          })}
        </div>
      ))}
      {/* 如果没有文件夹，只显示文件 */}
      {folders.length === 0 && files.length > 0 && (
        <div style={{ padding: '10px 0', borderBottom: '1px solid #333', marginBottom: '15px', gridColumn: '1 / -1' }}>
          <span style={{ color: '#ccc', fontSize: '14px' }}>当前目录文件 ({files.length})</span>
        </div>
      )}
      {/* 加载更多指示器 */}
      {hasMoreFiles && (
        <div style={{ padding: '20px', textAlign: 'center', gridColumn: '1 / -1' }}>
          <div
            ref={(el) => {
              if (el && onLoadMore) {
                const observer = new IntersectionObserver(
                  (entries) => {
                    if (entries[0].isIntersecting) {
                      onLoadMore()
                    }
                  },
                  { threshold: 0.1 }
                )
                observer.observe(el)
                return () => observer.disconnect()
              }
            }}
            style={{ color: '#999', fontSize: '14px' }}
          >
            {loadingMoreFiles ? '加载中...' : '向下滚动加载更多'}
          </div>
        </div>
      )}
    </div>
  )
}
