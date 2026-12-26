import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The end-to-end tests set these, to run beside a copy of the app in use.
const port = Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? 5173)
const backend = process.env.ACCOUNTABLE_BACKEND_URL ?? 'http://127.0.0.1:8000'

const serve = {
  host: '127.0.0.1',
  port,
  strictPort: true,
  // The backend compares the page's address with the Host header, so it has to stay as the browser sent it.
  proxy: { '/api': { target: backend, changeOrigin: false } },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  cacheDir: '../node_modules/.vite',
  // Prepared at start-up, so the first visit to a page never has to reload.
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-dev-runtime',
      'react-router',
      'react-router/dom',
      '@tanstack/react-query',
      '@tanstack/react-table',
      '@dnd-kit/react',
      '@dnd-kit/dom',
      'react-aria-components',
      'react-hook-form',
      'recharts',
      'lucide-react',
    ],
  },
  server: serve,
  preview: serve,
  // It's loaded from this computer, so one large file is fine.
  build: { chunkSizeWarningLimit: 3000 },
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test-setup.ts'],
    restoreMocks: true,
    coverage: {
      enabled: true,
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/testing.tsx', 'src/test-setup.ts'],
      reporter: ['text-summary', 'html'],
      // Not in frontend/, where npm run dev would take a new report for a change to the app.
      reportsDirectory: '../node_modules/.vitest-coverage',
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})
