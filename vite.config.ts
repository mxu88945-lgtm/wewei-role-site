import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/wewei-role-site/',
  build: {
    // v368: esbuild's CSS minifier only writes -webkit-backdrop-filter when a Safari/iOS target needs it.
    // Pin the targets (Vite's own defaults) so the iPhone PWA keeps the prefixed blur even if Vite changes them;
    // src/themeFrostnoteBuild.test.ts checks the built 磨砂信笺 CSS still has it.
    cssTarget: ['chrome87', 'edge88', 'firefox78', 'safari14', 'ios14'],
    rollupOptions: {
      output: {
        // Third-party code changes rarely; a separate chunk keeps its cache across app updates.
        manualChunks(id) {
          if (id.includes('node_modules')) return 'vendor'
        }
      }
    }
  },
  server: {
    port: 5173,
    open: true
  }
})