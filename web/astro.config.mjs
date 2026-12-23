import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://urriplatforms.com',
  devToolbar: { enabled: false },
  // Nothing is inlined, so the server can send a strict content security policy.
  build: { inlineStylesheets: 'never', format: 'directory' },
  vite: { build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900 } },
});
