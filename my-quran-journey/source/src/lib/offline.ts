/** Downloads the Quran data for offline use, checking each file's SHA-256 before it is kept. */
import { useSyncExternalStore } from 'react'
import { DATA_VERSION, dataUrl } from './quran'

export interface Offline { state: 'unsupported' | 'idle' | 'loading' | 'ready' | 'error'; done: number; total: number; update: ServiceWorker | null }
let st: Offline = { state: 'idle', done: 0, total: 0, update: null }
const subs = new Set<() => void>()
const set = (p: Partial<Offline>) => { st = { ...st, ...p }; subs.forEach((f) => f()) }
export const useOffline = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => st)

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
export const sha256 = async (b: ArrayBuffer) => hex(await crypto.subtle.digest('SHA-256', b))
interface Manifest { version: string; files: Record<string, { bytes: number; sha256: string }> }

export async function downloadAll() {
  if (st.state === 'loading' || st.state === 'unsupported') return
  set({ state: 'loading', done: 0 })
  try {
    const cache = await caches.open(`mqj-data-${DATA_VERSION}`)
    const have = await cache.match(dataUrl('manifest.json'))
    const man: Manifest = await (have ?? await fetch(dataUrl('manifest.json'))).json()
    if (man.version !== DATA_VERSION) throw new Error('data version mismatch')
    const cached = new Set((await cache.keys()).map((r) => r.url))
    const files = Object.keys(man.files)
    set({ total: files.length })
    const todo = files.filter((f) => !cached.has(dataUrl(f)))
    set({ done: files.length - todo.length })
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let f; (f = todo.shift()); ) {
        const r = await fetch(dataUrl(f))
        if (!r.ok) throw new Error(`${f}: ${r.status}`)
        const buf = await r.arrayBuffer()
        if (await sha256(buf) !== man.files[f].sha256) { await cache.delete(dataUrl(f)); throw new Error(`${f}: checksum`) }
        await cache.put(dataUrl(f), new Response(buf, { headers: { 'content-type': f.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8' } }))
        set({ done: st.done + 1 })
      }
    }))
    await cache.put(dataUrl('manifest.json'), new Response(JSON.stringify(man), { headers: { 'content-type': 'application/json' } }))
    set({ state: 'ready' })
  } catch (e) { console.warn('Offline download stopped', e); set({ state: 'error' }) }
}

/** Re-hash every data file as the app sees it now. */
export async function verifyData() {
  const man: Manifest = await (await fetch(dataUrl('manifest.json'))).json()
  const bad: string[] = []
  for (const [f, m] of Object.entries(man.files)) if (await sha256(await (await fetch(dataUrl(f))).arrayBuffer()) !== m.sha256) bad.push(f)
  return { total: Object.keys(man.files).length, bad }
}

export async function initOffline() {
  if (import.meta.env.DEV || !('serviceWorker' in navigator) || !('caches' in window)) { set({ state: 'unsupported' }); return }
  try {
    const reg = await navigator.serviceWorker.register('./sw.js')
    const watch = (w: ServiceWorker | null) => {
      if (!w) return
      const f = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) set({ update: w }) }
      f(); w.addEventListener('statechange', f)
    }
    watch(reg.waiting); watch(reg.installing)
    reg.addEventListener('updatefound', () => watch(reg.installing))
    await navigator.serviceWorker.ready
    void downloadAll()
  } catch (e) { console.warn('No service worker', e); set({ state: 'unsupported' }) }
}
export function applyUpdate() {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  st.update?.postMessage('skip-waiting')
}
