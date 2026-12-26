import { useState } from 'react';

export type SortBy = 'name' | 'size' | 'date';
export type SortOrder = 'asc' | 'desc';

interface FilterBarProps {
  sortBy: SortBy;
  setSortBy: (s: SortBy) => void;
  sortOrder: SortOrder;
  setSortOrder: (s: SortOrder) => void;
  showFoldersOnly: boolean;
  setShowFoldersOnly: (s: boolean) => void;
  showFilesOnly: boolean;
  setShowFilesOnly: (s: boolean) => void;
  minSize: number;
  setMinSize: (n: number) => void;
  maxSize: number;
  setMaxSize: (n: number) => void;
}

export function FilterBar({
  sortBy,
  setSortBy,
  sortOrder,
  setSortOrder,
  showFoldersOnly,
  setShowFoldersOnly,
  showFilesOnly,
  setShowFilesOnly,
  minSize,
  setMinSize,
  maxSize,
  setMaxSize,
}: FilterBarProps) {
  const [expandFilter, setExpandFilter] = useState(false);

  const sortLabels: Record<SortBy, string> = {
    name: '名称',
    size: '大小',
    date: '修改时间',
  };

  const hasActiveFilter = showFoldersOnly || showFilesOnly || minSize > 0 || maxSize !== Infinity;
  const activeCount = [
    showFoldersOnly || showFilesOnly,
    minSize > 0 || maxSize !== Infinity,
  ].filter(Boolean).length;

  const toggleSortOrder = () => {
    setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
  };

  const reset = () => {
    setSortBy('name');
    setSortOrder('asc');
    setShowFoldersOnly(false);
    setShowFilesOnly(false);
    setMinSize(0);
    setMaxSize(Infinity);
    setExpandFilter(false);
  };

  return (
    <div className="filter-bar">
      <div className="filter-bar-main">
        <div className="filter-group">
          <span className="filter-label">排序</span>
          <div className="filter-sort-controls">
            <select
              className="filter-select"
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortBy)}
              aria-label="排序方式"
            >
              <option value="name">{sortLabels.name}</option>
              <option value="size">{sortLabels.size}</option>
              <option value="date">{sortLabels.date}</option>
            </select>

            <button
              type="button"
              className="filter-chip-btn"
              onClick={toggleSortOrder}
              title={sortOrder === 'asc' ? '当前升序，点击切换为降序' : '当前降序，点击切换为升序'}
              aria-label={sortOrder === 'asc' ? '升序' : '降序'}
            >
              <span className="filter-chip-icon" aria-hidden="true">
                {sortOrder === 'asc' ? '↑' : '↓'}
              </span>
              <span>{sortOrder === 'asc' ? '升序' : '降序'}</span>
            </button>
          </div>
        </div>

        <div className="filter-group filter-group-right">
          <button
            type="button"
            className={`filter-chip-btn ${expandFilter || hasActiveFilter ? 'is-active' : ''}`}
            onClick={() => setExpandFilter(!expandFilter)}
            aria-expanded={expandFilter}
            aria-controls="filter-panel"
          >
            <span className="filter-chip-icon" aria-hidden="true">
              ⚙
            </span>
            <span>筛选</span>
            {hasActiveFilter && <span className="filter-badge">{activeCount}</span>}
          </button>
          {hasActiveFilter && (
            <button type="button" className="filter-reset-link" onClick={reset}>
              重置
            </button>
          )}
        </div>
      </div>

      {expandFilter && (
        <div className="filter-panel" id="filter-panel">
          <div className="filter-panel-section">
            <span className="filter-panel-label">显示</span>
            <div className="filter-pill-group">
              <label
                className={`filter-pill ${!showFoldersOnly && !showFilesOnly ? 'is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="kind-filter"
                  checked={!showFoldersOnly && !showFilesOnly}
                  onChange={() => {
                    setShowFoldersOnly(false);
                    setShowFilesOnly(false);
                  }}
                />
                <span>全部</span>
              </label>
              <label className={`filter-pill ${showFoldersOnly ? 'is-active' : ''}`}>
                <input
                  type="radio"
                  name="kind-filter"
                  checked={showFoldersOnly}
                  onChange={() => {
                    setShowFoldersOnly(true);
                    setShowFilesOnly(false);
                  }}
                />
                <span>仅文件夹</span>
              </label>
              <label className={`filter-pill ${showFilesOnly ? 'is-active' : ''}`}>
                <input
                  type="radio"
                  name="kind-filter"
                  checked={showFilesOnly}
                  onChange={() => {
                    setShowFilesOnly(true);
                    setShowFoldersOnly(false);
                  }}
                />
                <span>仅文件</span>
              </label>
            </div>
          </div>

          <div className="filter-panel-section">
            <span className="filter-panel-label">大小 (MB)</span>
            <div className="filter-size-range">
              <label className="filter-size-field">
                <span>最小</span>
                <input
                  className="filter-input"
                  type="number"
                  min={0}
                  value={minSize}
                  onChange={e => setMinSize(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  placeholder="0"
                />
              </label>
              <span className="filter-size-sep">—</span>
              <label className="filter-size-field">
                <span>最大</span>
                <input
                  className="filter-input"
                  type="number"
                  min={0}
                  value={maxSize === Infinity ? '' : maxSize}
                  onChange={e =>
                    setMaxSize(
                      e.target.value === ''
                        ? Infinity
                        : Math.max(0, parseInt(e.target.value, 10) || 0)
                    )
                  }
                  placeholder="不限"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
