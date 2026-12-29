import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createReadStream, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'

const out = resolve(import.meta.dirname, '..')
const dataVersion = JSON.parse(readFileSync(join(out, 'data/manifest.json'), 'utf8')).version

/** The Quran data lives once, in ../data, beside the built site. Dev serves it from there. */
const serveData: Plugin = {
  name: 'serve-data',
  configureServer(s) {
    s.middlewares.use((req, res, next) => {
      const p = decodeURIComponent((req.url ?? '').split('?')[0])
      const f = resolve(join(out, p))
      if (p.startsWith('/data/') && f.startsWith(join(out, 'data')) && existsSync(f)) createReadStream(f).pipe(res)
      else next()
    })
  },
}

/** Fill in the service worker's file list and version after each build. */
const serviceWorker: Plugin = {
  name: 'service-worker',
  apply: 'build',
  buildStart() { rmSync(join(out, 'assets'), { recursive: true, force: true }) },
  closeBundle() {
    const files = ['index.html', 'manifest.webmanifest', ...readdirSync(join(out, 'icons')).map((f) => `icons/${f}`),
      ...readdirSync(join(out, 'assets')).filter((f) => !/\.woff$|cyrillic|greek|vietnamese/.test(f)).map((f) => `assets/${f}`)]
    const h = createHash('sha256')
    for (const f of files) h.update(f).update(readFileSync(join(out, f)))
    const sw = readFileSync(join(import.meta.dirname, 'src/sw.js'), 'utf8')
    h.update(sw)
    writeFileSync(join(out, 'sw.js'), sw.replace('__SHELL_VERSION__', h.digest('hex').slice(0, 12))
      .replace('__DATA_VERSION__', dataVersion).replace('/*__FILES__*/[]', JSON.stringify(files)))
  },
}

export default defineConfig({
  base: './',
  publicDir: 'static',
  plugins: [react(), serveData, serviceWorker],
  define: { __DATA_VERSION__: JSON.stringify(dataVersion) },
  build: { outDir: '..', emptyOutDir: false, assetsInlineLimit: 0, target: 'es2021' },
})
