/** Checks on the files the app actually ships (../data), independent of the build script. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { MS_ISSUES } from '../src/lib/knownIssues.ts'
import { parseSegment } from '../src/lib/grammar.ts'
import { foldArabic, nameKey } from '../src/lib/arabic.ts'

const D = new URL('../../data/', import.meta.url)
const read = (p) => readFileSync(new URL(p, D))
const man = JSON.parse(read('manifest.json')), meta = JSON.parse(read('quran/meta.json'))
const lines = (p) => read(p).toString('utf8').split('\n').filter((l) => /^\d+\|/.test(l)).map((l) => l.split('|'))
const ar = lines('quran/uthmani.txt'), ms = lines('translations/ms.basmeih.txt'), en = lines('translations/en.sahih.txt')

test('every shipped file matches its recorded SHA-256', () => {
  for (const [f, m] of Object.entries(man.files)) assert.equal(createHash('sha256').update(read(f)).digest('hex'), m.sha256, f)
})
test('the Arabic file is the published Tanzil file, byte for byte', () => {
  // Checksum published beside the file by its distributor (rzrizaldy/quran-turn, data/SHA256SUMS).
  assert.equal(man.files['quran/uthmani.txt'].sha256, '6933e133dd56db778c801bf738848454e43648105a151e8d84d86a7cae39ec5f')
})
test('114 surahs, 6,236 ayahs, same references in all three texts', () => {
  assert.equal(ar.length, 6236)
  let i = 0
  for (const s of meta.surahs) for (let a = 1; a <= s.count; a++, i++) for (const T of [ar, ms, en]) assert.equal(`${T[i][0]}:${T[i][1]}`, `${s.n}:${a}`)
  assert.equal(i, 6236)
  for (const T of [ar, ms, en]) assert.ok(T.every((x) => x.length === 3 && x[2].trim()))
})
test('word data covers exactly the written words of every ayah', () => {
  const isWord = (t) => /[\u0621-\u063f\u0641-\u064a\u0671]/.test(t)
  let i = 0
  for (const s of meta.surahs) for (const w of JSON.parse(read(`words/${s.n}.json`))) {
    let toks = ar[i][2].split(' ')
    if (ar[i][1] === '1' && s.n !== 1 && s.n !== 9) toks = toks.slice(4)
    assert.equal(w.reduce((n, x) => n + x[0], 0), toks.filter(isWord).length, `${s.n}:${ar[i][1]}`)
    i++
  }
  assert.equal(i, 6236)
})
test('every grammar tag in the dataset has a name; none is shown raw', () => {
  const raw = new Set()
  for (const s of meta.surahs) for (const a of JSON.parse(read(`words/${s.n}.json`))) for (const w of a) for (const g of w[3]) {
    const p = parseSegment(g)
    for (const [m] of [p.kind, ...p.features]) if (/^[A-Z_:]+$/.test(m)) raw.add(m)
  }
  assert.deepEqual([...raw], [])
})
test('each remark about the Basmeih copy points at text that is really there', () => {
  for (const [k, v] of Object.entries(MS_ISSUES)) assert.ok(ms.find((x) => `${x[0]}:${x[1]}` === k)[2].includes(v.has), k)
})
test('search folding', () => {
  assert.equal(foldArabic('ٱلْحَمْدُ لِلَّهِ'), foldArabic('الحمد لله'))
  for (const [a, b] of [['Al-Faatiha', 'al fatihah'], ['Al-Baqarah', 'baqara'], ['Ya-Sin', 'yasin'], ['Yaseen', 'yaseen']]) assert.equal(nameKey(a), nameKey(b))
})
