import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { defineConfig, loadEnv } from 'vite';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const COMPRESSIBLE_EXTS = new Set(['.js', '.css', '.html', '.svg', '.json']);

function precompressDirectory(dir: string) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      precompressDirectory(fullPath);
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if (!COMPRESSIBLE_EXTS.has(ext)) continue;

    const raw = fs.readFileSync(fullPath);
    if (raw.byteLength < 1024) continue;

    fs.writeFileSync(`${fullPath}.gz`, zlib.gzipSync(raw, {level: 9}));
    fs.writeFileSync(
      `${fullPath}.br`,
      zlib.brotliCompressSync(raw, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
        },
      }),
    );
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, configDir, 'VITE_');
  const configuredApiUrl = (env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
  const apiProxyTarget = /^https?:\/\//i.test(configuredApiUrl)
    ? configuredApiUrl
    : 'http://localhost:4000';

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'optimize-dist-bundle',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(configDir, 'dist');
          // Remove unused legacy raw image folder copied from public/assets/aistudio
          const unusedRawUploads = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(unusedRawUploads)) {
            fs.rmSync(unusedRawUploads, {recursive: true, force: true});
          }
          precompressDirectory(distDir);
        },
      },
    ],
    build: {
      minify: true,
      cssMinify: true,
      sourcemap: false,
      assetsInlineLimit: 4096,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/react/')
            ) {
              return 'react-vendor';
            }
            if (
              id.includes('node_modules/react-router-dom/') ||
              id.includes('node_modules/react-router/')
            ) {
              return 'router';
            }
            if (id.includes('node_modules/@tanstack/react-query/')) {
              return 'query';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'icons';
            }
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(configDir, '.'),
      },
    },
    server: {
      allowedHosts: true,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
        '/socket.io': {
          target: apiProxyTarget,
          changeOrigin: true,
          ws: true,
        },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
