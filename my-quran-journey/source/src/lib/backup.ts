import { valid } from './quran'
import { DEFAULT_SETTINGS, defaultLabels, emptyRows, flush, getState, replaceAll, setKV, type Rows } from './store'
import { LABEL_COLORS, NOTE_COLORS, TABLES, type KV, type Place, type Rec, type Table } from './types'

export const SCHEMA = 1
export function exportJSON() {
  const st = getState()
  return JSON.stringify({
    app: 'my-quran-journey', schema: SCHEMA, exportedAt: new Date().toISOString(),
    data: Object.fromEntries(TABLES.map((t) => [t, Object.values(st[t])])),
    kv: { settings: st.kv.settings, lastRead: st.kv.lastRead, checkpoint: st.kv.checkpoint, recents: st.kv.recents },
  }, null, 1)
}
export function download(name: string, text: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}
export const canShareFiles = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.json', { type: 'application/json' })] }) } catch { return false } }
export const shareFile = (name: string, text: string, type: string) => navigator.share({ files: [new File([text], name, { type })] })
export const markBackedUp = () => setKV('lastBackup', Date.now())

/* ---------- restore: nothing in the file is trusted ---------- */
type J = Record<string, unknown>
const obj = (x: unknown): J | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as J) : null)
const str = (x: unknown, max = 200_000) => (typeof x === 'string' ? x.slice(0, max) : '')
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0)
const ids = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((v): v is string => typeof v === 'string'))] : [])
const pick = <T extends string>(x: unknown, all: readonly T[]) => (all.includes(x as T) ? (x as T) : all[0])
const place = (x: unknown): Place | null => { const o = obj(x); return o && valid(num(o.s), num(o.a)) ? { s: num(o.s), a: num(o.a), at: num(o.at), frac: Math.min(1, Math.max(0, num(o.frac))) } : null }

function clean(t: Table, x: unknown): Rec | null {
  const o = obj(x)
  if (!o || !str(o.id, 100)) return null
  const base = { id: str(o.id, 100), createdAt: num(o.createdAt), updatedAt: num(o.updatedAt) }
  const at = { s: num(o.s), a: num(o.a) }
  const refOk = valid(at.s, at.a)
  switch (t) {
    case 'entries': return refOk ? { ...base, ...at, title: str(o.title), text: str(o.text), insight: str(o.insight), action: str(o.action), labels: ids(o.labels), fav: o.fav === true } as Rec : null
    case 'notes': return refOk ? { ...base, ...at, text: str(o.text), color: pick(o.color, NOTE_COLORS), pinned: o.pinned === true, labels: ids(o.labels) } as Rec : null
    case 'labels': return str(o.name).trim() ? { ...base, name: str(o.name, 60).trim(), color: pick(o.color, LABEL_COLORS) } as Rec : null
    case 'saved': return refOk ? { ...base, id: `${at.s}:${at.a}`, ...at, bookmark: o.bookmark === true, fav: o.fav === true, collections: ids(o.collections) } as Rec : null
    case 'collections': return str(o.name).trim() ? { ...base, name: str(o.name, 80).trim() } as Rec : null
    case 'sessions': return valid(at.s, num(o.from)) && valid(at.s, num(o.to)) ? { ...base, s: at.s, from: num(o.from), to: num(o.to) } as Rec : null
  }
}

export interface Parsed { rows: Rows; kv: Partial<KV>; exportedAt: string; counts: Record<Table, number>; skipped: number }
export function parseBackup(text: string): Parsed {
  let j: J | null
  try { j = obj(JSON.parse(text)) } catch { throw new Error('not-json') }
  const data = obj(j?.data)
  if (!j || j.app !== 'my-quran-journey' || !data) throw new Error('not-backup')
  if (num(j.schema) > SCHEMA) throw new Error('newer')
  const rows = emptyRows(), counts = {} as Record<Table, number>
  let skipped = 0
  for (const t of TABLES) {
    const src = Array.isArray(data[t]) ? (data[t] as unknown[]) : []
    for (const x of src) { const r = clean(t, x); if (r) (rows[t] as Record<string, Rec>)[r.id] = r; else skipped++ }
    counts[t] = Object.keys(rows[t]).length
  }
  const k = obj(j.kv) ?? {}, s = obj(k.settings) ?? {}
  const settings = { ...DEFAULT_SETTINGS }
  for (const key of Object.keys(settings) as (keyof typeof settings)[]) if (typeof s[key] === typeof settings[key]) (settings as J)[key] = s[key]
  settings.lang = pick(settings.lang, ['ms', 'en']); settings.theme = pick(settings.theme, ['auto', 'light', 'dark']); settings.mode = pick(settings.mode, ['ayah', 'mushaf'])
  settings.arabicSize = Math.min(60, Math.max(22, settings.arabicSize)); settings.textSize = Math.min(28, Math.max(14, settings.textSize))
  return {
    rows, counts, skipped, exportedAt: str(j.exportedAt, 40),
    kv: { settings, lastRead: place(k.lastRead), checkpoint: place(k.checkpoint), recents: Array.isArray(k.recents) ? k.recents.map(place).filter((x): x is Place => !!x).slice(0, 20) : [] },
  }
}
const newest = (a: Place | null, b: Place | null) => (!a || !b ? a ?? b : a.at >= b.at ? a : b)

export async function restore(b: Parsed, how: 'merge' | 'replace') {
  await flush()
  const st = getState()
  if (how === 'replace') return replaceAll(b.rows, { ...b.kv, lastBackup: st.kv.lastBackup })
  const rows = emptyRows()
  // A label or collection with the same name on both sides becomes one.
  const alias = new Map<string, string>()
  for (const t of ['labels', 'collections'] as const) {
    const byName = new Map(Object.values(st[t]).map((x) => [x.name.toLowerCase(), x.id]))
    for (const x of Object.values(b.rows[t])) { const id = byName.get(x.name.toLowerCase()); if (id && id !== x.id && !st[t][x.id]) alias.set(x.id, id) }
  }
  const map = (l: string[]) => [...new Set(l.map((x) => alias.get(x) ?? x))]
  for (const t of TABLES) {
    const out: Record<string, Rec> = { ...st[t] }
    for (const r of Object.values(b.rows[t]) as (Rec & { labels?: string[]; collections?: string[] })[]) {
      if (alias.has(r.id)) continue
      const n = { ...r, ...(r.labels && { labels: map(r.labels) }), ...(r.collections && { collections: map(r.collections) }) }
      if (!out[r.id] || n.updatedAt > out[r.id].updatedAt) out[r.id] = n
    }
    ;(rows as unknown as Record<string, unknown>)[t] = out
  }
  return replaceAll(rows, { ...st.kv, lastRead: newest(st.kv.lastRead, b.kv.lastRead ?? null), checkpoint: newest(st.kv.checkpoint, b.kv.checkpoint ?? null) })
}
export const wipe = () => replaceAll({ ...emptyRows(), labels: defaultLabels() }, { settings: getState().kv.settings })
