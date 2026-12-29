/** Read-only access to the bundled Quran datasets. See DATA-SOURCES.md. */
declare const __DATA_VERSION__: string
export const DATA_VERSION = __DATA_VERSION__

export interface Surah { n: number; start: number; count: number; ar: string; name: string; tname: string; en: string; type: 'Meccan' | 'Medinan' }
export type Segment = [form: string, pos: string, features: string]
/** span: how many written words of the mushaf text the entry covers (2 in four ayahs, otherwise 1) */
export type Word = [span: number, meaning: string, translit: string, segments: Segment[]]
export type TransId = 'ms' | 'en'

export const surahs: Surah[] = []
let ayahText: string[] = []
let juzStarts: number[] = []
let pageStarts: number[] = []
export const TOTAL = 6236
export let tanzilNotice = ''

export const dataUrl = (p: string) => new URL(`data/${p}`, document.baseURI).href
async function get(p: string) {
  const r = await fetch(dataUrl(p))
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`)
  return r
}
const parseLines = (txt: string) => txt.split('\n').filter((l) => /^\d+\|\d+\|/.test(l)).map((l) => l.slice(l.indexOf('|', l.indexOf('|') + 1) + 1))

export async function initQuran() {
  const [meta, txt] = await Promise.all([get('quran/meta.json').then((r) => r.json()), get('quran/uthmani.txt').then((r) => r.text())])
  const list = parseLines(txt)
  if (list.length !== TOTAL || meta.surahs.length !== 114) throw new Error('Quran text is incomplete')
  ayahText = list
  tanzilNotice = txt.split('\n').filter((l) => l.startsWith('#')).map((l) => l.replace(/^#\s?/, '')).join('\n')
  surahs.splice(0, surahs.length, ...meta.surahs)
  const idx = ([s, a]: [number, number]) => index(s, a)
  juzStarts = meta.juz.map(idx)
  pageStarts = meta.pages.map(idx)
}

export const surah = (s: number) => surahs[s - 1]
export const index = (s: number, a: number) => surahs[s - 1].start + a - 1
export const valid = (s: number, a: number) => Number.isInteger(s) && Number.isInteger(a) && s >= 1 && s <= 114 && a >= 1 && a <= surahs[s - 1].count
export function fromIndex(i: number) {
  let lo = 0, hi = 113
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (surahs[m].start <= i) lo = m; else hi = m - 1 }
  return { s: lo + 1, a: i - surahs[lo].start + 1 }
}
const lastAtMost = (arr: number[], i: number) => { let n = 0; while (n < arr.length && arr[n] <= i) n++; return n }
export const juzOf = (s: number, a: number) => lastAtMost(juzStarts, index(s, a))
export const pageOf = (s: number, a: number) => lastAtMost(pageStarts, index(s, a))
export const juzStart = (j: number) => fromIndex(juzStarts[j - 1])
export const juzCount = (j: number) => (juzStarts[j] ?? TOTAL) - juzStarts[j - 1]
export const juzOffset = (j: number) => juzStarts[j - 1]

const hasBasmala = (s: number, a: number) => a === 1 && s !== 1 && s !== 9
/** The basmala as Tanzil writes it before this surah's first ayah, shown as a header. */
export const basmala = (s: number) => (hasBasmala(s, 1) ? ayahText[index(s, 1)].split(' ').slice(0, 4).join(' ') : '')
export const arabic = (s: number, a: number) => { const t = ayahText[index(s, a)]; return hasBasmala(s, a) ? t.split(' ').slice(4).join(' ') : t }
export const isWordToken = (tok: string) => /[\u0621-\u063f\u0641-\u064a\u0671]/.test(tok)
export const ayahEnd = (a: number) => '\u06dd' + String(a).replace(/\d/g, (d) => String.fromCharCode(0x660 + +d))
export const ref = (s: number, a: number) => `${surah(s).name} ${s}:${a}`

/* ---------- translations ---------- */
export const TRANSLATIONS: Record<TransId, { file: string; name: string; short: string }> = {
  ms: { file: 'translations/ms.basmeih.txt', name: 'Tafsir Pimpinan Ar-Rahman, Abdullah Muhammad Basmeih', short: 'Basmeih' },
  en: { file: 'translations/en.sahih.txt', name: 'Saheeh International', short: 'Saheeh International' },
}
const trans: Partial<Record<TransId, string[]>> = {}
const transLoading: Partial<Record<TransId, Promise<string[]>>> = {}
export const translationSync = (id: TransId, s: number, a: number) => trans[id]?.[index(s, a)]
export const translationReady = (id: TransId) => !!trans[id]
export function loadTranslation(id: TransId) {
  return (transLoading[id] ??= get(TRANSLATIONS[id].file).then((r) => r.text()).then((x) => {
    const l = parseLines(x)
    if (l.length !== TOTAL) throw new Error('Translation is incomplete')
    return (trans[id] = l)
  }).catch((e) => { delete transLoading[id]; throw e }))
}

/* ---------- word by word ---------- */
const words = new Map<number, Promise<Word[][]>>()
export function loadWords(s: number): Promise<Word[][]> {
  if (!words.has(s)) {
    const p = get(`words/${s}.json`).then((r) => r.json() as Promise<Word[][]>)
    p.catch(() => words.delete(s))
    words.set(s, p)
  }
  return words.get(s)!
}
/** Written word groups of an ayah, one per dataset entry. */
export function wordForms(s: number, a: number, list: Word[]) {
  const toks = arabic(s, a).split(' ').filter(isWordToken)
  let i = 0
  return list.map((w) => { const f = toks.slice(i, i + w[0]).join(' '); i += w[0]; return f })
}
export function entryAt(list: Word[], token: number) {
  let i = 0
  for (let k = 0; k < list.length; k++) { i += list[k][0]; if (token < i) return k }
  return 0
}

let imlai: Promise<string[]> | null = null
/** The King Fahd Complex's own modern-spelling text, used only to match search queries. */
export const loadImlai = () => (imlai ??= get('search/imlai.txt').then((r) => r.text()).then((x) => x.split('\n').slice(0, TOTAL)).catch((e) => { imlai = null; throw e }))
export const allArabic = () => ayahText
export const allTranslation = (id: TransId) => trans[id] ?? []
