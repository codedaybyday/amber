import React, { useState, useEffect, useRef } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';

interface RenameDialogProps {
  isOpen: boolean;
  currentName: string;
  onConfirm: (newName: string) => void;
  onCancel: () => void;
}

export default function RenameDialog({
  isOpen,
  currentName,
  onConfirm,
  onCancel,
}: RenameDialogProps) {
  const [inputValue, setInputValue] = useState(currentName);
  const inputRef = useRef<HTMLInputElement>(null);
  const { isMobile } = useMediaQuery();
  const isComposingRef = useRef(false);

  useEffect(() => {
    setInputValue(currentName);
  }, [currentName]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      // 延迟到下一帧再focus，确保DOM已更新
      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          // 仅在移动端不自动选中，让用户手动调整
          // 在桌面端选中文件名（不含扩展名）
          if (window.innerWidth >= 700) {
            const dotIndex = currentName.lastIndexOf('.');
            if (dotIndex > 0) {
              inputRef.current.setSelectionRange(0, dotIndex);
            } else {
              inputRef.current.select();
            }
          }
        }
      });
    }
  }, [isOpen, currentName]);

  const handleSubmit = () => {
    const newName = inputValue.trim();
    if (newName && newName !== currentName) {
      onConfirm(newName);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // 在 IME 输入中文时，isComposing 为 true，此时不应该触发 Enter 提交
    if (e.key === 'Enter' && !isComposingRef.current) {
      handleSubmit();
    } else if (e.key === 'Escape') {
      onCancel();
    }
  };

  const handleCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleCompositionEnd = () => {
    isComposingRef.current = false;
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1001,
        padding: isMobile ? '16px' : '0',
      }}
      onClick={onCancel}
    >
      <div
        style={{
          background: 'var(--color-bg-subtle)',
          borderRadius: '8px',
          padding: isMobile ? '16px' : '24px',
          minWidth: isMobile ? 'auto' : '320px',
          width: isMobile ? '100%' : 'auto',
          maxWidth: isMobile ? '100%' : '500px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        }}
        onClick={e => e.stopPropagation()}
      >
        <h2
          style={{
            margin: '0 0 16px 0',
            fontSize: isMobile ? '14px' : '16px',
            fontWeight: 600,
          }}
        >
          重命名
        </h2>
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={e => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          style={{
            width: '100%',
            padding: isMobile ? '10px 12px' : '8px 12px',
            marginBottom: '16px',
            background: 'var(--color-bg)',
            color: 'var(--color-text)',
            border: '1px solid var(--color-border)',
            borderRadius: '4px',
            fontSize: isMobile ? '16px' : '14px',
            boxSizing: 'border-box',
          }}
        />
        <div
          style={{
            display: 'flex',
            gap: '8px',
            justifyContent: 'flex-end',
            flexDirection: isMobile ? 'column-reverse' : 'row',
          }}
        >
          <button
            onClick={onCancel}
            style={{
              padding: isMobile ? '12px 16px' : '8px 16px',
              border: '1px solid var(--color-border)',
              borderRadius: '4px',
              background: 'var(--color-bg)',
              color: 'var(--color-text)',
              cursor: 'pointer',
              fontSize: isMobile ? '14px' : '14px',
              width: isMobile ? '100%' : 'auto',
            }}
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            style={{
              padding: isMobile ? '12px 16px' : '8px 16px',
              border: 'none',
              borderRadius: '4px',
              background: 'var(--color-primary)',
              color: '#0b0b10',
              cursor: 'pointer',
              fontSize: isMobile ? '14px' : '14px',
              fontWeight: 500,
              width: isMobile ? '100%' : 'auto',
            }}
          >
            确认
          </button>
        </div>
      </div>
    </div>
  );
}
