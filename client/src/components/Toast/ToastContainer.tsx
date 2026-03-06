import React from 'react'
import { useToastStore } from '../../hooks/useToast'
const TOAST_ICONS = {
  success: '✓',
  error: '✕',
  info: 'ⓘ',
  warning: '⚠',
  loading: '⟳',
}

const TOAST_COLORS = {
  success: { bg: '#4caf50', icon: '#fff' },
  error: { bg: '#d32f2f', icon: '#fff' },
  info: { bg: '#2196f3', icon: '#fff' },
  warning: { bg: '#ff9800', icon: '#fff' },
  loading: { bg: '#1976d2', icon: '#fff' },
}

export function ToastContainer() {
  const toasts = useToastStore((state) => state.toasts)
  const removeToast = useToastStore((state) => state.removeToast)

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 20,
        left: 20,
        right: 20,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        pointerEvents: 'none',
      }}
    >
      {toasts.map((toast) => {
        const colors = TOAST_COLORS[toast.type]
        const icon = TOAST_ICONS[toast.type]
        const isLoading = toast.type === 'loading'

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
              color: '#fff',
              borderRadius: 8,
              fontSize: 14,
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              pointerEvents: 'auto',
              cursor: 'pointer',
              animation: 'slideIn 0.3s ease-out',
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
        )
      })}

      <style>{`
        @keyframes slideIn {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }

        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  )
}
