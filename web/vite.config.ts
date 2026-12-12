import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {
      // Vite replaces its default deny list when one is supplied.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.sync-data/**', '*.har'],
    },
    proxy: { '/api': { target: 'http://127.0.0.1:4177', changeOrigin: true } },
  },
  preview: {
    host: '127.0.0.1',
    proxy: { '/api': { target: 'http://127.0.0.1:4177', changeOrigin: true } },
  },
});
