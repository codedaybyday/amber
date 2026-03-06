import { create } from 'zustand'
import { ReactNode } from 'react'
export type ToastType = 'success' | 'error' | 'info' | 'warning' | 'loading'

export interface Toast {
  id: string
  type: ToastType
  message: string
  duration?: number
}

interface ToastStore {
  toasts: Toast[]
  addToast: (type: ToastType, message: string, duration?: number) => string
  removeToast: (id: string) => void
  clearAll: () => void
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (type, message, duration) => {
    const id = Math.random().toString(36).substr(2, 9)
    set((state) => ({
      toasts: [...state.toasts, { id, type, message, duration }],
    }))
    // 自动移除（除了 loading）
    if (type !== 'loading' && duration !== 0) {
      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }))
      }, duration || 3000)
    }
    return id
  },
  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }))
  },
  clearAll: () => {
    set({ toasts: [] })
  },
}))

/**
 * 使用 Toast 提示的 Hook
 * 使用方式:
 *   const toast = useToast()
 *   toast.success('删除成功')
 *   toast.error('删除失败')
 */
export function useToast() {
  const addToast = useToastStore((state) => state.addToast)

  return {
    success: (message: string, duration?: number) => addToast('success', message, duration),
    error: (message: string, duration?: number) => addToast('error', message, duration),
    info: (message: string, duration?: number) => addToast('info', message, duration),
    warning: (message: string, duration?: number) => addToast('warning', message, duration),
    loading: (message: string) => addToast('loading', message, 0),
  }
}
