/** Serves the built site for local testing: npm run preview [-- port] */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
export const serve = (port) => new Promise((ok) => {
  const s = createServer(async (req, res) => {
    const f = resolve(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html')))
    if (!f.startsWith(root + sep)) { res.writeHead(403).end(); return }
    try { const b = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }).end(b) } catch { res.writeHead(404).end('Not found') }
  }).listen(port, () => ok(s))
})
if (process.argv[1] === fileURLToPath(import.meta.url)) { const p = +(process.argv[2] ?? 4173); await serve(p); console.log(`My Quran Journey: http://localhost:${p}/`) }
