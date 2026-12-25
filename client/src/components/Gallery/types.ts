export const DEBUG_USE_PLACEHOLDERS = false;

// 统一的文件/文件夹类型
export interface MediaItem {
  id: string;
  name: string;
  url?: string;
  type: 'image' | 'video' | 'folder';
  relativePath?: string;
  isDir: boolean;
  count?: number; // 文件夹中的文件数量
  thumb?: string; // 文件夹的缩略图
  ext?: string;
  size?: number; // 文件大小（字节），或文件夹中所有文件的总大小
  mtime?: number; // 修改时间戳
  isFavorite?: boolean; // 是否为收藏项
  playCount?: number; // 视频播放次数
}

export interface GalleryProps {
  items: MediaItem[];
  tab: 'all' | 'image' | 'video' | 'favorite';
  setTab: (t: 'all' | 'image' | 'video' | 'favorite') => void;
  currentDir: string | null;
  onRemoveItem: (id: string) => void;
  onRemoveItems?: (ids: string[]) => void;
}
