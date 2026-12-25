import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backendUrl = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:4000';
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0', // 监听全部网卡
    port: 5173,
    proxy: {
      '/api': {
        target: backendUrl,
        changeOrigin: true,
      },
      '/media-files': {
        target: backendUrl,
        changeOrigin: true,
      },
    },
  },
});
