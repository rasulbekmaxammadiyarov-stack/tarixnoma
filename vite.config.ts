import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { execSync } from 'node:child_process';

/** Unique id of this build: time + git commit (GitHub Actions passes GITHUB_SHA). */
function buildId(): string {
  let sha = (process.env.GITHUB_SHA ?? '').slice(0, 7);
  if (!sha) { try { sha = execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { sha = 'local'; } }
  const t = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
  return `${t}-${sha}`;
}
const BUILD_ID = buildId();

/**
 * Writes dist/version.json ({ buildId, builtAt }) for the in-app update check. The same id is
 * compiled into the app as __BUILD_ID__, so a running page can tell that a newer deploy exists.
 */
function versionFile(): Plugin {
  return {
    name: 'tarixnoma-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ buildId: BUILD_ID, builtAt: new Date().toISOString() }, null, 2) });
    },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [react(), versionFile()],
  base: './',
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  define: { __BUILD_ID__: JSON.stringify(command === 'build' ? BUILD_ID : 'dev') },
  // single-page app (~165 kB gzipped); one bundle keeps offline use simple
  build: {
    chunkSizeWarningLimit: 800,
    // file names carry a content hash (cache-safe); vendor chunks are cached separately from app code
    rollupOptions: { output: { manualChunks: { supabase: ['@supabase/supabase-js'], react: ['react', 'react-dom', 'react-router-dom'] } } },
  },
}));
