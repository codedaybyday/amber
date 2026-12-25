import { create } from 'zustand';
import { ReactNode } from 'react';
export type ToastType = 'success' | 'error' | 'info' | 'warning' | 'loading';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

export interface ConfirmDialogData {
  id: string;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
  cancelText?: string;
  isDangerous?: boolean;
}

interface ToastStore {
  toasts: Toast[];
  addToast: (type: ToastType, message: string, duration?: number) => string;
  removeToast: (id: string) => void;
  clearAll: () => void;
  confirmDialog: ConfirmDialogData | null;
  showConfirm: (dialog: Omit<ConfirmDialogData, 'id'>) => void;
  hideConfirm: () => void;
}

export const useToastStore = create<ToastStore>(set => ({
  toasts: [],
  addToast: (type, message, duration) => {
    const id = Math.random().toString(36).substr(2, 9);
    set(state => ({
      toasts: [...state.toasts, { id, type, message, duration }],
    }));
    // 自动移除（除了 loading）
    if (type !== 'loading' && duration !== 0) {
      setTimeout(() => {
        set(state => ({
          toasts: state.toasts.filter(t => t.id !== id),
        }));
      }, duration || 3000);
    }
    return id;
  },
  removeToast: id => {
    set(state => ({
      toasts: state.toasts.filter(t => t.id !== id),
    }));
  },
  clearAll: () => {
    set({ toasts: [] });
  },
  confirmDialog: null,
  showConfirm: dialog => {
    const id = Math.random().toString(36).substr(2, 9);
    set({
      confirmDialog: {
        ...dialog,
        id,
      },
    });
  },
  hideConfirm: () => {
    set({ confirmDialog: null });
  },
}));

/**
 * 使用 Toast 提示的 Hook
 * 使用方式:
 *   const toast = useToast()
 *   toast.success('删除成功')
 *   toast.error('删除失败')
 *   toast.alert('提示信息')
 */
export function useToast() {
  const addToast = useToastStore(state => state.addToast);

  return {
    success: (message: string, duration?: number) => addToast('success', message, duration),
    error: (message: string, duration?: number) => addToast('error', message, duration),
    info: (message: string, duration?: number) => addToast('info', message, duration),
    warning: (message: string, duration?: number) => addToast('warning', message, duration),
    loading: (message: string) => addToast('loading', message, 0),
    alert: (message: string) => addToast('info', message),
  };
}

/**
 * 使用确认对话框的 Hook
 * 返回一个 Promise，当用户点击确认时 resolve true，取消时 resolve false
 * 使用方式:
 *   const confirm = useConfirm()
 *   if (await confirm.show('确定删除吗？', '此操作无法撤销')) {
 *     // 用户点击了确认
 *   }
 *
 * 或者直接指定回调（用于长按等同步场景）:
 *   const confirm = useConfirm()
 *   confirm.ask('确定删除吗？', 'title', {
 *     onConfirm: () => { doDelete() }
 *   })
 */
export function useConfirm() {
  const showConfirm = useToastStore(state => state.showConfirm);
  const hideConfirm = useToastStore(state => state.hideConfirm);

  return {
    show: (
      message: string,
      title = '提示',
      options?: { confirmText?: string; cancelText?: string; isDangerous?: boolean }
    ): Promise<boolean> => {
      return new Promise(resolve => {
        showConfirm({
          title,
          message,
          confirmText: options?.confirmText || '确定',
          cancelText: options?.cancelText || '取消',
          isDangerous: options?.isDangerous ?? false,
          onConfirm: () => {
            hideConfirm();
            resolve(true);
          },
          onCancel: () => {
            hideConfirm();
            resolve(false);
          },
        });
      });
    },
    // 用于长按等需要立即响应的场景
    ask: (
      message: string,
      title = '提示',
      options?: {
        confirmText?: string;
        cancelText?: string;
        isDangerous?: boolean;
        onConfirm?: () => void;
        onCancel?: () => void;
      }
    ): void => {
      showConfirm({
        title,
        message,
        confirmText: options?.confirmText || '确定',
        cancelText: options?.cancelText || '取消',
        isDangerous: options?.isDangerous ?? false,
        onConfirm: () => {
          hideConfirm();
          options?.onConfirm?.();
        },
        onCancel: () => {
          hideConfirm();
          options?.onCancel?.();
        },
      });
    },
  };
}
