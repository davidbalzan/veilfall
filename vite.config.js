import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
export default defineConfig({
  plugins: [
    {
      name: 'asset-credits',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'licenses/assets.txt',
          source: readFileSync(new URL('./ASSETS.md', import.meta.url), 'utf8'),
        })
      },
    },
  ],
  build: { rollupOptions: { input: { game: 'index.html', classic: 'classic.html' } } },
})
