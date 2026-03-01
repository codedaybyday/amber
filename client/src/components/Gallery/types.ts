export const DEBUG_USE_PLACEHOLDERS = false;

// 统一的文件/文件夹类型
export interface MediaItem {
  id: string
  name: string
  url?: string
  type: 'image' | 'video' | 'folder'
  relativePath?: string
  isDir: boolean
  count?: number  // 文件夹中的文件数量
  thumb?: string  // 文件夹的缩略图
  ext?: string
}

export interface GalleryProps {
  items: MediaItem[]
  tab: 'all' | 'image' | 'video'
  setTab: (t: 'all' | 'image' | 'video') => void
  currentDir: string | null
  onRemoveItem: (id: string) => void
  onRemoveItems?: (ids: string[]) => void
}
