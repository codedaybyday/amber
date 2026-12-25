import React, { useState } from 'react';
import { Folder, Item, DEBUG_USE_PLACEHOLDERS } from './types';
import { API } from '@/lib/api';

interface FolderCardProps {
  folder: Folder;
  tab: 'all' | 'image' | 'video';
  expanded: boolean;
  expandedFiles: Item[];
  onClick: () => void;
  onToggleExpand: () => void;
  onEnter: () => void;
}

// 调试模式：生成调试文件夹名称
function getDebugFolderName(folder: Folder): string {
  return `📁 调试文件夹 ${folder.count}项 ${folder.id.slice(0, 8)}`;
}

// 调试模式：生成调试文件名称
function getDebugFileName(item: Item): string {
  if (item.type === 'video') {
    return `🎬 调试视频 ${item.id.slice(0, 8)}`;
  }
  return `🖼️ 调试图片 ${item.id.slice(0, 8)}`;
}

export function FolderCard({
  folder,
  tab,
  expanded,
  expandedFiles,
  onClick,
  onToggleExpand,
  onEnter,
}: FolderCardProps) {
  const displayName = DEBUG_USE_PLACEHOLDERS ? getDebugFolderName(folder) : folder.name;

  return (
    <div key={folder.id} className="card folder-card">
      <div className="media-wrap" onClick={onClick} style={{ cursor: 'pointer' }}>
        {DEBUG_USE_PLACEHOLDERS ? (
          <div
            style={{
              height: 120,
              background: '#ddd',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px',
            }}
          >
            📁
          </div>
        ) : !folder.thumb ? (
          <div style={{ height: 120, background: 'var(--color-bg-hover)' }} />
        ) : (
          <img src={folder.thumb} alt={folder.name} />
        )}
        <div className="name">{displayName}</div>
        <div
          style={{
            position: 'absolute',
            left: 8,
            bottom: 8,
            background: 'rgba(0,0,0,0.5)',
            color: '#fff',
            padding: '2px 6px',
            borderRadius: 6,
          }}
        >
          {folder.count}
        </div>
        {folder.hasSubFolders && (
          <div
            style={{
              position: 'absolute',
              right: 8,
              top: 8,
              background: 'rgba(245, 185, 66, 0.9)',
              color: '#0b0b10',
              padding: '2px 6px',
              borderRadius: 6,
              fontSize: '12px',
            }}
          >
            📁
          </div>
        )}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
        <button
          onClick={e => {
            e.stopPropagation();
            onToggleExpand();
          }}
        >
          {expanded ? '收起' : '展开'}
        </button>
        <button
          onClick={e => {
            e.stopPropagation();
            onEnter();
          }}
        >
          进入目录
        </button>
      </div>
      {expanded && (
        <div className="folder-preview" style={{ marginTop: 8 }}>
          {expandedFiles.map(it => {
            if (DEBUG_USE_PLACEHOLDERS) {
              return (
                <div
                  key={it.id}
                  style={{
                    width: '100%',
                    maxHeight: 80,
                    background: it.type === 'video' ? '#666' : '#ddd',
                    marginTop: 6,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#666',
                    fontSize: '12px',
                  }}
                >
                  {it.type === 'video' ? '🎬' : '🖼️'}
                </div>
              );
            }
            const rel = it.relativePath || it.name;
            const thumbUrl = it.thumb || `${API.thumb}?path=${encodeURIComponent(rel)}`;
            return (
              <img
                key={it.id}
                src={thumbUrl}
                alt={it.name}
                style={{
                  width: '100%',
                  maxHeight: 80,
                  objectFit: 'cover',
                  marginTop: 6,
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
