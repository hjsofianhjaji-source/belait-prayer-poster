import { foldArabic, foldLatin, isArabic, nameKey } from './arabic'
import { allArabic, allTranslation, fromIndex, isWordToken, loadImlai, loadTranslation, surahs, valid, type Surah, type TransId } from './quran'
import type { State } from './store'

export interface AyahHit { s: number; a: number }
export interface Results {
  jump: AyahHit | null; surahs: Surah[]
  arabic: AyahHit[]; ms: AyahHit[]; en: AyahHit[]
  /** true when Arabic matched only after ignoring alefs */ loose: boolean
}

export function findSurahs(q: string): Surah[] {
  const n = Number(q.trim())
  if (Number.isInteger(n) && n >= 1 && n <= 114) return [surahs[n - 1]]
  if (isArabic(q)) { const k = foldArabic(q).replace(/^سوره /, ''); return k ? surahs.filter((s) => foldArabic(s.ar).includes(k)) : [] }
  const k = nameKey(q)
  if (!k || (k.length < 2 && q.trim().length > 2)) return []
  const rank = (s: Surah) => [s.name, s.tname].reduce((r, x) => Math.min(r, nameKey(x) === k ? 0 : nameKey(x).startsWith(k) ? 1 : nameKey(x).includes(k) ? 2 : 9), foldLatin(s.en).includes(foldLatin(q).trim()) ? 3 : 9)
  return surahs.map((s) => [rank(s), s] as const).filter(([r]) => r < 9).sort((x, y) => x[0] - y[0] || x[1].n - y[1].n).map(([, s]) => s)
}

/** "1:5", "38 29", "2.255", "kahfi 10" */
export function parseRef(q: string): AyahHit | null {
  const m = /^\s*(\d{1,3})\s*[:.\s]\s*(\d{1,3})\s*$/.exec(q)
  if (m) return valid(+m[1], +m[2]) ? { s: +m[1], a: +m[2] } : null
  const n = /^(.*\D)[\s:]+(\d{1,3})\s*$/.exec(q)
  if (n) { const s = findSurahs(n[1])[0]; if (s && valid(s.n, +n[2])) return { s: s.n, a: +n[2] } }
  return null
}

let folded: { uth: string[]; imlai: string[] } | null = null
const foldedTrans: Partial<Record<TransId, string[]>> = {}
const hits = (list: string[], test: (t: string) => boolean) => list.flatMap((t, i) => (test(t) ? [fromIndex(i)] : []))

export async function searchQuran(q: string): Promise<Results> {
  const res: Results = { jump: parseRef(q), surahs: findSurahs(q), arabic: [], ms: [], en: [], loose: false }
  if (isArabic(q)) {
    const k = foldArabic(q)
    if (k.length < 2) return res
    if (!folded) {
      const im = await loadImlai()
      // The basmala Tanzil prints before ayah 1 is a header here, so it is not searched as part of the ayah.
      const uth = allArabic().map((t, i) => { const { s, a } = fromIndex(i); return a === 1 && s !== 1 && s !== 9 ? t.split(' ').slice(4).join(' ') : t })
      folded = { uth: uth.map((t) => foldArabic(t.split(' ').filter(isWordToken).join(' '))), imlai: im.map(foldArabic) }
    }
    const f = folded
    res.arabic = f.uth.flatMap((t, i) => (t.includes(k) || f.imlai[i].includes(k) ? [fromIndex(i)] : []))
    if (!res.arabic.length) {
      const bare = k.replace(/ا/g, '')
      if (bare.length > 2) { res.arabic = hits(f.uth, (t) => t.replace(/ا/g, '').includes(bare)); res.loose = res.arabic.length > 0 }
    }
  } else {
    const k = foldLatin(q).trim()
    if (k.length < 3 || /^[\d\s:.]+$/.test(k)) return res
    for (const id of ['ms', 'en'] as const) {
      await loadTranslation(id)
      foldedTrans[id] ??= allTranslation(id).map(foldLatin)
      res[id] = hits(foldedTrans[id]!, (t) => t.includes(k))
    }
  }
  return res
}

export function searchPersonal(q: string, st: State) {
  const k = isArabic(q) ? foldArabic(q) : foldLatin(q).trim()
  const has = (...f: string[]) => f.some((x) => (isArabic(q) ? foldArabic(x) : foldLatin(x)).includes(k))
  if (k.length < 2) return { entries: [], notes: [], labels: [] }
  const labels = Object.values(st.labels).filter((l) => has(l.name))
  const ids = new Set(labels.map((l) => l.id))
  return {
    labels,
    entries: Object.values(st.entries).filter((e) => has(e.title, e.text, e.insight, e.action) || e.labels.some((l) => ids.has(l))).sort((a, b) => b.createdAt - a.createdAt),
    notes: Object.values(st.notes).filter((n) => has(n.text) || n.labels.some((l) => ids.has(l))).sort((a, b) => b.updatedAt - a.updatedAt),
  }
}
/** Split text around matches of q, for highlighting. Offsets are safe because folding NFC Latin text keeps length. */
export function marks(text: string, q: string): [string, boolean][] {
  const k = foldLatin(q).trim(), f = [...text].map((c) => foldLatin(c).slice(0, 1) || c).join('')
  if (k.length < 2 || f.length !== text.length) return [[text, false]]
  const out: [string, boolean][] = []
  let i = 0
  for (let j; (j = f.indexOf(k, i)) >= 0; i = j + k.length) { if (j > i) out.push([text.slice(i, j), false]); out.push([text.slice(j, j + k.length), true]) }
  if (i < text.length) out.push([text.slice(i), false])
  return out
}
