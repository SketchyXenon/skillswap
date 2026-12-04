import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The dev proxy forwards /api to the Django server, so the browser sees a
// same-origin API and no CORS setup is needed during development.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
