import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  // single-page app (~165 kB gzipped); one bundle keeps offline use simple
  build: {
    chunkSizeWarningLimit: 800,
    // vendor chunks are cached separately from app code between deploys
    rollupOptions: { output: { manualChunks: { supabase: ['@supabase/supabase-js'], react: ['react', 'react-dom', 'react-router-dom'] } } },
  },
});
