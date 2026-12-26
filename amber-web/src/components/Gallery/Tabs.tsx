import { MediaItem } from './types';
import { useMediaQuery } from '../../hooks/useMediaQuery';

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
  onDeleteSelected?: () => void;
  onClearSelection?: () => void;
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
  onDeleteSelected,
  onClearSelection,
  onRenameSelected,
  singleSubdir,
  onFlattenDirectory,
  hasFolders,
  onSelectAll,
}: TabsPropsExtended) {
  const { isMobile } = useMediaQuery();

  return (
    <>
      <div
        className="tabs-container"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          background: 'var(--color-bg)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        }}
      >
        <div
          className="tabs"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isMobile ? '8px 16px' : '12px 16px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div className="tabs-button-wrap" style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
            <button
              className={`tab ${tab === 'all' ? 'active' : ''}`}
              onClick={() => setTab('all')}
              style={{
                fontSize: isMobile ? '12px' : '14px',
                padding: isMobile ? '4px 8px' : '6px 12px',
              }}
            >
              全部
            </button>
            <button
              className={`tab ${tab === 'image' ? 'active' : ''}`}
              onClick={() => setTab('image')}
              style={{
                fontSize: isMobile ? '12px' : '14px',
                padding: isMobile ? '4px 8px' : '6px 12px',
              }}
            >
              图片
            </button>
            <button
              className={`tab ${tab === 'video' ? 'active' : ''}`}
              onClick={() => setTab('video')}
              style={{
                fontSize: isMobile ? '12px' : '14px',
                padding: isMobile ? '4px 8px' : '6px 12px',
              }}
            >
              视频
            </button>
            <button
              className={`tab ${tab === 'favorite' ? 'active' : ''}`}
              onClick={() => setTab('favorite')}
              style={{
                fontSize: isMobile ? '12px' : '14px',
                padding: isMobile ? '4px 8px' : '6px 12px',
              }}
            >
              ⭐ 收藏
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
            {!effectiveDir && !selectionMode && (
              <button
                onClick={onToggleSelectionMode}
                style={{
                  fontSize: isMobile ? '12px' : '14px',
                  padding: isMobile ? '4px 8px' : '6px 12px',
                }}
              >
                □ 选择
              </button>
            )}
            {hasFolders !== false && (
              <button
                onClick={onToggleGroupByFolder}
                style={{
                  fontSize: isMobile ? '12px' : '14px',
                  padding: isMobile ? '4px 8px' : '6px 12px',
                }}
                title={groupByFolder ? '切换到平铺文件视图' : '切换到文件夹聚合视图'}
              >
                {groupByFolder ? '📄 文件' : '📁 文件夹'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 底部操作栏 — 仅在需要时显示，释放屏幕空间 */}
      {(effectiveDir || selectionMode) && (
        <div
          className="bottom-action-bar"
          style={{
            position: 'fixed',
            bottom: isMobile ? 12 : 0,
            left: isMobile ? 10 : 0,
            right: isMobile ? 10 : 0,
            zIndex: 99,
            background: 'var(--color-bg-subtle)',
            boxShadow: '0 -2px 8px rgba(0,0,0,0.12)',
            padding: isMobile ? '8px 12px' : '12px 16px',
            display: 'flex',
            gap: '8px',
            alignItems: 'center',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            borderTop: '1px solid var(--color-border)',
            borderRadius: isMobile ? 14 : 0,
            maxHeight: isMobile ? 'auto' : '60px',
            overflow: 'auto',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            MozUserSelect: 'none',
            msUserSelect: 'none',
          }}
        >
          {effectiveDir && (
            <>
              <button
                onClick={onGoBack}
                style={{
                  fontSize: isMobile ? '12px' : '14px',
                  padding: isMobile ? '6px 12px' : '8px 16px',
                  background: 'var(--color-primary)',
                  color: '#0b0b10',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  flexShrink: 0,
                }}
              >
                ← 返回
              </button>
              {singleSubdir && onFlattenDirectory && (
                <button
                  onClick={onFlattenDirectory}
                  style={{
                    fontSize: isMobile ? '12px' : '14px',
                    padding: isMobile ? '6px 12px' : '8px 16px',
                    background: 'var(--color-success)',
                    color: '#0b0b10',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontWeight: '600',
                    flexShrink: 0,
                  }}
                  title="将该目录中的文件移至上一级，并删除该目录"
                >
                  📁 打平
                </button>
              )}
            </>
          )}

          <button
            onClick={onToggleSelectionMode}
            style={{
              fontSize: isMobile ? '12px' : '14px',
              padding: isMobile ? '6px 12px' : '8px 16px',
              background: 'var(--color-bg-hover)',
              color: 'var(--color-text)',
              border: 'none',
              borderRadius: '4px',
              flexShrink: 0,
            }}
          >
            {selectionMode ? '✓ 取消选择' : '□ 选择'}
          </button>

          {selectionMode && (
            <>
              <button
                onClick={onSelectAll}
                style={{
                  fontSize: isMobile ? '12px' : '14px',
                  padding: isMobile ? '6px 12px' : '8px 16px',
                  background: 'var(--color-bg-hover)',
                  color: 'var(--color-text)',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontWeight: '500',
                  flexShrink: 0,
                }}
              >
                ☐ 全选
              </button>
              {selectedCount === 1 && (
                <button
                  onClick={onRenameSelected}
                  style={{
                    fontSize: isMobile ? '12px' : '14px',
                    padding: isMobile ? '6px 12px' : '8px 16px',
                    background: 'var(--color-bg-hover)',
                    color: 'var(--color-text)',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontWeight: '500',
                    flexShrink: 0,
                  }}
                >
                  ✎ 重命名
                </button>
              )}
              <button
                disabled={selectedCount === 0}
                onClick={onDeleteSelected}
                style={{
                  fontSize: isMobile ? '12px' : '14px',
                  padding: isMobile ? '6px 12px' : '8px 16px',
                  background:
                    selectedCount > 0 ? 'var(--color-danger)' : 'rgba(255, 255, 255, 0.08)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: selectedCount > 0 ? 'pointer' : 'not-allowed',
                  fontWeight: '500',
                  flexShrink: 0,
                }}
              >
                删除 ({selectedCount})
              </button>
              <button
                onClick={onClearSelection}
                style={{
                  fontSize: isMobile ? '12px' : '14px',
                  padding: isMobile ? '6px 12px' : '8px 16px',
                  background: 'var(--color-bg-hover)',
                  color: 'var(--color-text)',
                  border: 'none',
                  borderRadius: '4px',
                  flexShrink: 0,
                }}
              >
                全不选
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
