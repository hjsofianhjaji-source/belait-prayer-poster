import { useEffect, useRef, useState } from 'react'
import { getState, setSettings, useStore } from '../lib/store'
import { t } from '../lib/i18n'
import { go } from '../lib/nav'
import { canShareFiles, download, exportJSON, markBackedUp, parseBackup, restore, shareFile, wipe, type Parsed } from '../lib/backup'
import { fmtAgo } from '../lib/i18n'
import { downloadAll, useOffline, verifyData } from '../lib/offline'
import { tanzilNotice } from '../lib/quran'
import { MS_ISSUES } from '../lib/knownIssues'
import { confirmAsk, Switch, Tabs, toast } from '../ui/base'
import { DisplayControls } from '../ui/overlays'
import { goAyah } from '../lib/nav'

const file = () => { const d = new Date(); return `quran-journey-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json` }

export function Settings() {
  const st = useStore((s) => s)
  const s = st.kv.settings, off = useOffline()
  const input = useRef<HTMLInputElement>(null)
  const [found, setFound] = useState<Parsed | null>(null)
  const [stored, setStored] = useState<boolean | null>(null)
  useEffect(() => { navigator.storage?.persisted?.().then(setStored, () => {}) }, [])
  const read = async (f?: File) => {
    if (!f) return
    try { setFound(parseBackup(await f.text())) } catch (e) {
      const m = (e as Error).message
      toast(m === 'newer' ? t('Sandaran ini daripada versi aplikasi yang lebih baharu.', 'This backup is from a newer version of the app.') : t('Fail ini bukan sandaran My Quran Journey.', 'This file is not a My Quran Journey backup.'))
    }
  }
  const doRestore = async (how: 'merge' | 'replace') => {
    if (!found) return
    if (how === 'replace' && !(await confirmAsk(t('Ganti semua data sekarang?', 'Replace everything now?'), t('Semua catatan, nota dan simpanan pada peranti ini akan diganti dengan isi sandaran.', 'All entries, notes and saved ayahs on this device will be replaced by the backup.'), t('Ganti', 'Replace')))) return
    try { await restore(found, how); setFound(null); toast(t('Data dipulihkan', 'Data restored')) } catch (e) { console.error(e); toast(t('Pemulihan gagal. Data asal tidak berubah.', 'Restore failed. Your data has not changed.')) }
  }
  const counts = (c: Record<string, number>) => `${c.entries} ${t('catatan', 'entries')}, ${c.notes} ${t('nota', 'notes')}, ${c.saved} ${t('ayat disimpan', 'saved ayahs')}, ${c.labels} label, ${c.collections} ${t('koleksi', 'collections')}`
  return <div className="page settings">
    <header className="head"><h1>{t('Tetapan', 'Settings')}</h1></header>
    <section><h2>{t('Paparan', 'Appearance')}</h2>
      <Tabs label={t('Bahasa', 'Language')} value={s.lang} onChange={(lang) => setSettings({ lang })} items={[['ms', 'Bahasa Melayu'], ['en', 'English']]} />
      <Tabs label={t('Tema', 'Theme')} value={s.theme} onChange={(theme) => setSettings({ theme })} items={[['auto', t('Ikut peranti', 'Match device')], ['light', t('Cerah', 'Light')], ['dark', t('Gelap', 'Dark')]]} />
      <DisplayControls />
      <Switch on={s.showNotes} set={(showNotes) => setSettings({ showNotes })}>{t('Tunjuk nota lekat di bawah ayat', 'Show sticky notes beneath ayahs')}</Switch></section>

    <section><h2>{t('Sandaran', 'Backup')}</h2>
      <p>{t('Catatan anda hanya tersimpan pada peranti ini. Simpan sandaran sekali-sekala, terutamanya sebelum menukar telefon atau membersihkan pelayar.', 'Your notes exist only on this device. Save a backup now and then, especially before changing phones or clearing the browser.')}</p>
      <p className="quiet">{t('Sandaran terakhir', 'Last backup')}: {st.kv.lastBackup ? fmtAgo(st.kv.lastBackup) : t('belum pernah', 'never')}</p>
      <div className="row wrap"><button className="btn primary" onClick={() => { download(file(), exportJSON(), 'application/json'); markBackedUp() }}>{t('Eksport sandaran', 'Export backup')}</button>
        {canShareFiles() && <button className="btn" onClick={() => shareFile(file(), exportJSON(), 'application/json').then(markBackedUp, () => {})}>{t('Kongsi ke Fail…', 'Share to Files…')}</button>}
        <button className="btn" onClick={() => input.current?.click()}>{t('Import sandaran', 'Import backup')}</button>
        <input ref={input} id="import-file" type="file" accept=".json,application/json" hidden onChange={(e) => { void read(e.target.files?.[0]); e.target.value = '' }} /></div>
      {found && <div className="card"><p><b>{t('Sandaran dijumpai', 'Backup found')}</b><br />{counts(found.counts)}{found.skipped > 0 && <><br />{found.skipped} {t('rekod rosak dilangkau', 'damaged records skipped')}</>}</p>
        <div className="row wrap"><button className="btn primary" onClick={() => doRestore('merge')}>{t('Gabungkan', 'Merge')}</button><button className="btn danger" onClick={() => doRestore('replace')}>{t('Ganti semua', 'Replace all')}</button><button className="btn" onClick={() => setFound(null)}>{t('Batal', 'Cancel')}</button></div>
        <p className="quiet">{t('Gabungkan menyimpan kedua-dua set; jika catatan yang sama berbeza, versi terbaharu dikekalkan.', 'Merge keeps both sets; where the same entry differs, the newer version stays.')}</p></div>}
      {stored === false && <p className="quiet">{t('Pelayar belum menjamin simpanan kekal. Pada iPhone, tambah aplikasi ke Skrin Utama supaya data tidak dibersihkan selepas 7 hari tidak digunakan.', 'The browser has not guaranteed permanent storage. On iPhone, add the app to the Home Screen so data is not cleared after 7 days without use.')}</p>}
    </section>

    <section><h2>{t('Luar talian', 'Offline')}</h2>
      <p>{off.state === 'ready' ? t('Semua surah, terjemahan dan makna perkataan sudah tersimpan. Aplikasi boleh digunakan tanpa internet.', 'All surahs, translations and word meanings are saved. The app works without internet.')
        : off.state === 'loading' ? `${t('Memuat turun', 'Downloading')} ${off.done}/${off.total || '…'}` : off.state === 'error' ? t('Muat turun terhenti. Yang sudah disimpan masih boleh digunakan.', 'The download stopped. What is already saved still works.')
          : off.state === 'unsupported' ? t('Mod luar talian tidak tersedia di sini. Buka aplikasi melalui alamat HTTPS sendiri.', 'Offline mode is not available here. Open the app at its own HTTPS address.') : t('Menyediakan…', 'Preparing…')}</p>
      {off.state === 'loading' && <progress value={off.done} max={off.total || 1} />}
      {off.state === 'error' && <button className="btn" onClick={() => void downloadAll()}>{t('Cuba lagi', 'Try again')}</button>}
    </section>

    <section><h2>{t('Tentang', 'About')}</h2>
      <p>{t('Aplikasi peribadi tanpa akaun, iklan atau penjejakan. Tiada catatan dihantar ke mana-mana pelayan atau perkhidmatan AI.', 'A personal app with no account, ads or tracking. No note is sent to any server or AI service.')}</p>
      <button className="btn" onClick={() => go('tetapan-sumber')}>{t('Sumber dan kesahihan data al-Quran', 'Quran data sources and integrity')}</button></section>

    <section><h2>{t('Padam data', 'Delete data')}</h2>
      <button className="btn danger" onClick={async () => {
        const n = Object.keys(getState().entries).length + Object.keys(getState().notes).length
        if (await confirmAsk(t('Padam semua data peribadi?', 'Delete all personal data?'), `${n} ${t('catatan dan nota, serta semua penanda dan sejarah, akan hilang daripada peranti ini. Tindakan ini tidak boleh dibatalkan. Eksport sandaran dahulu jika perlu.', 'entries and notes, plus all bookmarks and history, will be removed from this device. This cannot be undone. Export a backup first if you need it.')}`, t('Padam semua', 'Delete all'))) { await wipe(); toast(t('Semua data dipadam', 'All data deleted')) }
      }}>{t('Padam semua data peribadi', 'Delete all personal data')}</button></section>
    <p className="quiet">My Quran Journey 1.0.0</p>
  </div>
}

const SOURCES: [string, string, string, string][] = [
  ['Teks al-Quran / Quran text', 'Tanzil Quran Text, Uthmani 1.1 (Hafs)', 'CC BY 3.0, verbatim', 'https://tanzil.net'],
  ['Metadata', 'Tanzil Quran Metadata 1.0', 'CC BY 3.0', 'https://tanzil.net/docs/quran_metadata'],
  ['Terjemahan Melayu / Malay translation', 'Tafsir Pimpinan Ar-Rahman, Abdullah Muhammad Basmeih (Tanzil ms.basmeih)', 'Bukan komersial / Non-commercial', 'https://tanzil.net/trans/'],
  ['Terjemahan Inggeris / English translation', 'Saheeh International (Tanzil en.sahih)', 'Bukan komersial / Non-commercial', 'https://tanzil.net/trans/'],
  ['Makna perkataan dan transliterasi / Word meanings and transliteration', 'Quran.com English word by word (npm @kmaslesa/holy-quran-word-by-word-full-data 1.0.6)', 'Lesen data tidak dinyatakan / Data licence not stated', 'https://quran.com'],
  ['Akar kata dan nahu / Roots and grammar', 'Quranic Arabic Corpus 0.4, edited by mustafa0x', 'GNU GPL', 'https://corpus.quran.com'],
  ['Ejaan imlaʾi untuk carian / Modern spelling for search', 'King Fahd Glorious Quran Printing Complex, via @quran.ws/text 0.1.1', 'CC BY 4.0', 'https://qurancomplex.gov.sa'],
  ['Fon / Fonts', 'Amiri Quran, Literata, Figtree', 'SIL OFL 1.1', 'https://github.com/aliftype/amiri'],
]
export function Sources() {
  const [r, setR] = useState<string>('')
  const check = async () => {
    setR(t('Menyemak…', 'Checking…'))
    try { const x = await verifyData(); setR(x.bad.length ? `${t('Tidak sepadan', 'Mismatch')}: ${x.bad.join(', ')}` : `${x.total} ${t('fail disemak; semuanya sepadan dengan cap SHA-256 asal.', 'files checked; all match their original SHA-256 fingerprints.')}`) }
    catch { setR(t('Semakan memerlukan semua data dimuat turun dahulu.', 'The check needs all data to be downloaded first.')) }
  }
  return <div className="page settings"><header className="head"><h1>{t('Sumber data', 'Data sources')}</h1></header>
    <dl className="sources">{SOURCES.map(([a, b, c, u]) => <div key={a}><dt>{a}</dt><dd>{b}<br /><small>{c} · <a href={u} target="_blank" rel="noreferrer">{u.replace('https://', '')}</a></small></dd></div>)}</dl>
    <section><h2>{t('Semakan kesahihan', 'Integrity check')}</h2><p>{t('Semasa dibina, huruf dalam kesemua 6,236 ayat dibandingkan dengan teks Kompleks Percetakan al-Quran Raja Fahd dan didapati sama. Anda boleh menyemak semula fail pada peranti ini.', 'When the app was built, the letters of all 6,236 ayahs were compared with the King Fahd Complex text and found identical. You can re-check the files on this device.')}</p>
      <button className="btn" onClick={() => void check()}>{t('Semak sekarang', 'Check now')}</button>{r && <p role="status">{r}</p>}</section>
    <section><h2>{t('Kesilapan diketahui dalam salinan Basmeih', 'Known defects in the Basmeih copy')}</h2>
      <p>{t('Salinan digital yang diedarkan oleh Tanzil mempunyai beberapa perkataan yang tercicir atau tersalah. Teks dipaparkan tanpa ubahan, dengan catatan di bawah ayat berkenaan. Sila rujuk naskhah bercetak untuk kepastian.', 'The digital copy distributed by Tanzil has some missing or wrong words. The text is shown unchanged with a remark under each ayah concerned. Please check a printed copy to be certain.')}</p>
      <div className="chips">{Object.keys(MS_ISSUES).map((k) => <button key={k} className="chip plain" onClick={() => { const [s, a] = k.split(':').map(Number); goAyah(s, a) }}>{k}</button>)}</div></section>
    <section><h2>{t('Notis Tanzil', 'Tanzil notice')}</h2><pre>{tanzilNotice}</pre></section></div>
}
