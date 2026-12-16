import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
export default defineConfig({
  plugins: [
    {
      name: 'release-assets',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'licenses/assets.txt',
          source: readFileSync(new URL('./ASSETS.md', import.meta.url), 'utf8'),
        })
        for (const fileName of ['previews/hero-motion.mp4', 'previews/fellowship.png']) {
          this.emitFile({ type: 'asset', fileName, source: readFileSync(new URL(fileName, import.meta.url)) })
        }
      },
    },
  ],
  build: {
    rollupOptions: {
      input: { game: 'index.html', classic: 'classic.html', studio: 'scripts/characters/studio.html' },
    },
  },
})
