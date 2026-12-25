import React, { useState } from 'react';
import { useMediaQuery } from '../../hooks/useMediaQuery';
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

  const toggleSortOrder = () => {
    setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
  };

  return (
    <div
      style={{
        padding: '12px 16px',
        background: 'var(--color-bg-subtle)',
        borderBottom: '1px solid var(--color-border)',
        display: 'flex',
        gap: '12px',
        alignItems: 'center',
        flexWrap: 'wrap',
      }}
    >
      {/* Sort Controls */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <label style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontWeight: 500 }}>
          排序:
        </label>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as SortBy)}
          style={{
            padding: '6px 8px',
            borderRadius: '4px',
            border: '1px solid var(--color-border)',
            background: 'var(--color-bg)',
            color: 'var(--color-text)',
            fontSize: '12px',
          }}
        >
          <option value="name">{sortLabels.name}</option>
          <option value="size">{sortLabels.size}</option>
          <option value="date">{sortLabels.date}</option>
        </select>

        <button
          onClick={toggleSortOrder}
          style={{
            padding: '6px 12px',
            borderRadius: '4px',
            border: '1px solid var(--color-border)',
            background: 'var(--color-bg)',
            color: 'var(--color-text)',
            cursor: 'pointer',
            fontSize: '12px',
            minWidth: '60px',
          }}
          title={sortOrder === 'asc' ? '升序' : '降序'}
        >
          {sortOrder === 'asc' ? '↑ 升序' : '↓ 降序'}
        </button>
      </div>

      {/* Filter Toggle */}
      <button
        onClick={() => setExpandFilter(!expandFilter)}
        style={{
          padding: '6px 12px',
          borderRadius: '4px',
          border: '1px solid var(--color-border)',
          background: expandFilter ? 'rgba(245, 185, 66, 0.10)' : 'var(--color-bg)',
          cursor: 'pointer',
          fontSize: '12px',
          color: expandFilter ? 'var(--color-primary)' : 'var(--color-text-secondary)',
        }}
      >
        筛选 {expandFilter ? '▼' : '▶'}
      </button>

      {/* Filter Options */}
      {expandFilter && (
        <div
          style={{
            display: 'flex',
            gap: '12px',
            alignItems: 'center',
            width: '100%',
            paddingTop: '8px',
            borderTop: '1px solid var(--color-border)',
            flexWrap: 'wrap',
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <input
              type="checkbox"
              checked={showFoldersOnly}
              onChange={e => {
                setShowFoldersOnly(e.target.checked);
                if (e.target.checked) setShowFilesOnly(false);
              }}
            />
            仅显示文件夹
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <input
              type="checkbox"
              checked={showFilesOnly}
              onChange={e => {
                setShowFilesOnly(e.target.checked);
                if (e.target.checked) setShowFoldersOnly(false);
              }}
            />
            仅显示文件
          </label>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '12px' }}>
            <label>
              最小:
              <input
                type="number"
                value={minSize}
                onChange={e => setMinSize(Math.max(0, parseInt(e.target.value) || 0))}
                style={{
                  width: '60px',
                  padding: '4px',
                  marginLeft: '4px',
                  borderRadius: '3px',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg)',
                  color: 'var(--color-text)',
                  fontSize: '11px',
                }}
                placeholder="0"
              />
              MB
            </label>
            <label>
              最大:
              <input
                type="number"
                value={maxSize === Infinity ? '' : maxSize}
                onChange={e =>
                  setMaxSize(
                    e.target.value === '' ? Infinity : Math.max(0, parseInt(e.target.value) || 0)
                  )
                }
                style={{
                  width: '60px',
                  padding: '4px',
                  marginLeft: '4px',
                  borderRadius: '3px',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg)',
                  color: 'var(--color-text)',
                  fontSize: '11px',
                }}
                placeholder="无限制"
              />
              MB
            </label>
          </div>

          <button
            onClick={() => {
              setSortBy('name');
              setSortOrder('asc');
              setShowFoldersOnly(false);
              setShowFilesOnly(false);
              setMinSize(0);
              setMaxSize(Infinity);
              setExpandFilter(false);
            }}
            style={{
              marginLeft: 'auto',
              padding: '6px 12px',
              borderRadius: '4px',
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg)',
              cursor: 'pointer',
              fontSize: '12px',
              color: 'var(--color-text-secondary)',
            }}
          >
            重置
          </button>
        </div>
      )}
    </div>
  );
}
