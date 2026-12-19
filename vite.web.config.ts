import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Keep the downloadable build standalone. For hosting, group the historical
// quotes into independently cacheable modules that browsers can load in parallel.
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'rate-history',
      enforce: 'pre',
      load(id) {
        if (!id.endsWith('/data/rates.csv?raw')) return
        const csv = readFileSync('data/rates.csv', 'utf8')
        const chunks = csv.match(/[\s\S]{1,145000}/g)!
        const imports = chunks.map((chunk,i) => {
          this.emitFile({type:'asset',fileName:'history/'+i+'.js',source:'export default '+JSON.stringify(chunk)})
          return 'import part'+i+' from "/history/'+i+'.js"'
        })
        return imports.join('\n')+'\nexport default ['+chunks.map((_,i)=>'part'+i).join(',')+'].join("")'
      },
      transformIndexHtml(html) {
        const notices = readFileSync('THIRD-PARTY.txt', 'utf8').replaceAll('--', '—')
        return html.replace('</body>', '<!--\n' + notices + '\n-->\n</body>')
      },
    },
  ],
  build: {
    outDir: 'web',
    assetsInlineLimit: 180000,
    rollupOptions:{
      external: /^\/history\//,
      output:{
        manualChunks(id) {
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          if (id.includes('flag-icons/flags') || id.includes('lucide-react')) return 'icons'
        }
      }
    }
  }
})
