/**
 * Hash navigation with overlays kept in history.state, so the phone's Back button closes a sheet
 * before it leaves the page. Hashes use letters, digits and hyphens only: #quran-2-255.
 */
import { useSyncExternalStore } from 'react'
import { uid } from './store'

export type Overlay =
  | { t: 'ayah'; s: number; a: number }
  | { t: 'words'; s: number; a: number; w?: number }
  | { t: 'entry'; id?: string; s?: number; a?: number }
  | { t: 'note'; id?: string; s?: number; a?: number }
  | { t: 'label'; id?: string }
  | { t: 'collections'; s: number; a: number }
  | { t: 'goto' } | { t: 'display' }
interface Loc { hash: string; overlay: Overlay | null; /** restore the exact scroll position */ resume: boolean; tick: number }

const read = (tick: number, resume: boolean): Loc => ({
  hash: decodeURIComponent(location.hash.slice(1)) || 'home',
  overlay: history.state?.ov ?? null, resume: resume || !!history.state?.resume, tick,
})
let loc = read(0, true)
const subs = new Set<() => void>()
const emit = (l: Loc) => { loc = l; subs.forEach((f) => f()) }
export const useLoc = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => loc)
export const getLoc = () => loc

const pageScroll = new Map<string, number>()
export const savedScroll = (h: string) => pageScroll.get(h) ?? 0

addEventListener('popstate', () => {
  const n = read(loc.tick, true)
  // Closing or reopening a sheet on the same page must not move the page underneath it.
  emit(n.hash === loc.hash ? { ...n, tick: loc.tick } : { ...n, tick: loc.tick + 1 })
})

export function go(hash: string, opts: { resume?: boolean } = {}) {
  if (!loc.hash.startsWith('quran-')) pageScroll.set(loc.hash, scrollY)
  const st = opts.resume ? { resume: true } : null
  history[loc.overlay ? 'replaceState' : 'pushState'](st, '', location.pathname + location.search + '#' + hash)
  pageScroll.delete(hash)
  emit({ hash, overlay: null, resume: !!opts.resume, tick: loc.tick + 1 })
}
export function openOverlay(o: Overlay) {
  // A new entry or note gets its id now, so the editor stays the same one before and after its first save.
  const ov: Overlay = (o.t === 'entry' || o.t === 'note') && !o.id ? { ...o, id: uid() } : o
  history[loc.overlay ? 'replaceState' : 'pushState']({ ...history.state, ov }, '')
  emit({ ...loc, overlay: ov })
}
export const closeOverlay = () => { if (loc.overlay) history.back() }
/** Keep the address in step with the ayah being read, without a navigation. */
export function syncHash(hash: string) {
  if (loc.overlay || loc.hash === hash) return
  history.replaceState({ resume: true }, '', location.pathname + location.search + '#' + hash)
  loc = { ...loc, hash }
}
export const ayahHash = (s: number, a: number) => `quran-${s}-${a}`
export const goAyah = (s: number, a: number, resume = false) => go(ayahHash(s, a), { resume })
