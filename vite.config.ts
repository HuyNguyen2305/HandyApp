/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// One policy for `vite preview` (so e2e tests run under it) and for Cloudflare Pages (emitted as dist/_headers).
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' https://www.youtube.com https://s.ytimg.com https://player.vimeo.com", // wasm: Shiki's grammar engine
  "style-src 'self' 'unsafe-inline'", // React and Shiki set inline styles
  "img-src 'self' blob: data: https://i.ytimg.com",
  "media-src 'self' blob: https:", // direct video links can live on any host
  "frame-src https://www.youtube.com https://player.vimeo.com",
  "worker-src 'self' blob:",
  "connect-src 'self' blob: data:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export default defineConfig({
  plugins: [
    react(),
    { name: 'pages-headers', generateBundle() { this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n  Content-Security-Policy: ${CSP}\n  Permissions-Policy: camera=(self)\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n` }); } },
  ],
  preview: { headers: { 'Content-Security-Policy': CSP, 'Permissions-Policy': 'camera=(self)' } },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/unit/setup.ts'],
  },
});
