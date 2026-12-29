/**
 * Rebuilds ../data from the upstream datasets. Nothing is written if any check fails.
 *
 *   npm run data
 *
 * - No Quranic content is typed, generated or corrected here: files are copied verbatim or
 *   re-arranged into per-surah files.
 * - Downloads are treated as data only; none of them is executed.
 * - Where a publisher gives a checksum, the download is checked against it. For the other inputs
 *   there is no published checksum: their hash is only RECORDED in tests/data-report.json, and
 *   their content is cross-checked against an independent copy instead.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const OUT = join(here, '..', '..', 'data')
const CACHE = join(here, '..', '.data-cache')

const GH = 'https://raw.githubusercontent.com'
const NPM = 'https://registry.npmjs.org'
const DAMAR = `${GH}/Damarcreative/QuranAPI/main/surah`
const INPUTS = {
  'tanzil-uthmani.txt': `${GH}/rzrizaldy/quran-turn/main/data/quran-uthmani.txt`,
  'tanzil-uthmani.sums': `${GH}/rzrizaldy/quran-turn/main/data/SHA256SUMS`,
  'quran-data.js': `${GH}/rzrizaldy/quran-turn/main/data/quran-data.js`,
  'tanzil-plain.txt': `${GH}/iptvchecker/content-tanzil/main/tanzil-uthmani-1.1.txt`,
  'tanzil-plain.sums': `${GH}/iptvchecker/content-tanzil/main/CHECKSUMS.sha256`,
  'morphology.txt': `${GH}/mustafa0x/quran-morphology/master/quran-morphology.txt`,
  'basmeih-check.json': `${GH}/fawazahmed0/quran-api/1/editions/msa-abdullahmuhamma.json`,
  'sahih-check.json': `${GH}/fawazahmed0/quran-api/1/editions/eng-ummmuhammad.json`,
  'wbw.tgz': `${NPM}/@kmaslesa/holy-quran-word-by-word-full-data/-/holy-quran-word-by-word-full-data-1.0.6.tgz`,
  'wbw.registry.json': `${NPM}/@kmaslesa/holy-quran-word-by-word-full-data/1.0.6`,
  'kfgqpc.tgz': `${NPM}/@quran.ws/text/-/text-0.1.1.tgz`,
  'kfgqpc.registry.json': `${NPM}/@quran.ws/text/0.1.1`,
}
for (let s = 1; s <= 114; s++) {
  INPUTS[`ms-${s}.json`] = `${DAMAR}/${s}/ms-basmeih.json`
  INPUTS[`en-${s}.json`] = `${DAMAR}/${s}/en-sahih.json`
}

const sha = (b) => createHash('sha256').update(b).digest('hex')
const checks = []
const check = (name, ok, detail = '') => {
  checks.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`)
}

/* ---------- fetch ---------- */
await mkdir(CACHE, { recursive: true })
const raw = {}
const names = Object.keys(INPUTS)
async function load(name) {
  const file = join(CACHE, name)
  let buf = await readFile(file).catch(() => null)
  for (let i = 0; !buf; i++) {
    try {
      const r = await fetch(INPUTS[name])
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      buf = Buffer.from(await r.arrayBuffer())
      await writeFile(file, buf)
    } catch (e) {
      if (i === 3) throw new Error(`${name}: ${e.message}`)
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i))
    }
  }
  raw[name] = buf
}
const queue = [...names]
await Promise.all(Array.from({ length: 10 }, async () => { while (queue.length) await load(queue.shift()) }))

/* ---------- checksums published upstream ---------- */
const listed = (sums, buf) => raw[sums].toString('utf8').includes(sha(buf))
check('Tanzil text (with pause signs) matches its published SHA-256', listed('tanzil-uthmani.sums', raw['tanzil-uthmani.txt']))
check('Tanzil metadata matches its published SHA-256', listed('tanzil-uthmani.sums', raw['quran-data.js']))
check('Second Tanzil copy matches its published SHA-256', listed('tanzil-plain.sums', raw['tanzil-plain.txt']))
for (const n of ['wbw', 'kfgqpc']) {
  const want = JSON.parse(raw[`${n}.registry.json`]).dist.integrity
  check(`${n}.tgz matches the npm registry integrity hash`, want === 'sha512-' + createHash('sha512').update(raw[`${n}.tgz`]).digest('base64'))
}

/** Read one member of a .tgz in memory. */
function fromTgz(buf, member) {
  const t = gunzipSync(buf)
  for (let o = 0; o + 512 <= t.length; ) {
    const name = t.toString('utf8', o, o + 100).replace(/\0.*$/s, '')
    const size = parseInt(t.toString('ascii', o + 124, o + 136).replace(/\0.*$/s, '').trim(), 8) || 0
    if (name === member) return t.subarray(o + 512, o + 512 + size)
    o += 512 + Math.ceil(size / 512) * 512
  }
  throw new Error(`${member} not in archive`)
}

/* ---------- Tanzil metadata, parsed as text ---------- */
const metaSrc = raw['quran-data.js'].toString('utf8')
const section = (name) => {
  const from = metaSrc.indexOf(`QuranData.${name} = [`)
  return metaSrc.slice(from, metaSrc.indexOf('];', from))
}
const suras = [...section('Sura').matchAll(/\[(\d+), (\d+), (\d+), (\d+), '([^']+)', ["']([^\]]+?)["'], '([^']+)', '(Meccan|Medinan)'\]/g)]
  .map((m) => ({ start: +m[1], count: +m[2], ar: m[5], tname: m[6], en: m[7], type: m[8] }))
const pairs = (name) => [...section(name).matchAll(/\[(\d+),\s*(\d+)\]/g)].map((m) => [+m[1], +m[2]])
const juz = pairs('Juz').slice(0, 30), pages = pairs('Page').slice(0, 604)
check('Metadata: 114 surahs, 30 juz, 604 pages', suras.length === 114 && juz.length === 30 && pages.length === 604, `${suras.length}/${juz.length}/${pages.length}`)

/* ---------- Arabic text ---------- */
const arabic = raw['tanzil-uthmani.txt'].toString('utf8')
const ayahs = arabic.split('\n').filter((l) => /^\d+\|\d+\|/.test(l)).map((l) => {
  const [s, a, t] = l.split('|')
  return { s: +s, a: +a, t }
})
const key = (s, a) => `${s}:${a}`

check('Arabic text has 114 surahs and 6,236 ayahs', ayahs.length === 6236 && new Set(ayahs.map((x) => x.s)).size === 114)
{
  let i = 0, ok = true
  suras.forEach(({ start, count }, si) => {
    if (start !== i) ok = false
    for (let a = 1; a <= count; a++, i++) if (ayahs[i]?.s !== si + 1 || ayahs[i]?.a !== a) ok = false
  })
  check('Every ayah is present, in order, with the counts in Tanzil metadata', ok && i === 6236)
}
check('Tanzil copyright notice is intact', /PLEASE DO NOT REMOVE OR CHANGE THIS COPYRIGHT BLOCK/.test(arabic) && /Creative Commons Attribution 3\.0/.test(arabic))

const SIGNS = /[\u06d6-\u06dc\u06de\u06e9\u0640]/g // pause marks, sajdah, rub-el-hizb, tatweel
const bare = (t) => t.replace(SIGNS, '').split(/\s+/).filter(Boolean).join(' ')
{
  const plain = raw['tanzil-plain.txt'].toString('utf8').split('\n').slice(0, 6236)
  const d = ayahs.filter((x, i) => bare(x.t) !== bare(plain[i]))
  check('Identical to the second Tanzil 1.1 copy (ignoring pause signs)', d.length === 0, `${d.length} differences`)
}

const isWord = (tok) => /[\u0621-\u063f\u0641-\u064a\u0671]/.test(tok)
/** Tanzil prepends the 4-word basmala to ayah 1 of every surah but 1 and 9. */
const body = (x) => (x.a === 1 && x.s !== 1 && x.s !== 9 ? x.t.split(' ').slice(4).join(' ') : x.t)
{
  const first = bare(ayahs[0].t).replace(/\u0651/g, '')
  const bad = ayahs.filter((x) => x.a === 1 && x.s !== 1 && x.s !== 9 && bare(x.t.split(' ').slice(0, 4).join(' ')).replace(/\u0651/g, '') !== first)
  check('The 4 words shown as the basmala header really are the basmala (112 surahs)', bad.length === 0)
}
const tokens = ayahs.map((x) => body(x).split(' ').filter(isWord))

/* ---------- independent check against the King Fahd Complex text ---------- */
const kf = JSON.parse(fromTgz(raw['kfgqpc.tgz'], 'package/data/hafs.json'))
const letters = (t) => t.replace(/[ٱأإآ]/g, 'ا').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/[^\u0627-\u063f\u0641-\u064a]/g, '')
const kfRange = (i) => [kf.ayah_starts[i], kf.ayah_starts[i + 1] ?? kf.words.length]
{
  const d = ayahs.filter((_, i) => letters(kf.words.slice(...kfRange(i)).join('')) !== letters(tokens[i].join('')))
  check('Letters agree with the King Fahd Complex (KFGQPC) Hafs text in every ayah', d.length === 0, `${d.length} differences`)
}

/* ---------- translations ---------- */
const loose = (t) => t.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase()
function translation(prefix, checkFile, label) {
  const m = new Map()
  for (let s = 1; s <= 114; s++)
    for (const y of JSON.parse(raw[`${prefix}-${s}.json`]).ayahs)
      if (y.number >= 1 && y.number <= suras[s - 1].count) m.set(key(s, y.number), y.text.replace(/\s*\n\s*/g, ' ').trim())
  check(`${label}: all 6,236 ayahs present and non-empty`, ayahs.every((x) => m.get(key(x.s, x.a))))
  const other = new Map(JSON.parse(raw[checkFile]).quran.map((v) => [key(v.chapter, v.verse), v.text]))
  const d = ayahs.filter((x) => loose(m.get(key(x.s, x.a)) ?? '') !== loose(other.get(key(x.s, x.a)) ?? ''))
  check(`${label}: same words as a second copy`, d.length === 0, d.length ? `${d.length}: ${d.slice(0, 8).map((x) => key(x.s, x.a)).join(', ')}` : '0 differences')
  return m
}
const ms = translation('ms', 'basmeih-check.json', 'Basmeih (Malay)')
const en = translation('en', 'sahih-check.json', 'Saheeh International (English)')

/* ---------- words ---------- */
const group = (map, k) => map.get(k) ?? map.set(k, []).get(k)
const wbw = new Map(), roman = []
for (const page of JSON.parse(fromTgz(raw['wbw.tgz'], 'package/data.json')))
  for (const l of page.ayahs) {
    if (l.metaData?.suraName) roman.push(l.metaData.suraName.split(' - ').map((x) => x.trim()))
    for (const w of l.words) if (w.char_type_name === 'word') group(wbw, w.parentAyahVerseKey)[w.position - 1] = [w.translation.text, w.transliteration.text]
  }
check('114 romanised surah names', roman.length === 114 && roman.every((n) => n.length === 2 && n[1]))

const morph = new Map()
for (const l of raw['morphology.txt'].toString('utf8').split('\n')) {
  const [loc, form, pos, feat] = l.split('\t')
  if (!feat) continue
  const [s, a, w, g] = loc.split(':').map(Number)
  ;(group(morph, key(s, a))[w - 1] ??= [])[g - 1] = [form, pos, feat.trim()]
}
// Two words in the mushaf text that both linguistic datasets analyse as one.
const JOIN = { '2:181': 'بَعْدَ', '8:6': 'بَعْدَ', '13:37': 'بَعْدَ', '37:130': 'إِلْ' }
const spell = (t) => t.replace(SIGNS, '').replace(/[ٱأإآءؤئ\u0654\u0655]/g, 'ا').replace(/[\u06e6\u06e7\u06e8ى]/g, 'ي')
  .replace(/[^\u0627-\u063f\u0641-\u064a]/g, '').replace(/ا+/g, 'ا')
// The grammar file writes this one word (12:39, 12:41) with an extra seat letter. Reviewed by hand:
// same word, and only the grammar panel's segment spelling is affected, never the Quran text.
const REVIEWED = new Set(['12:39:1', '12:41:1'])
let total = 0
const wordMismatch = [], countMismatch = new Set()
const words = ayahs.map((x, i) => {
  const k = key(x.s, x.a), W = wbw.get(k) ?? [], M = morph.get(k) ?? [], T = tokens[i], out = []
  for (let t = 0, w = 0; t < T.length; w++) {
    const span = JOIN[k] === T[t] ? 2 : 1
    const form = T.slice(t, t + span).join('')
    if (!W[w]?.[0] || !M[w]) { countMismatch.add(k); break }
    const grammar = M[w].map((g) => g[0]).join('')
    if (spell(form) !== spell(grammar) && !REVIEWED.has(`${k}:${w + 1}`)) wordMismatch.push(`${k}:${w + 1} ${form} / ${grammar}`)
    out.push([span, W[w][0], W[w][1] ?? '', M[w]])
    t += span
  }
  if (out.length !== W.length || out.length !== M.length) countMismatch.add(k)
  total += out.length
  return out
})
check('Word meanings and grammar line up with the Arabic words in every ayah', countMismatch.size === 0, `${total.toLocaleString('en')} words ${[...countMismatch].join(' ')}`)
check('Each grammar entry spells the same word as the Quran text at that position', wordMismatch.length === 0, `${wordMismatch.length} mismatches, 2 reviewed spelling variants ${wordMismatch.slice(0, 6).join(' ; ')}`)

if (checks.some((c) => !c.ok)) { console.error('\nNothing written: a check failed.'); process.exit(1) }

/* ---------- write ---------- */
await rm(OUT, { recursive: true, force: true })
for (const d of ['quran', 'translations', 'words', 'search']) await mkdir(join(OUT, d), { recursive: true })
const files = {}
const put = async (p, c) => { const b = Buffer.from(c); files[p] = { bytes: b.length, sha256: sha(b) }; await writeFile(join(OUT, p), b) }

await put('quran/uthmani.txt', raw['tanzil-uthmani.txt']) // byte for byte
await put('quran/meta.json', JSON.stringify({
  notice: 'Derived from Quran Metadata (ver 1.0), Copyright (C) 2008-2009 Tanzil.info, CC BY 3.0. Romanised names from Quran.com.',
  surahs: suras.map((s, i) => ({ n: i + 1, start: s.start, count: s.count, ar: s.ar, name: roman[i][1], tname: s.tname, en: s.en, type: s.type })),
  juz, pages,
}))
const lines = (m, head) => head.map((h) => `# ${h}`).join('\n') + '\n' + ayahs.map((x) => `${x.s}|${x.a}|${m.get(key(x.s, x.a))}`).join('\n') + '\n'
await put('translations/ms.basmeih.txt', lines(ms, ['Tafsir Pimpinan Ar-Rahman, Abdullah Muhammad Basmeih. Distributed by Tanzil.net as ms.basmeih.', 'Non-commercial use only. Text reproduced as distributed.']))
await put('translations/en.sahih.txt', lines(en, ['Saheeh International. Distributed by Tanzil.net as en.sahih.', 'Non-commercial use only. Text reproduced as distributed.']))
await put('search/imlai.txt', ayahs.map((_, i) => kf.rasm_imlai.slice(...kfRange(i)).filter(Boolean).join(' ')).join('\n') + '\n')
const bySurah = Array.from({ length: 114 }, () => [])
ayahs.forEach((x, i) => bySurah[x.s - 1].push(words[i]))
for (let s = 1; s <= 114; s++) await put(`words/${s}.json`, JSON.stringify(bySurah[s - 1]))
await writeFile(join(OUT, 'manifest.json'), JSON.stringify({ version: sha(JSON.stringify(files)).slice(0, 12), files }, null, 1))
await writeFile(join(here, '..', 'tests', 'data-report.json'), JSON.stringify({
  checks,
  inputsRecorded: Object.fromEntries(names.filter((n) => !/^(ms|en)-/.test(n)).map((n) => [n, { url: INPUTS[n], sha256: sha(raw[n]) }])),
}, null, 1) + '\n')
console.log('\nWritten', Object.keys(files).length, 'files,', (Object.values(files).reduce((a, f) => a + f.bytes, 0) / 1e6).toFixed(1), 'MB')
