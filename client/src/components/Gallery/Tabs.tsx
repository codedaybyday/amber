import React from 'react'

interface TabsProps {
  tab: 'all' | 'image' | 'video'
  setTab: (t: 'all' | 'image' | 'video') => void
  groupByFolder: boolean
  onToggleGroupByFolder: () => void
  effectiveDir: string | null
  onGoBack: () => void
  selectionMode: boolean
  onToggleSelectionMode: () => void
  selectedCount: number
  onDeleteSelected?: () => void
  onClearSelection?: () => void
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
}: TabsProps) {
  return (
    <div
      className="tabs-container"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        background: '#fff',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
      }}
    >
      <div
        className="tabs"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
        }}
      >
        <div
          className="tabs-button-wrap"
          style={{ display: 'flex', gap: '8px' }}
        >
          <button
            className={`tab ${tab === 'all' ? 'active' : ''}`}
            onClick={() => setTab('all')}
          >
            全部
          </button>
          <button
            className={`tab ${tab === 'image' ? 'active' : ''}`}
            onClick={() => setTab('image')}
          >
            图片
          </button>
          <button
            className={`tab ${tab === 'video' ? 'active' : ''}`}
            onClick={() => setTab('video')}
          >
            视频
          </button>
        </div>

        {/* <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={onToggleGroupByFolder}>
            {groupByFolder ? '按文件显示' : '按文件夹聚合'}
          </button>
        </div> */}
      </div>
      {effectiveDir && (
        <div
          className="opration"
          style={{
            padding: '8px 16px',
            background: '#f5f5f5',
            display: 'flex',
            gap: '8px',
            alignItems: 'center',
          }}
        >
          <button onClick={onGoBack}>返回</button>
          <button onClick={onToggleSelectionMode}>
            {selectionMode ? '取消选择' : '选择'}
          </button>
          {selectionMode && (
            <>
              <button
                disabled={selectedCount === 0}
                onClick={onDeleteSelected}
              >
                删除所选 ({selectedCount})
              </button>
              <button onClick={onClearSelection}>全不选</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
