// import React from 'react';
import { MediaItem } from './types';
import { FileCard } from './FileCard';

interface FileGalleryProps {
  items: MediaItem[];
  selectionMode: boolean;
  effectiveDir: string | null;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onCardClick: (index: number, shiftKey?: boolean) => void;
  onCardLongPress?: (id: string) => void; // 长按回调
  onToggleFavorite?: (path: string, isFavorite: boolean) => void; // 收藏切换回调
}

export function FileGallery({
  items,
  selectionMode,
  // effectiveDir,
  selectedIds,
  onToggleSelect,
  onCardClick,
  onCardLongPress,
  onToggleFavorite,
}: FileGalleryProps) {
  if (items.length === 0) {
    return (
      <div className="empty-state">
        <span>📭</span>
        <p>此目录为空</p>
      </div>
    );
  }

  return (
    <div className="gallery gallery-cols">
      {items.map((item, idx) => (
        <FileCard
          key={item.id}
          item={item}
          index={idx}
          selectionMode={selectionMode}
          selected={selectedIds.has(item.id)}
          onToggleSelect={onToggleSelect}
          onClick={shiftKey => onCardClick(idx, shiftKey)}
          onLongPress={onCardLongPress}
          onToggleFavorite={onToggleFavorite}
        />
      ))}
    </div>
  );
}
