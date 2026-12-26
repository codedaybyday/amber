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
  emptyState?: {
    icon: string;
    title: string;
    description?: string;
    actionLabel?: string;
    onAction?: () => void;
  };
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
  emptyState,
}: FileGalleryProps) {
  if (items.length === 0) {
    const state = emptyState ?? { icon: '📭', title: '此目录为空' };
    return (
      <div className="empty-state">
        <span aria-hidden="true">{state.icon}</span>
        <p className="empty-state-title">{state.title}</p>
        {state.description && <p className="empty-state-desc">{state.description}</p>}
        {state.actionLabel && state.onAction && (
          <button type="button" className="empty-state-action" onClick={state.onAction}>
            {state.actionLabel}
          </button>
        )}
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
