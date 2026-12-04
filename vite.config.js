import { defineConfig } from 'vite';

// three.js alone is about 500 kB minified, so raise the warning threshold.
export default defineConfig({
  build: { chunkSizeWarningLimit: 800 },
});
