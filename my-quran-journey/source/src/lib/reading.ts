import { toast } from '../ui/base'
import { t } from './i18n'
import { ref } from './quran'
import { getState, put, setKV, uid } from './store'

/** The intentional stopping point. Browsing never changes it; only this does. */
export function setCheckpoint(s: number, a: number) {
  const before = getState().kv.checkpoint
  setKV('checkpoint', { s, a, at: Date.now() })
  toast(`${t('Tempat berhenti', 'Stopping point')}: ${ref(s, a)}`, () => setKV('checkpoint', before))
}
export function touchRecent(s: number, a: number) {
  setKV('recents', [{ s, a, at: Date.now() }, ...getState().kv.recents.filter((r) => r.s !== s || r.a !== a)].slice(0, 20))
}
let current: string | null = null
export const endSession = () => { current = null }
/** Add the ayah being read to today's reading history. Jumping far ahead starts a new line. */
export function recordReading(s: number, a: number) {
  const now = Date.now(), all = getState().sessions
  const c = current ? all[current] : Object.values(all).sort((x, y) => y.updatedAt - x.updatedAt)[0]
  if (c && c.s === s && now - c.updatedAt < 30 * 60_000 && a >= c.from - 12 && a <= c.to + 12) {
    current = c.id
    put('sessions', { ...c, from: Math.min(c.from, a), to: Math.max(c.to, a), updatedAt: now })
  } else {
    current = uid()
    put('sessions', { id: current, s, from: a, to: a, createdAt: now, updatedAt: now })
  }
}
