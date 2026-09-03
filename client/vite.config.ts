import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const ip = '192.168.1.101';
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0', // 监听全部网卡
    port: 5173,
    proxy: {
      '/api': {
        target: `http://${ip}:4000`,
        changeOrigin: true
      },
    }
  }
})
