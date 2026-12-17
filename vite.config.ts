import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Lắng nghe trên mọi interface để máy khác cùng mạng LAN truy cập được qua http://<IP-máy>:5173
    host: true,
    port: 5173,
    // Backend ai_agent_law chưa bật CORS nên đi qua proxy: /api/ask -> http://localhost:8000/ask
    proxy: {
      '/api': {
        target: process.env.VITE_API_TARGET ?? 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
