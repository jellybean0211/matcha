import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const port = Number(process.env.PORT ?? 5173);
/** Set by Playwright: no reloads while other people edit files. */
const frozen = process.env.FROZEN === '1';
export default defineConfig({
  plugins: [viteSingleFile()],
  cacheDir: `node_modules/.vite-${port}`,
  server: { port, strictPort: true, hmr: frozen ? false : undefined, watch: frozen ? null : undefined },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, outDir: process.env.OUT_DIR ?? 'dist', emptyOutDir: true },
});
