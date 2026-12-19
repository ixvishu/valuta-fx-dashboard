import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  plugins: [
    react(),
    viteSingleFile(),
    {
      name: 'standalone-licenses',
      apply: 'build',
      transformIndexHtml(html) {
        const notices = readFileSync('THIRD-PARTY.txt', 'utf8').replaceAll('--', '—')
        return html.replace('</body>', '<!--\n' + notices + '\n-->\n</body>')
      },
    },
  ],
  build: { chunkSizeWarningLimit: 3500 },
})
