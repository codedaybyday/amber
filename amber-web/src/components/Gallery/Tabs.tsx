import { MediaItem } from './types';

interface TabsProps {
  tab: 'all' | 'image' | 'video' | 'favorite';
  setTab: (t: 'all' | 'image' | 'video' | 'favorite') => void;
  groupByFolder: boolean;
  onToggleGroupByFolder: () => void;
  effectiveDir: string | null;
  onGoBack: () => void;
  selectionMode: boolean;
  onToggleSelectionMode: () => void;
  selectedCount: number;
  totalSelectableCount?: number;
  onDeleteSelected?: () => void;
  onClearSelection?: () => void;
  onDeselectAll?: () => void;
  onRenameSelected?: () => void;
  singleSubdir?: MediaItem | null;
  onFlattenDirectory?: () => void;
}

interface TabsPropsExtended extends TabsProps {
  hasFolders?: boolean;
  onSelectAll?: () => void;
}

export function Tabs({
  tab,
  setTab,
  groupByFolder,
  onToggleGroupByFolder,
  effectiveDir,
  onGoBack,
  selectionMode,
  onToggleSelectionMode,
  selectedCount,
  totalSelectableCount = 0,
  onDeleteSelected,
  onClearSelection,
  onDeselectAll,
  onRenameSelected,
  singleSubdir,
  onFlattenDirectory,
  hasFolders,
  onSelectAll,
}: TabsPropsExtended) {
  const allSelected = totalSelectableCount > 0 && selectedCount === totalSelectableCount;
  return (
    <>
      <div className="tabs-container">
        <div className="tabs">
          <div className="tabs-button-wrap" role="tablist" aria-label="媒体类型">
            <button
              role="tab"
              aria-selected={tab === 'all'}
              className={`tab ${tab === 'all' ? 'active' : ''}`}
              onClick={() => setTab('all')}
            >
              全部
            </button>
            <button
              role="tab"
              aria-selected={tab === 'image'}
              className={`tab ${tab === 'image' ? 'active' : ''}`}
              onClick={() => setTab('image')}
            >
              图片
            </button>
            <button
              role="tab"
              aria-selected={tab === 'video'}
              className={`tab ${tab === 'video' ? 'active' : ''}`}
              onClick={() => setTab('video')}
            >
              视频
            </button>
            <button
              role="tab"
              aria-selected={tab === 'favorite'}
              className={`tab ${tab === 'favorite' ? 'active' : ''}`}
              onClick={() => setTab('favorite')}
            >
              <span className="tab-star" aria-hidden="true">
                ★
              </span>
              收藏
            </button>
          </div>

          <div className="tabs-actions">
            {!effectiveDir && !selectionMode && (
              <button className="toolbar-btn" onClick={onToggleSelectionMode} title="进入选择模式">
                <span className="toolbar-btn-icon" aria-hidden="true">
                  ◻
                </span>
                <span>选择</span>
              </button>
            )}
            {hasFolders !== false && (
              <button
                className={`toolbar-btn ${groupByFolder ? '' : 'is-active'}`}
                onClick={onToggleGroupByFolder}
                title={
                  groupByFolder
                    ? '当前按文件夹聚合，点击切换为平铺文件'
                    : '当前平铺文件，点击切换为文件夹聚合'
                }
                aria-pressed={!groupByFolder}
              >
                <span className="toolbar-btn-icon" aria-hidden="true">
                  {groupByFolder ? '▦' : '≣'}
                </span>
                <span>{groupByFolder ? '按文件夹' : '平铺文件'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 底部操作栏 — 仅在需要时显示，释放屏幕空间 */}
      {(effectiveDir || selectionMode) && (
        <div className="bottom-action-bar" role="region" aria-label="操作栏">
          <div className="bottom-action-left">
            {effectiveDir && (
              <>
                <button className="action-btn action-btn-primary" onClick={onGoBack}>
                  <span aria-hidden="true">←</span>
                  <span>返回上级</span>
                </button>
                {singleSubdir && onFlattenDirectory && (
                  <button
                    className="action-btn action-btn-success"
                    onClick={onFlattenDirectory}
                    title="将该目录中的文件移至上一级，并删除该目录"
                  >
                    <span aria-hidden="true">⇵</span>
                    <span>打平目录</span>
                  </button>
                )}
              </>
            )}
            {selectionMode && (
              <span className="selection-indicator" aria-live="polite">
                {selectedCount > 0
                  ? `已选 ${selectedCount}${totalSelectableCount > 0 ? ` / ${totalSelectableCount}` : ''} 项`
                  : '选择项目后可批量操作'}
              </span>
            )}
          </div>

          <div className="bottom-action-right">
            {selectionMode && (
              <>
                <button
                  className="action-btn action-btn-ghost"
                  onClick={allSelected ? (onDeselectAll ?? onClearSelection) : onSelectAll}
                >
                  {allSelected ? '取消全选' : '全选'}
                </button>
                {selectedCount === 1 && (
                  <button className="action-btn action-btn-ghost" onClick={onRenameSelected}>
                    重命名
                  </button>
                )}
                <button
                  className="action-btn action-btn-danger"
                  disabled={selectedCount === 0}
                  onClick={onDeleteSelected}
                >
                  删除{selectedCount > 0 ? ` (${selectedCount})` : ''}
                </button>
                <button className="action-btn action-btn-ghost" onClick={onClearSelection}>
                  完成
                </button>
              </>
            )}
            {!selectionMode && effectiveDir && (
              <button className="action-btn action-btn-ghost" onClick={onToggleSelectionMode}>
                <span aria-hidden="true">◻</span>
                <span>选择</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
