export const DEBUG_USE_PLACEHOLDERS = false;

export interface Item {
  id: string
  name: string
  url: string
  type: 'image' | 'video'
  relativePath?: string
}

export interface Folder {
  id: string
  name: string
  relativePath: string
  count: number
  thumb?: string
  hasSubFolders?: boolean
}

export interface GalleryProps {
  items: Item[]
  tab: 'all' | 'image' | 'video'
  setTab: (t: 'all' | 'image' | 'video') => void
  currentDir: string | null
  onRemoveItem: (id: string) => void
  onRemoveItems?: (ids: string[]) => void
}
