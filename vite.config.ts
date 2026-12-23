import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    rollupOptions: {
      output: {
        // Stable, honestly named vendor chunks. Tone.js is only ever loaded
        // through shared/lib/tone-loader.ts, which keeps it off the critical path.
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react-vendor';
          if (/node_modules\/@tonaljs\//.test(id)) return 'tonal';
          if (/node_modules\/(tone|standardized-audio-context|automation-events)\//.test(id)) return 'tone';
        },
      },
    },
  },
})
