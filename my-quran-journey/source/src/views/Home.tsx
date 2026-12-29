import { Feather, Search } from 'lucide-react'
import { index, juzCount, juzOf, juzOffset, pageOf, ref, surah, TOTAL } from '../lib/quran'
import { go, goAyah, openOverlay } from '../lib/nav'
import { useStore } from '../lib/store'
import { fmtAgo, fmtDate, t } from '../lib/i18n'
import { useOffline } from '../lib/offline'
import { ArabicLine, EntryCard, NoteCard, Translation } from '../ui/ayah'
import { SessionRow } from './History'
import { Ribbon } from './Reader'

const latest = <T extends { createdAt: number }>(o: Record<string, T>, n: number) => Object.values(o).sort((a, b) => b.createdAt - a.createdAt).slice(0, n)

export function Home() {
  const kv = useStore((s) => s.kv), entriesAll = useStore((s) => s.entries), notesAll = useStore((s) => s.notes)
  const savedAll = useStore((s) => s.saved), sessions = useStore((s) => s.sessions)
  const off = useOffline()
  const { checkpoint: cp, lastRead: lr } = kv
  const place = cp ?? lr
  const entries = latest(entriesAll, 3), pinned = Object.values(notesAll).filter((n) => n.pinned).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4)
  const saved = Object.values(savedAll).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5)
  const count = Object.keys(entriesAll).length
  const history = Object.values(sessions).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4)
  const elsewhere = cp && lr && (lr.s !== cp.s || lr.a !== cp.a)
  const done = place ? index(place.s, place.a) + 1 : 0
  return <div className="page home">
    <header className="head"><div><h1>My Quran Journey</h1><p className="date">{fmtDate(Date.now())}</p></div>
      <button className="icon" onClick={() => go('cari')} aria-label={t('Cari', 'Search')}><Search /></button></header>

    <section className="hero">
      <Ribbon on={!!cp} />
      {place ? <>
        <p className="kicker">{cp ? t('Tempat berhenti anda', 'Your stopping point') : t('Terakhir dibaca', 'Last read')} · {fmtAgo(place.at)}</p>
        <h2><span>{surah(place.s).name}</span><span lang="ar" dir="rtl">{surah(place.s).ar}</span></h2>
        <p className="sub">{t('Ayat', 'Ayah')} {place.a} {t('daripada', 'of')} {surah(place.s).count} · Juz {juzOf(place.s, place.a)} · {t('Muka', 'Page')} {pageOf(place.s, place.a)}</p>
        <ArabicLine s={place.s} a={place.a} clamp />
        <button className="btn primary big" onClick={() => goAyah(place.s, place.a, true)}>{t('Sambung Bacaan', 'Continue Reading')}</button>
        {elsewhere && <button className="btn ghost" onClick={() => goAyah(lr.s, lr.a, true)}>{t('Terakhir dilihat', 'Last viewed')}: {ref(lr.s, lr.a)}</button>}
      </> : <>
        <p className="kicker">{t('Permulaan perjalanan', 'The start of the journey')}</p>
        <h2><span>{surah(1).name}</span><span lang="ar" dir="rtl">{surah(1).ar}</span></h2>
        <ArabicLine s={1} a={1} />
        <button className="btn primary big" onClick={() => goAyah(1, 1)}>{t('Mulakan Bacaan', 'Start Reading')}</button>
        <button className="btn ghost" onClick={() => go('quran')}>{t('Pilih surah lain', 'Choose another surah')}</button>
      </>}
      {place && <div className="progress" role="img" aria-label={`${done} ${t('daripada', 'of')} ${TOTAL} ${t('ayat', 'ayahs')}`}>
        <div className="juzbar">{Array.from({ length: 30 }, (_, i) => i + 1).map((j) => <i key={j}><b style={{ width: `${Math.min(1, Math.max(0, (done - juzOffset(j)) / juzCount(j))) * 100}%` }} /></i>)}</div>
        <p><span>{t('Kedudukan dalam mushaf', 'Place in the mushaf')}</span><span>{done.toLocaleString('en')} / {TOTAL.toLocaleString('en')} {t('ayat', 'ayahs')}</span></p>
      </div>}
    </section>
    {off.state === 'loading' && off.total > 0 && <p className="quiet">{t('Menyimpan data al-Quran untuk bacaan luar talian', 'Saving Quran data for offline reading')}: {off.done}/{off.total}</p>}

    <div className="cols">
      <section><h2>{t('Diari tadabbur', 'Tadabbur diary')} {count > 0 && <button className="link" onClick={() => go('diari')}>{count} {t('catatan', count === 1 ? 'entry' : 'entries')}</button>}</h2>
        {entries.map((e) => <EntryCard key={e.id} e={e} compact />)}
        {!count && <p className="quiet">{t('Belum ada catatan. Apabila sesuatu ayat menyentuh hati, tekan ikon pena di sebelahnya.', 'Nothing written yet. When an ayah speaks to you, tap the pen beside it.')}</p>}
        <button className="btn" onClick={() => openOverlay({ t: 'entry', ...(place && { s: place.s, a: place.a }) })}><Feather />{t('Tulis tadabbur', 'Write a reflection')}</button>
      </section>
      {pinned.length > 0 && <section><h2>{t('Nota disemat', 'Pinned notes')} <button className="link" onClick={() => go('diari-nota')}>{t('Semua nota', 'All notes')}</button></h2>
        <div className="notes grid">{pinned.map((n) => <NoteCard key={n.id} n={n} showRef />)}</div></section>}
      {saved.length > 0 && <section><h2>{t('Ayat disimpan', 'Saved ayahs')} <button className="link" onClick={() => go('simpanan')}>{t('Semua', 'All')}</button></h2>
        {saved.map((x) => <button key={x.id} className="mini" onClick={() => goAyah(x.s, x.a)}><b>{ref(x.s, x.a)}</b><Translation s={x.s} a={x.a} clamp /></button>)}</section>}
      {kv.recents.length > 0 && <section><h2>{t('Baru dilihat', 'Recently viewed')}</h2>
        <div className="chips">{kv.recents.slice(0, 8).map((r) => <button key={`${r.s}:${r.a}`} className="chip plain" onClick={() => goAyah(r.s, r.a)}>{ref(r.s, r.a)}</button>)}</div></section>}
      {history.length > 0 && <section><h2>{t('Sejarah bacaan', 'Reading history')} <button className="link" onClick={() => go('sejarah')}>{t('Semua', 'All')}</button></h2>
        {history.map((x) => <SessionRow key={x.id} x={x} when />)}</section>}
    </div>
  </div>
}
