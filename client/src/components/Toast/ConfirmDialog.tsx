import React from 'react';
import { useToastStore } from '../../hooks/useToast';

export function ConfirmDialog() {
  const dialog = useToastStore(state => state.confirmDialog);

  if (!dialog) return null;

  const handleConfirm = () => {
    dialog.onConfirm();
  };

  const handleCancel = () => {
    dialog.onCancel();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
      }}
      onClick={handleCancel}
    >
      <div
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderRadius: 8,
          padding: '24px',
          maxWidth: 400,
          boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
          animation: 'scaleIn 0.2s ease-out',
        }}
        onClick={e => e.stopPropagation()}
      >
        <h2
          style={{
            margin: '0 0 12px 0',
            fontSize: 18,
            fontWeight: 600,
            color: 'var(--color-text)',
          }}
        >
          {dialog.title}
        </h2>
        <p
          style={{
            margin: '12px 0 24px 0',
            fontSize: 14,
            color: 'var(--color-text-secondary)',
            lineHeight: 1.5,
          }}
        >
          {dialog.message}
        </p>
        <div
          style={{
            display: 'flex',
            gap: 12,
            justifyContent: 'flex-end',
          }}
        >
          <button
            onClick={handleCancel}
            style={{
              padding: '8px 16px',
              border: '1px solid var(--color-border)',
              borderRadius: 4,
              backgroundColor: 'var(--color-bg-hover)',
              color: 'var(--color-text)',
              fontSize: 14,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              (e.target as HTMLButtonElement).style.backgroundColor = 'var(--color-bg)';
            }}
            onMouseLeave={e => {
              (e.target as HTMLButtonElement).style.backgroundColor = 'var(--color-bg-hover)';
            }}
          >
            {dialog.cancelText || '取消'}
          </button>
          <button
            onClick={handleConfirm}
            style={{
              padding: '8px 16px',
              border: 'none',
              borderRadius: 4,
              backgroundColor: dialog.isDangerous ? 'var(--color-danger)' : 'var(--color-primary)',
              color: dialog.isDangerous ? '#fff' : '#0b0b10',
              fontSize: 14,
              cursor: 'pointer',
              fontWeight: 500,
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              const btn = e.target as HTMLButtonElement;
              btn.style.opacity = '0.9';
            }}
            onMouseLeave={e => {
              const btn = e.target as HTMLButtonElement;
              btn.style.opacity = '1';
            }}
          >
            {dialog.confirmText || '确定'}
          </button>
        </div>
      </div>
      <style>{`
        @keyframes scaleIn {
          from {
            transform: scale(0.95);
            opacity: 0;
          }
          to {
            transform: scale(1);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}
