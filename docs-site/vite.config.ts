import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { operations } from './scripts/operations.ts'

// Đường dẫn tương đối kết hợp định tuyến theo dấu # giúp trang tài liệu hoạt động ổn định trên GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'constructtwin-openapi-virtual',
      resolveId(id) {
        if (id === 'virtual:operations') return '\0' + id
      },
      load(id) {
        if (id === '\0' + 'virtual:operations') {
          return 'export default ' + JSON.stringify(operations())
        }
      },
    },
  ],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
})
