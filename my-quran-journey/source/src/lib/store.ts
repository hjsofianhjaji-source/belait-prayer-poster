/**
 * Personal data store: an in-memory copy that the UI reads, written through to IndexedDB on every
 * change. Writes to the same record are coalesced while a transaction is running, so typing saves
 * continuously without piling up work.
 */
import { openDB, type IDBPDatabase } from 'idb'
import { useSyncExternalStore } from 'react'
import { TABLES, type KV, type Rec, type Settings, type Table, type Tables, type Label, type LabelColor } from './types'

export type Rows = { [T in Table]: Record<string, Tables[T]> }
export interface State extends Rows { kv: KV; saving: 'saved' | 'saving' | 'error'; persistent: boolean }

export const DEFAULT_SETTINGS: Settings = {
  lang: 'ms', theme: 'auto', arabicSize: 32, textSize: 17, showMs: true, showEn: false, showNotes: true, mode: 'ayah',
}
const emptyKV = (): KV => ({ settings: { ...DEFAULT_SETTINGS }, lastRead: null, checkpoint: null, recents: [], lastBackup: null, seeded: false })
export const emptyRows = () => Object.fromEntries(TABLES.map((t) => [t, {}])) as unknown as Rows

let state: State = { ...emptyRows(), kv: emptyKV(), saving: 'saved', persistent: true }
const subs = new Set<() => void>()
export const getState = () => state
function update(patch: Partial<State>) { state = { ...state, ...patch }; subs.forEach((f) => f()) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
/** The selector must return something already held in the state, not a new object. */
export function useStore<T>(sel: (s: State) => T): T { return useSyncExternalStore(subscribe, () => sel(state)) }

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9)

/* ---------- writing ---------- */
let db: IDBPDatabase | null = null
type Op = { table: Table | 'kv'; id: string; value: unknown }
const queue = new Map<string, Op>()
let running: Promise<void> | null = null
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('mqj')

/**
 * Safety copy. IndexedDB commits a few milliseconds after a keystroke; if the app is killed in between,
 * that text would be lost. localStorage is written at once, so unsaved entries and notes wait there and
 * are put back at the next start.
 */
const JOURNAL = 'mqj-unsaved'
const unsaved = new Map<string, Op>()
function writeJournal() {
  try { if (unsaved.size) localStorage.setItem(JOURNAL, JSON.stringify([...unsaved.values()])); else localStorage.removeItem(JOURNAL) } catch { /* IndexedDB is still the real store */ }
}
function replayJournal(rows: Rows) {
  let ops: Op[] = []
  try { ops = JSON.parse(localStorage.getItem(JOURNAL) ?? '[]') } catch { /* unreadable: nothing to replay */ }
  for (const { table, id, value } of Array.isArray(ops) ? ops : []) {
    if (table !== 'entries' && table !== 'notes') continue
    const rec = value as Rec | undefined, old = rows[table][id]
    if (rec ? rec.id === id && (!old || rec.updatedAt > old.updatedAt) : old) rec ? put(table, rec as never) : remove(table, id)
  }
}

async function drain() {
  while (queue.size) {
    const batch = [...queue.entries()]
    queue.clear()
    try {
      if (!db) throw new Error('no database')
      const tx = db.transaction([...TABLES, 'kv'], 'readwrite')
      for (const [, op] of batch) {
        const st = tx.objectStore(op.table)
        if (op.value === undefined) void st.delete(op.id)
        else if (op.table === 'kv') void st.put(op.value, op.id)
        else void st.put(op.value)
      }
      await tx.done
      for (const [k, op] of batch) if (unsaved.get(k) === op) unsaved.delete(k)
      writeJournal()
      channel?.postMessage(batch.map(([, op]) => op))
    } catch (e) {
      console.error('Saving failed', e)
      for (const [k, op] of batch) if (!queue.has(k)) queue.set(k, op) // retried with the next change
      update({ saving: 'error' })
      return
    }
  }
  update({ saving: 'saved' })
}
function persist(op: Op) {
  queue.set(`${op.table}/${op.id}`, op)
  if (op.table === 'entries' || op.table === 'notes') { unsaved.set(`${op.table}/${op.id}`, op); writeJournal() }
  if (state.saving !== 'saving') state = { ...state, saving: 'saving' }
  running ??= drain().finally(() => { running = null })
}
/** Resolves once everything changed so far is on disk (or has failed). */
export async function flush() { while (running) await running; return state.saving !== 'error' }

/* ---------- API ---------- */
export function put<T extends Table>(table: T, rec: Tables[T]) {
  persist({ table, id: rec.id, value: rec })
  update({ [table]: { ...state[table], [rec.id]: rec } } as Partial<State>)
}
export function remove(table: Table, id: string) {
  const { [id]: _gone, ...rest } = state[table] as Record<string, Rec>
  persist({ table, id, value: undefined })
  update({ [table]: rest } as Partial<State>)
}
export function setKV<K extends keyof KV>(k: K, v: KV[K]) {
  persist({ table: 'kv', id: k, value: v })
  update({ kv: { ...state.kv, [k]: v } })
}
export const setSettings = (p: Partial<Settings>) => setKV('settings', { ...state.kv.settings, ...p })

export function deleteLabel(id: string) {
  for (const t of ['entries', 'notes'] as const)
    for (const r of Object.values(state[t])) if (r.labels.includes(id)) put(t, { ...r, labels: r.labels.filter((x: string) => x !== id) } as never)
  remove('labels', id)
}
export function deleteCollection(id: string) {
  for (const r of Object.values(state.saved)) if (r.collections.includes(id)) patchSaved(r.s, r.a, { collections: r.collections.filter((x: string) => x !== id) })
  remove('collections', id)
}
export function patchSaved(s: number, a: number, p: Partial<Tables['saved']>) {
  const id = `${s}:${a}`, now = Date.now()
  const next = { ...(state.saved[id] ?? { id, s, a, bookmark: false, fav: false, collections: [], createdAt: now }), ...p, updatedAt: now }
  if (next.bookmark || next.fav || next.collections.length) put('saved', next)
  else remove('saved', id)
}

/** Replace everything (restore) or wipe everything (delete all). */
export async function replaceAll(rows: Rows, kv: Partial<KV>) {
  await flush()
  const nextKV: KV = { ...emptyKV(), ...kv, seeded: true }
  if (db) {
    const tx = db.transaction([...TABLES, 'kv'], 'readwrite')
    for (const t of TABLES) {
      const st = tx.objectStore(t)
      void st.clear()
      for (const r of Object.values(rows[t])) void st.put(r)
    }
    const st = tx.objectStore('kv')
    void st.clear()
    for (const [k, v] of Object.entries(nextKV)) void st.put(v, k)
    await tx.done // all or nothing
    channel?.postMessage('reload')
  }
  queue.clear(); unsaved.clear(); writeJournal()
  update({ ...rows, kv: nextKV, saving: 'saved' })
}

const DEFAULT_LABELS: [string, LabelColor][] = [
  ['Iman', 'moss'], ['Takwa', 'teal'], ['Sabar', 'sky'], ['Syukur', 'sand'], ['Tawakal', 'olive'], ['Akhirat', 'plum'],
  ['Kepimpinan', 'clay'], ['Akhlak', 'rose'], ['Ketenangan Jiwa', 'sky'], ['Doa', 'teal'], ['Kehidupan', 'olive'], ['Bahasa Arab', 'sand'],
]
/** Fixed ids, so the starter labels match up when a backup is merged on another device. */
export const defaultLabels = (): Record<string, Label> => Object.fromEntries(DEFAULT_LABELS.map(([name, color], i) => {
  const id = 'std' + name.toLowerCase().replace(/\W/g, '')
  return [id, { id, name, color, createdAt: i, updatedAt: i }]
}))

/* ---------- loading ---------- */
async function readAll() {
  const rows = emptyRows()
  const kv = emptyKV()
  if (!db) return { rows, kv }
  const tx = db.transaction([...TABLES, 'kv'])
  await Promise.all(TABLES.map(async (t) => { for (const r of await tx.objectStore(t).getAll()) (rows[t] as Record<string, Rec>)[r.id] = r }))
  const st = tx.objectStore('kv')
  const [keys, vals] = await Promise.all([st.getAllKeys(), st.getAll()])
  keys.forEach((k, i) => { (kv as unknown as Record<string, unknown>)[String(k)] = vals[i] })
  kv.settings = { ...DEFAULT_SETTINGS, ...kv.settings }
  return { rows, kv }
}

export async function initStore() {
  try {
    db = await openDB('my-quran-journey', 1, {
      upgrade(d) { for (const t of TABLES) d.createObjectStore(t, { keyPath: 'id' }); d.createObjectStore('kv') },
      terminated() { db = null; update({ saving: 'error' }) },
    })
  } catch (e) { console.error('IndexedDB unavailable', e) }
  const { rows, kv } = await readAll()
  update({ ...rows, kv, persistent: !!db })
  replayJournal(rows)
  if (!kv.seeded) {
    for (const l of Object.values(defaultLabels())) put('labels', l)
    setKV('seeded', true)
  }
  if (channel) channel.onmessage = async (m: MessageEvent<Op[] | 'reload'>) => {
    if (m.data === 'reload') { const x = await readAll(); update({ ...x.rows, kv: x.kv }); return }
    for (const op of m.data) {
      if (queue.has(`${op.table}/${op.id}`)) continue
      if (op.table === 'kv') update({ kv: { ...state.kv, [op.id]: op.value } })
      else {
        const next = { ...state[op.table] } as Record<string, unknown>
        if (op.value === undefined) delete next[op.id]; else next[op.id] = op.value
        update({ [op.table]: next } as Partial<State>)
      }
    }
  }
}
/** Ask the browser not to evict the diary when space runs low. */
export const requestPersistence = () => { void navigator.storage?.persist?.().catch(() => false) }
