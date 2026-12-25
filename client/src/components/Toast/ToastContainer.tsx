import React, { useState, useEffect } from 'react';
import { useToastStore } from '../../hooks/useToast';
const TOAST_ICONS = {
  success: '✓',
  error: '✕',
  info: 'ⓘ',
  warning: '⚠',
  loading: '⟳',
};

const TOAST_COLORS = {
  success: { bg: '#66bb6a', icon: '#0b0b10' },
  error: { bg: '#c0392b', icon: '#fff' },
  info: { bg: '#4a90d9', icon: '#0b0b10' },
  warning: { bg: '#ff9800', icon: '#0b0b10' },
  loading: { bg: '#f5b942', icon: '#0b0b10' },
};

export function ToastContainer() {
  const toasts = useToastStore(state => state.toasts);
  const removeToast = useToastStore(state => state.removeToast);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 700);

  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth < 700);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        top: isMobile ? 16 : undefined,
        bottom: isMobile ? undefined : 20,
        left: isMobile ? '50%' : 20,
        right: isMobile ? undefined : 20,
        transform: isMobile ? 'translateX(-50%)' : undefined,
        maxWidth: 400,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        pointerEvents: 'none',
      }}
    >
      {toasts.map(toast => {
        const colors = TOAST_COLORS[toast.type];
        const icon = TOAST_ICONS[toast.type];
        const isLoading = toast.type === 'loading';

        return (
          <div
            key={toast.id}
            onClick={() => removeToast(toast.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 16px',
              background: colors.bg,
              color: colors.icon,
              borderRadius: 8,
              fontSize: 14,
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              pointerEvents: 'auto',
              cursor: 'pointer',
              animation: 'slideInToast 0.3s ease-out',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
          >
            <span
              style={{
                fontSize: 18,
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 24,
                height: 24,
                ...(isLoading && {
                  animation: 'spin 1s linear infinite',
                }),
              }}
            >
              {icon}
            </span>
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
