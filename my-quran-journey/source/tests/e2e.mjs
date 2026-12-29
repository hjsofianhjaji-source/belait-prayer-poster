/** Acceptance test in a real browser against the built site. Writes tests/RESULTS.md. */
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { serve } from '../scripts/serve.mjs'
const require = createRequire(import.meta.url)
const { chromium, devices } = require('playwright')

const PORT = 4311, URL_ = `http://localhost:${PORT}/`
const shots = new URL('./shots/', import.meta.url).pathname
mkdirSync(shots, { recursive: true })
let server = await serve(PORT)
const browser = await chromium.launch()
const results = []
const errors = []
async function step(area, name, fn) {
  try { await fn(); results.push({ area, name, ok: true }); console.log('PASS', area, '-', name) }
  catch (e) { results.push({ area, name, ok: false, err: e.message.split('\n')[0] }); console.log('FAIL', area, '-', name, '\n    ', e.message.split('\n').slice(0, 4).join('\n     ')) }
}
const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())) }
const ctx = await browser.newContext({ ...devices['iPhone 14'], acceptDownloads: true, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] })
let page = await ctx.newPage(); watch(page); page.setDefaultTimeout(8000)
const open = async (h = '') => { await page.goto(URL_ + (h && '#' + h)); await page.waitForSelector('main .page, main .reader') }
/** A cold start: a new tab, as after closing the app. */
const restart = async (h = '') => { await page.waitForTimeout(400); await page.close(); page = await ctx.newPage(); watch(page); page.setDefaultTimeout(8000); await open(h) }
const tap = (n, act) => page.locator(`[data-a="${n}"] .tools > [data-act=${act}]`).click()
const type = async (x) => { await page.waitForSelector('.sheet textarea:focus'); await page.keyboard.type(x) }
const act = (name) => page.locator('.acts button', { hasText: name }).click()
const close = async () => { await page.locator('.sheet header .icon').last().click(); await page.waitForSelector('.sheet', { state: 'detached' }) }
const shot = (n) => page.screenshot({ path: shots + n + '.png' })
const topAyah = () => page.evaluate(() => { for (const e of document.querySelectorAll('[data-a]')) if (e.getBoundingClientRect().bottom > 88) return +e.dataset.a })
const src = readFileSync(new URL('../../data/quran/uthmani.txt', import.meta.url), 'utf8').split('\n').filter((l) => /^\d+\|/.test(l)).map((l) => l.split('|'))

/* ---------- reader ---------- */
const sweep = step('Reader', 'All 114 surahs open and show every ayah exactly as in the Tanzil file', async () => {
  const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1000, height: 800 } }), page = await c.newPage(); watch(page)
  await page.goto(URL_); await page.waitForSelector('.home')
  const want = {}
  for (const [s, a, t] of src) (want[s] ??= []).push(a === '1' && s !== '1' && s !== '9' ? t.split(' ').slice(4).join(' ') : t)
  for (let s = 1; s <= 114; s++) {
    await page.evaluate((h) => { location.hash = h }, `quran-${s}-1`)
    await page.waitForFunction((s) => document.querySelector('.surah-head p')?.textContent.startsWith(s + '. '), s)
    const got = await page.$$eval('.ayah > .ar', (e) => e.map((x) => x.textContent))
    assert.deepEqual(got, want[s], `surah ${s}`)
  }
  await c.close()
})
await step('Reader', 'Malay (Basmeih) shown by default, English switched on and off', async () => {
  await open('quran-112-1')
  assert.match(await page.locator('[data-a="1"] .tr').first().textContent(), /Katakanlah \(wahai Muhammad\)/)
  await page.getByLabel('Paparan bacaan').click()
  await page.getByLabel(/Terjemahan Inggeris/).check()
  await page.waitForFunction(() => /He is Allah/.test(document.querySelector('[data-a="1"] .tr.en')?.textContent ?? ''))
  await page.getByLabel(/Terjemahan Melayu/).uncheck()
  assert.equal(await page.locator('[data-a="1"] .tr[lang=ms]').count(), 0)
  await page.getByLabel(/Terjemahan Melayu/).check(); await page.getByLabel(/Terjemahan Inggeris/).uncheck(); await close()
})
await step('Reader', 'Arabic and translation sizes change separately', async () => {
  await page.getByLabel('Paparan bacaan').click()
  await page.getByLabel(/Saiz teks Arab/).fill('48'); await page.getByLabel(/Saiz terjemahan/).fill('22')
  const px = (s) => page.locator(s).first().evaluate((e) => getComputedStyle(e).fontSize)
  assert.equal(await px('.ayah > .ar'), '48px'); assert.equal(await px('.ayah > .tr'), '22px')
  await page.getByLabel(/Saiz teks Arab/).fill('32'); await page.getByLabel(/Saiz terjemahan/).fill('17'); await close()
})
await step('Reader', 'Continuous reading mode keeps the text identical and words tappable', async () => {
  await page.getByLabel('Paparan bacaan').click(); await page.getByRole('button', { name: 'Bacaan berterusan' }).click(); await close()
  const got = await page.$$eval('.mushaf > [data-a]', (e) => e.map((x) => [...x.childNodes].filter((n) => n.nodeName !== 'BUTTON').map((n) => n.textContent).join('').trim()))
  assert.deepEqual(got, src.filter((x) => x[0] === '112').map((x, i) => (i ? x[2] : x[2].split(' ').slice(4).join(' '))))
  await open('quran-36-1'); await shot('mushaf')
  await page.locator('.mushaf [data-a="2"] .w').first().click(); await page.waitForSelector('.word'); await close()
  await page.getByLabel('Paparan bacaan').click(); await page.getByRole('button', { name: 'Ayat demi ayat' }).click(); await close()
})
await step('Reader', 'Go straight to any ayah: 2:255 from the picker, juz 30 from the list', async () => {
  await page.locator('.where').click()
  await page.locator('#ref-s').selectOption('2'); await page.locator('#ref-a').selectOption('255'); await page.getByRole('button', { name: 'Pergi', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.where')?.textContent.includes('Ayat 255'))
  assert.equal(await topAyah(), 255); await shot('reader')
  await open('quran'); await page.getByRole('button', { name: 'Juz', exact: true }).click(); await page.locator('.index a', { hasText: 'Juz 30' }).click()
  await page.waitForFunction(() => document.querySelector('.surah-head p')?.textContent.startsWith('78. '))
})
await step('Reader', 'Defects in the Basmeih source copy are flagged beneath the ayah', async () => {
  await open('quran-53-23'); assert.match(await page.locator('[data-a="23"] .issue').textContent(), /tidak/)
})

/* ---------- words ---------- */
await step('Word by word', 'Tapping a word shows its meaning, transliteration, root and grammar', async () => {
  await open('quran-1-1'); await page.locator('[data-a="2"] .w').first().click()
  const x = await page.locator('.word').textContent()
  for (const w of ['All praises and thanks', 'al-ḥamdu', 'ح م د', 'Kata nama (isim)', 'bahasa Inggeris', 'Quranic Arabic Corpus']) assert.ok(x.includes(w), w)
  await shot('word'); await page.getByLabel('Perkataan seterusnya').click()
  assert.match(await page.locator('.meaning').textContent(), /to Allah/); await close()
})
await step('Word by word', 'The four ayahs where two written words share one entry stay aligned', async () => {
  for (const [s, a, w, mean, after] of [[2, 181, 3, 'after what', 'he (has) heard [it]'], [8, 6, 4, 'after what', 'was made clear'], [13, 37, 8, 'after what', 'came to you'], [37, 130, 3, 'Elijah', null]]) {
    await open(`quran-${s}-${a}`); await page.locator(`[data-a="${a}"] .w`).nth(w).click()
    assert.equal(await page.locator('.meaning').textContent(), mean)
    if (after) { await page.getByLabel('Perkataan seterusnya').click(); assert.equal(await page.locator('.meaning').textContent(), after) }
    await close()
  }
})

/* ---------- diary ---------- */
await step('Diary', 'Write a full entry with title, insight, action, labels, favourite', async () => {
  await open('quran-94-5'); await tap(5, 'write')
  await type('Setiap kesukaran datang bersama kemudahan.')
  await page.locator('#entry-title').fill('Bersama, bukan selepas')
  await page.getByRole('button', { name: 'Inti pati' }).click(); await page.locator('#entry-insight').fill('Kemudahan sudah ada di dalam ujian.')
  await page.getByRole('button', { name: 'Amalan' }).click(); await page.locator('#entry-action').fill('Sebut alhamdulillah sebelum mengadu.')
  await page.getByRole('button', { name: 'Label' }).click(); await page.locator('.labelpick .chip', { hasText: 'Sabar' }).click(); await page.locator('.labelpick .chip', { hasText: 'Syukur' }).click()
  await page.getByLabel('Kegemaran').click()
  await page.waitForFunction(() => document.querySelector('.status')?.textContent === 'Disimpan')
  await shot('entry'); await page.getByRole('button', { name: 'Selesai' }).click()
})
await step('Diary', 'A second entry on the same ayah, with another date, stays separate', async () => {
  await tap(5, 'write'); await type('Dibaca semula hari ini.'); await page.locator('#entry-when').fill('2026-03-01T08:15'); await page.getByRole('button', { name: 'Selesai' }).click()
  await restart('diari'); assert.equal(await page.locator('.entry').count(), 2)
  const x = await page.locator('main').textContent(); assert.ok(x.includes('Mac 2026') && x.includes('Bersama, bukan selepas')); await shot('diary')
})
await step('Diary', 'Edit, then delete with confirmation (Cancel keeps it)', async () => {
  await page.locator('.entry', { hasText: 'Dibaca semula' }).locator('.cover').click(); await page.locator('#entry-text').fill('Ayat ini menenangkan.')
  await page.getByLabel('Padam catatan').click(); await page.locator('dialog').getByRole('button', { name: 'Batal' }).click(); await close()
  assert.equal(await page.locator('.entry', { hasText: 'Ayat ini menenangkan.' }).count(), 1)
  await page.locator('.entry', { hasText: 'Ayat ini menenangkan.' }).locator('.cover').click(); await page.getByLabel('Padam catatan').click(); await page.locator('dialog').getByRole('button', { name: 'Padam' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.entry').length === 1); await restart('diari'); assert.equal(await page.locator('.entry').count(), 1)
})
await step('Diary', 'Text typed a moment before the app is closed is kept', async () => {
  await open('quran-103-2'); await tap(2, 'write'); await type('Masa itu amanah'); await page.close()
  page = await ctx.newPage(); watch(page); page.setDefaultTimeout(8000); await open('diari')
  assert.equal(await page.locator('.entry', { hasText: 'Masa itu amanah' }).count(), 1)
})
await step('Diary', 'Opening the editor and writing nothing leaves no empty entry', async () => {
  await open('quran-103-3'); await tap(3, 'write'); await close(); await open('diari'); assert.equal(await page.locator('.entry').count(), 2)
})
await step('Diary', 'Phone Back closes the editor first, then leaves the page', async () => {
  await open('quran'); await page.locator('.index a').nth(1).click(); await page.waitForSelector('.reader'); await tap(2, 'more'); await page.waitForSelector('.sheet')
  await page.goBack(); await page.waitForSelector('.sheet', { state: 'detached' }); assert.equal(await page.locator('.reader').count(), 1)
  await page.goBack(); await page.waitForSelector('.index')
})
await step('Diary', 'Timeline lists entries, notes and reading by day', async () => {
  await open('diari-masa'); assert.ok(await page.locator('.timeline .entry').count() >= 2); assert.ok(await page.locator('.timeline .session').count() >= 1)
})

/* ---------- sticky notes ---------- */
await step('Sticky notes', 'Create, colour, pin; shown beneath the ayah with an indicator', async () => {
  await open('quran-94-6'); await tap(6, 'more'); await act('Nota lekat'); await type('Ulang dua kali: bersama kesukaran ada kemudahan.')
  await page.getByLabel('Hijau lembut').click(); await page.getByLabel('Semat nota').click(); await page.getByRole('button', { name: 'Selesai' }).click(); await page.waitForSelector('.sheet', { state: 'detached' })
  const n = page.locator('[data-a="6"] .sticky'); assert.match(await n.textContent(), /Ulang dua kali/); assert.equal(await n.getAttribute('data-c'), 'sage')
  assert.equal(await page.locator('[data-a="6"] .flags [aria-label*="nota lekat"]').count(), 1); await shot('note')
})
await step('Sticky notes', 'Edit and delete; all notes on one screen; pinned note on Home', async () => {
  await open('quran-94-7'); await tap(7, 'more'); await act('Nota lekat'); await type('Sementara'); await close()
  await open('home'); assert.equal(await page.locator('.home .sticky', { hasText: 'Ulang dua kali' }).count(), 1)
  await open('diari-nota'); assert.equal(await page.locator('.sticky').count(), 2)
  await page.locator('.sticky', { hasText: 'Sementara' }).locator('.cover').click(); await page.locator('#note-text').fill('Sementara, disunting'); await page.waitForFunction(() => document.querySelector('.status')?.textContent === 'Disimpan')
  await page.getByLabel('Padam nota').click(); await page.locator('dialog').getByRole('button', { name: 'Padam' }).click(); await page.waitForFunction(() => document.querySelectorAll('.sticky').length === 1)
})

/* ---------- labels ---------- */
await step('Labels', '12 starter labels; create, rename, recolour, delete', async () => {
  await open('diari-label'); assert.equal(await page.locator('.labels li').count(), 12)
  await page.getByRole('button', { name: 'Label baharu' }).click(); await page.locator('#label-name').fill('Keluarga'); await page.getByLabel('Warna 5').click(); await page.getByRole('button', { name: 'Simpan', exact: true }).click(); await page.waitForSelector('.sheet', { state: 'detached' })
  await page.getByLabel('Sunting Keluarga').click(); await page.locator('#label-name').fill('Rumah tangga'); await page.getByLabel('Warna 6').click(); await page.getByRole('button', { name: 'Simpan', exact: true }).click(); await page.waitForSelector('.sheet', { state: 'detached' })
  assert.equal(await page.locator('.labels li[data-c=rose]', { hasText: 'Rumah tangga' }).count(), 1)
  await page.getByLabel('Sunting Rumah tangga').click(); await page.getByRole('button', { name: 'Padam' }).click(); await page.locator('dialog').getByRole('button', { name: 'Padam' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.labels li').length === 12)
})
await step('Labels', 'Filter the diary by label; a label page lists its ayahs, entries and notes', async () => {
  await open('diari'); await page.locator('.chips.scroll .chip', { hasText: 'Sabar' }).click(); assert.equal(await page.locator('.entry').count(), 1)
  await open('diari-label'); await page.locator('.labels button', { hasText: 'Sabar' }).first().click(); await page.waitForSelector('.label-view .entry'); assert.match(await page.locator('.label-view').textContent(), /94:5/)
})

/* ---------- position ---------- */
await step('Continue reading', 'Automatic position returns to the same ayah and scroll offset after a restart', async () => {
  await open('quran-18-1'); await page.evaluate(() => { const e = document.querySelector('[data-a="28"]'); scrollTo(0, scrollY + e.getBoundingClientRect().top - 64 + e.offsetHeight * 0.4) }); await page.waitForTimeout(1300)
  const before = await page.evaluate(() => document.querySelector('[data-a="28"]').getBoundingClientRect().top)
  await restart(); assert.match(await page.locator('.hero').textContent(), /Al-Kahf.*Ayat 28/s)
  await page.getByRole('button', { name: 'Sambung Bacaan' }).click(); await page.waitForSelector('.reader'); await page.waitForTimeout(200)
  const after = await page.evaluate(() => document.querySelector('[data-a="28"]').getBoundingClientRect().top)
  assert.ok(Math.abs(after - before) < 4, `${before} vs ${after}`)
})
await step('Continue reading', '“Tandakan Tempat Berhenti” survives browsing elsewhere and a restart', async () => {
  await page.locator('.stop').click(); assert.equal(await page.locator('[data-a="28"].marked').count(), 1)
  await open('quran-67-1'); await page.mouse.wheel(0, 900); await page.waitForTimeout(1200); await restart()
  const x = await page.locator('.hero').textContent(); assert.match(x, /Tempat berhenti anda.*Al-Kahf/s); assert.match(x, /Terakhir dilihat: Al-Mulk/); await shot('home')
  await page.getByRole('button', { name: 'Sambung Bacaan' }).click(); await page.waitForSelector('.reader'); await page.waitForTimeout(200); assert.equal(await topAyah(), 28)
})
await step('Continue reading', 'Marking a new stopping point can be undone', async () => {
  await open('quran-114-1'); await page.locator('.stop').click(); await page.locator('.toast button').click(); await open('home'); assert.match(await page.locator('.hero').textContent(), /Al-Kahf/)
})
await step('Dashboard', 'Home shows progress, entries, pinned note, recent ayahs and history', async () => {
  const x = await page.locator('.home').textContent(); for (const w of ['Kedudukan dalam mushaf', '2,168 / 6,236', '2 catatan', 'Nota disemat', 'Baru dilihat', 'Sejarah bacaan']) assert.ok(x.includes(w), w)
})

await step('Reader', 'Shortened previews of long ayahs stop between whole words', async () => {
  await open('home'); const x = (await page.locator('.hero .ar').evaluate((e) => e.firstChild.textContent)).trim().split(' '), full = src.find((r) => r[0] === '18' && r[1] === '28')[2].split(' ')
  assert.equal(x.length, 12); assert.deepEqual(x, full.slice(0, 12))
  assert.ok(await page.locator('.hero .ar').evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && getComputedStyle(e).overflow === 'visible'))
})

/* ---------- saved ---------- */
await step('Saved', 'Bookmark, favourite and collection; return to the ayah; notes shown with it', async () => {
  await open('quran-94-6'); await tap(6, 'more'); await act('Tanda'); await act('Kegemaran'); await act('Koleksi'); await page.locator('#new-col').fill('Ayat ketenangan'); await page.getByRole('button', { name: 'Cipta' }).click(); await page.waitForTimeout(100)
  await page.getByRole('button', { name: 'Selesai' }).click(); await restart('simpanan'); assert.equal(await page.locator('.saved').count(), 1)
  await page.getByRole('button', { name: /Lihat catatan/ }).click(); assert.match(await page.locator('.attached').textContent(), /Ulang dua kali/); await shot('saved')
  await page.getByRole('button', { name: 'Kegemaran' }).click(); assert.equal(await page.locator('.saved').count(), 1)
  await page.getByRole('button', { name: 'Koleksi' }).click(); await page.locator('.labels button', { hasText: 'Ayat ketenangan' }).click(); assert.equal(await page.locator('.saved').count(), 1)
  await page.locator('.saved .reflink').first().click(); await page.waitForSelector('.reader'); assert.ok([5, 6].includes(await topAyah()))
})

/* ---------- search ---------- */
await step('Search', 'Surah names, references, Arabic, translations, diary, notes and labels', async () => {
  await open('cari'); const q = async (x) => { await page.locator('#q').fill(x); await page.waitForTimeout(700); return page.locator('main').textContent() }
  assert.match(await q('fatihah'), /1\. Al-Fatihah/); assert.match(await q('yasin'), /36\. Ya-Sin/)
  assert.match(await q('38:29'), /Pergi ke Sad 38:29/); assert.match(await q('1:5'), /Al-Fatihah 1:5/)
  assert.match(await q('إياك نعبد'), /Al-Fatihah 1:5/); assert.match(await q('الصلاة'), /Al-Baqarah 2:3/); assert.match(await q('إِيَّاكَ نَعْبُدُ'), /Al-Fatihah 1:5/); await shot('search')
  assert.match(await q('Pembalasan'), /Al-Fatihah 1:4/); assert.match(await q('steadfast'), /Terjemahan Inggeris/)
  assert.match(await q('mengadu'), /Bersama, bukan selepas/); assert.match(await q('ulang dua'), /Nota lekat/); assert.match(await q('sabar'), /Sabar/)
  assert.match(await q('zzzz'), /Tiada hasil/)
})

/* ---------- backup ---------- */
let backup
await step('Backup', 'Export JSON, delete everything, restore; all data returns', async () => {
  await open('tetapan'); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Eksport sandaran' }).click()]); backup = await d.path()
  const j = JSON.parse(readFileSync(backup, 'utf8')); assert.equal(j.data.entries.length, 2); assert.equal(j.data.notes.length, 1); assert.equal(j.kv.checkpoint.s, 18)
  await page.getByRole('button', { name: 'Padam semua data peribadi' }).click(); await page.locator('dialog').getByRole('button', { name: 'Padam semua' }).click(); await page.waitForTimeout(400)
  await restart('diari'); assert.equal(await page.locator('.entry').count(), 0)
  await open('tetapan'); await page.locator('#import-file').setInputFiles(backup); await page.getByRole('button', { name: 'Ganti semua' }).click(); await page.locator('dialog').getByRole('button', { name: 'Ganti' }).click(); await page.waitForTimeout(500)
  await restart('diari'); assert.equal(await page.locator('.entry').count(), 2); await open('home'); assert.match(await page.locator('.hero').textContent(), /Al-Kahf/)
})
await step('Backup', 'Merge keeps the newer version and adds what is missing', async () => {
  await open('diari'); await page.locator('.entry', { hasText: 'Masa itu amanah' }).locator('.cover').click(); await page.locator('#entry-text').fill('Masa itu amanah, versi baharu'); await page.waitForTimeout(200); await close()
  const j = JSON.parse(readFileSync(backup, 'utf8')); j.data.entries.push({ ...j.data.entries[0], id: 'other', text: 'Dari peranti lain' }); j.data.labels.push({ id: 'zz9', name: 'sabar', color: 'moss', createdAt: 1, updatedAt: 1 }); j.data.entries.at(-1).labels = ['zz9']
  await open('tetapan'); await page.locator('#import-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j)) }); await page.getByRole('button', { name: 'Gabungkan' }).click(); await page.waitForTimeout(500)
  await open('diari'); assert.equal(await page.locator('.entry').count(), 3); assert.equal(await page.locator('.entry', { hasText: 'versi baharu' }).count(), 1)
  await open('diari-label'); assert.equal(await page.locator('.labels li').count(), 12)
})
await step('Backup', 'Wrong or damaged files are refused; hostile text stays text', async () => {
  await open('tetapan'); const put = (x) => page.locator('#import-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(x) })
  await put('not json'); await page.waitForSelector('.toast'); await put('{"app":"x"}'); assert.equal(await page.locator('.card').count(), 0)
  await put(JSON.stringify({ app: 'my-quran-journey', schema: 1, data: { entries: [{ id: 'x1', s: 1, a: 1, text: '<img src=x onerror="window.pwned=1">', createdAt: 1, updatedAt: 1 }, { id: 'x2', s: 999, a: 1, text: 'bad' }, 7] } }))
  assert.match(await page.locator('.card').textContent(), /2 rekod rosak/); await page.getByRole('button', { name: 'Gabungkan' }).click(); await page.waitForTimeout(400)
  await open('diari'); await page.getByRole('button', { name: 'Pilih untuk cetak' }).click(); await page.getByRole('button', { name: 'Pilih semua' }).click(); await page.getByRole('button', { name: 'Sediakan dokumen' }).click(); await page.waitForSelector('.doc article')
  assert.equal(await page.evaluate(() => window.pwned), undefined); assert.equal(await page.locator('.doc img').count(), 0)
})
await step('Backup', 'Selected diary entries become a printable document and a file', async () => {
  await page.emulateMedia({ media: 'print' }); assert.equal(await page.locator('.nav').isVisible(), false); await page.screenshot({ path: shots + 'print.png', fullPage: true }); await page.emulateMedia({ media: null })
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Muat turun fail' }).click()]); assert.match(readFileSync(await d.path(), 'utf8'), /Bersama, bukan selepas[\s\S]*bukan tafsir/)
})

/* ---------- offline ---------- */
await sweep
await step('Offline', 'After setup the server can disappear: a cold start still reads, looks up words, searches and saves', async () => {
  await open('tetapan'); await page.waitForFunction(() => /boleh digunakan tanpa internet/.test(document.body.textContent), null, { timeout: 60000 })
  await new Promise((r) => { server.closeAllConnections(); server.close(r) }); await ctx.setOffline(true)
  await restart('quran-88-1'); assert.equal(await page.locator('.ayah').count(), 26); await page.locator('[data-a="17"] .w').first().click(); await page.waitForSelector('.meaning'); await close()
  await tap(17, 'write'); await type('Ditulis tanpa internet'); await page.waitForTimeout(200); await close()
  await open('cari'); await page.locator('#q').fill('الرحمن'); await page.waitForSelector('.hit'); await page.locator('#q').fill('mercy'); await page.waitForSelector('.hit')
  await restart('diari'); assert.equal(await page.locator('.entry', { hasText: 'Ditulis tanpa internet' }).count(), 1)
  await open('tetapan-sumber'); await page.getByRole('button', { name: 'Semak sekarang' }).click(); await page.waitForFunction(() => /119 fail disemak/.test(document.body.textContent), null, { timeout: 30000 })
  server = await serve(PORT); await ctx.setOffline(false)
})
await step('Privacy', 'No request ever leaves the app’s own address', async () => {
  const other = []; page.on('request', (r) => { if (!r.url().startsWith(URL_) && !/^(blob|data):/.test(r.url())) other.push(r.url()) })
  for (const h of ['home', 'quran-2-1', 'diari', 'simpanan', 'cari', 'tetapan', 'tetapan-sumber']) await open(h)
  assert.deepEqual(other, [])
})

/* ---------- layout ---------- */
const layouts = []
const state = await ctx.storageState({ indexedDB: true })
for (const [name, opt] of [['iPhone SE', devices['iPhone SE']], ['iPhone 14', devices['iPhone 14']], ['Galaxy Tab S9', devices['Galaxy Tab S9']], ['Galaxy Tab S9 landscape', devices['Galaxy Tab S9 landscape']], ['Desktop 1440', { viewport: { width: 1440, height: 900 } }]])
  for (const dark of [false, true]) layouts.push(() => step('Layout', `${name}, ${dark ? 'dark' : 'light'}: no sideways scroll, touch targets at least 40px`, async () => {
    const c = await browser.newContext({ ...opt, storageState: state, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', serviceWorkers: 'block' }); const p = await c.newPage(); watch(p); p.setDefaultTimeout(8000)
    try {
      for (const h of ['home', 'quran', 'quran-2-282', 'diari', 'diari-masa', 'diari-nota', 'diari-label', 'simpanan', 'cari', 'tetapan', 'tetapan-sumber', 'sejarah']) {
        await p.goto(URL_ + '#' + h); await p.waitForSelector('main .page, main .reader')
        const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(over <= 0, `${h}: ${over}px too wide`)
        const small = await p.$$eval('.icon, .btn, .nav a, .tabs button, .index a, .stop, button.chip', (e) => e.filter((x) => x.offsetParent && x.getBoundingClientRect().height < 40).map((x) => x.className + x.textContent)); assert.deepEqual(small, [], h)
        if (['home', 'quran-2-282', 'diari'].includes(h)) await p.screenshot({ path: `${shots}${name.replace(/ /g, '-')}-${dark ? 'dark' : 'light'}-${h}.png` })
      }
      await p.goto(URL_ + '#quran-94-5'); await p.locator('[data-a="5"] .tools > [data-act=write]').click(); await p.waitForSelector('.paper'); await p.screenshot({ path: `${shots}${name.replace(/ /g, '-')}-${dark ? 'dark' : 'light'}-write.png` })
    } finally { await c.close() }
  }))
await Promise.all(Array.from({ length: 4 }, async () => { while (layouts.length) await layouts.shift()() }))
await step('Quality', 'No script errors in any of the steps above', async () => assert.deepEqual(errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)), []))

await browser.close(); server.closeAllConnections(); server.close()
const bad = results.filter((r) => !r.ok).length
const data = JSON.parse(readFileSync(new URL('./data-report.json', import.meta.url), 'utf8'))
writeFileSync(new URL('./RESULTS.md', import.meta.url), `# Test results

Generated by \`npm test\` on ${new Date().toISOString().slice(0, 10)}. Engine: Chromium ${browser.version()} with phone and tablet emulation.
**Not run on real iPhone Safari or a real Samsung tablet**; see the manual checklist in the README.

## Application: ${results.length - bad} of ${results.length} passed

| Area | Check | Result |
|---|---|---|
${results.map((r) => `| ${r.area} | ${r.name} | ${r.ok ? 'Pass' : 'FAIL: ' + r.err} |`).join('\n')}

## Quran data: ${data.checks.filter((c) => c.ok).length} of ${data.checks.length} passed

| Check | Result |
|---|---|
${data.checks.map((c) => `| ${c.name}${c.detail ? ` (${c.detail.trim()})` : ''} | ${c.ok ? 'Pass' : 'FAIL'} |`).join('\n')}
`)
console.log(`\n${results.length - bad}/${results.length} passed`)
process.exit(bad ? 1 : 0)
