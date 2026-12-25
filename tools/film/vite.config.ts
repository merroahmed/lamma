// A second, quiet dev server for long renders: it never reloads the page while frames are being written.
import { defineConfig } from 'vite'
export default defineConfig({ root: new URL('../../', import.meta.url).pathname.slice(1), cacheDir: 'node_modules/.vite-film', server: { port: 5198, strictPort: true, hmr: false, watch: null } })
