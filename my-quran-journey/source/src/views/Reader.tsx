import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ALargeSmall, ChevronDown, Feather, MoreHorizontal, NotebookPen, Search as SearchIcon, StickyNote, Bookmark, Heart } from 'lucide-react'
import { ayahEnd, basmala, juzOf, pageOf, surah, surahs, translationSync, type TransId } from '../lib/quran'
import { ayahHash, getLoc, go, goAyah, openOverlay, syncHash } from '../lib/nav'
import { endSession, recordReading, setCheckpoint, touchRecent } from '../lib/reading'
import { getState, setKV, useStore } from '../lib/store'
import { t } from '../lib/i18n'
import type { Note } from '../lib/types'
import { ArabicWords, MsIssue, NoteCard, useTranslation } from '../ui/ayah'

export const Ribbon = ({ on }: { on?: boolean }) => <svg className={`ribbon${on ? ' on' : ''}`} viewBox="0 0 14 24" aria-hidden="true"><path d="M1 0h12v23l-6-5-6 5z" /></svg>
const BAR = 64

export function Reader({ s, a, tick }: { s: number; a: number; tick: number }) {
  const su = surah(s)
  const set = useStore((x) => x.kv.settings)
  const cp = useStore((x) => x.kv.checkpoint)
  const notes = useStore((x) => x.notes), entries = useStore((x) => x.entries), saved = useStore((x) => x.saved)
  const msSt = useTranslation('ms', set.showMs), enSt = useTranslation('en', set.showEn)
  const [cur, setCur] = useState(a)
  const curRef = useRef(a)
  const box = useRef<HTMLDivElement>(null)
  const moving = useRef(false)

  const byAyah = useMemo(() => {
    const m = new Map<number, { notes: Note[]; entries: number }>()
    const at = (n: number) => m.get(n) ?? m.set(n, { notes: [], entries: 0 }).get(n)!
    for (const n of Object.values(notes)) if (n.s === s) at(n.a).notes.push(n)
    for (const e of Object.values(entries)) if (e.s === s) at(e.a).entries++
    for (const v of m.values()) v.notes.sort((x, y) => +y.pinned - +x.pinned || x.createdAt - y.createdAt)
    return m
  }, [notes, entries, s])

  const el = (n: number) => box.current?.querySelector<HTMLElement>(`[data-a="${n}"]`)
  /** The ayah under the reading line, just below the top bar. */
  const locate = () => {
    const els = box.current!.querySelectorAll<HTMLElement>('[data-a]')
    let lo = 0, hi = els.length - 1
    while (lo < hi) { const m = (lo + hi) >> 1; if (els[m].getBoundingClientRect().bottom > BAR + 24) hi = m; else lo = m + 1 }
    const max = document.documentElement.scrollHeight - innerHeight
    if (max > 40 && scrollY >= max - 4) lo = els.length - 1
    const r = els[lo].getBoundingClientRect()
    return { a: lo + 1, frac: Math.min(1, Math.max(0, (BAR - r.top) / Math.max(1, r.height))) }
  }

  // Go to the requested ayah, before the browser paints.
  useLayoutEffect(() => {
    const { resume } = getLoc(), last = getState().kv.lastRead
    const target = el(a)
    curRef.current = a; setCur(a)
    if (!target) return
    const frac = resume && last?.s === s && last.a === a ? last.frac ?? 0 : 0
    if (a === 1 && !frac) scrollTo(0, 0)
    else scrollTo(0, scrollY + target.getBoundingClientRect().top - BAR + frac * target.offsetHeight)
    if (!resume && a > 1) { target.classList.add('arrive'); setTimeout(() => target.classList.remove('arrive'), 1800) }
  }, [s, tick])

  // Keep the same ayah in place when the layout changes under it.
  const layout = `${set.mode}${set.showMs}${set.showEn}${set.arabicSize}${set.textSize}${set.showNotes}${msSt}${enSt}`
  const first = useRef(layout)
  useLayoutEffect(() => {
    if (first.current === layout) return
    first.current = layout
    const n = el(curRef.current)
    if (n && curRef.current > 1) scrollTo(0, scrollY + n.getBoundingClientRect().top - BAR)
  }, [layout])

  // Remember the reading position by itself.
  useEffect(() => {
    let raf = 0, idle = 0
    const save = () => {
      if (!box.current || document.hidden) return
      const p = locate()
      setKV('lastRead', { s, a: p.a, frac: p.frac, at: Date.now() })
      recordReading(s, p.a)
      syncHash(ayahHash(s, p.a))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!box.current) return; const p = locate(); if (p.a !== curRef.current) { curRef.current = p.a; setCur(p.a) } })
      clearTimeout(idle); idle = window.setTimeout(save, 700); moving.current = true
    }
    const dwell = window.setTimeout(save, 2500)
    const hide = () => { if (document.hidden && moving.current && box.current) { const p = locate(); setKV('lastRead', { s, a: p.a, frac: p.frac, at: Date.now() }) } }
    addEventListener('scroll', onScroll, { passive: true }); document.addEventListener('visibilitychange', hide)
    return () => {
      removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', hide)
      cancelAnimationFrame(raf); clearTimeout(idle); clearTimeout(dwell); endSession()
    }
  }, [s])
  useEffect(() => { if (a > 1 && !getLoc().resume) touchRecent(s, a) }, [s, tick])

  const onClick = (e: React.MouseEvent) => {
    const x = e.target as HTMLElement
    if (!getSelection()?.isCollapsed) return
    const n = +(x.closest<HTMLElement>('[data-a]')?.dataset.a ?? 0)
    if (!n) return
    const word = x.closest<HTMLElement>('[data-w]'), act = x.closest<HTMLElement>('[data-act]')?.dataset.act
    if (word) { touchRecent(s, n); openOverlay({ t: 'words', s, a: n, w: +word.dataset.w! }) }
    else if (act === 'write') openOverlay({ t: 'entry', s, a: n })
    else if (act === 'more') { touchRecent(s, n); openOverlay({ t: 'ayah', s, a: n }) }
  }
  const here = cp?.s === s && cp.a === cur
  const bas = basmala(s)
  return <div className="reader">
    <header className="bar">
      <button className="where" onClick={() => openOverlay({ t: 'goto' })}><b>{su.name}</b><span>{t('Ayat', 'Ayah')} {cur} / {su.count} · Juz {juzOf(s, cur)} · {t('Muka', 'Page')} {pageOf(s, cur)}</span><ChevronDown /></button>
      <button className="icon" onClick={() => go('cari')} aria-label={t('Cari', 'Search')}><SearchIcon /></button>
      <button className="icon" onClick={() => openOverlay({ t: 'display' })} aria-label={t('Paparan bacaan', 'Reading display')}><ALargeSmall /></button>
    </header>
    <div className="surah-head">
      <h1 lang="ar" dir="rtl">{su.ar}</h1>
      <p>{su.n}. {su.name} · {su.count} {t('ayat', 'ayahs')} · {su.type === 'Meccan' ? t('Makkiyyah', 'Meccan') : t('Madaniyyah', 'Medinan')}</p>
      {bas && <p className="ar basmala" lang="ar" dir="rtl">{bas}</p>}
    </div>
    <div ref={box} className={set.mode === 'mushaf' ? 'mushaf ar' : 'ayahs'} onClick={onClick} {...(set.mode === 'mushaf' ? { lang: 'ar', dir: 'rtl' } : {})}>
      {Array.from({ length: su.count }, (_, i) => i + 1).map((n) => {
        const x = byAyah.get(n), sv = saved[`${s}:${n}`], mark = cp?.s === s && cp.a === n
        return set.mode === 'mushaf'
          ? <Inline key={n} s={s} a={n} mark={mark} dot={!!x} />
          : <Block key={n} s={s} a={n} mark={mark} ms={set.showMs && msSt} en={set.showEn && enSt} notes={x?.notes} showNotes={set.showNotes} entries={x?.entries ?? 0} bm={!!sv && (sv.bookmark || sv.collections.length > 0)} fav={!!sv?.fav} />
      })}
    </div>
    <footer className="surah-foot">
      {s < 114 && <button className="btn primary" onClick={() => goAyah(s + 1, 1)}>{t('Teruskan ke', 'Continue to')} {surahs[s].name}</button>}
      {s > 1 && <button className="btn" onClick={() => goAyah(s - 1, 1)}>{t('Surah sebelumnya', 'Previous surah')}: {surahs[s - 2].name}</button>}
    </footer>
    <button className={`stop${here ? ' on' : ''}`} onClick={() => setCheckpoint(s, curRef.current)} aria-label={`${t('Tandakan Tempat Berhenti', 'Mark stopping point')}, ${t('ayat', 'ayah')} ${cur}`}>
      <Ribbon on={here} /><span>{here ? t('Berhenti di sini', 'Stopped here') : t('Tandakan Tempat Berhenti', 'Mark stopping point')}<small>{t('Ayat', 'Ayah')} {cur}</small></span></button>
  </div>
}

const Inline = memo(function Inline({ s, a, mark, dot }: { s: number; a: number; mark: boolean; dot: boolean }) {
  return <span data-a={a}><ArabicWords s={s} a={a} tap />{' '}<button data-act="more" className={`end${mark ? ' marked' : ''}${dot ? ' dot' : ''}`} aria-label={`${t('Ayat', 'Ayah')} ${a}`}>{ayahEnd(a)}</button>{' '}</span>
})

interface BlockProps { s: number; a: number; mark: boolean; ms: string | false; en: string | false; notes?: Note[]; showNotes: boolean; entries: number; bm: boolean; fav: boolean }
const Block = memo(function Block({ s, a, mark, ms, en, notes, showNotes, entries, bm, fav }: BlockProps) {
  const tr = (id: TransId, st: string) => st === 'ready' ? translationSync(id, s, a) : st === 'error' ? t('Terjemahan belum dimuat turun. Sambung ke internet sekali untuk memuat turunnya.', 'Translation not downloaded yet. Connect to the internet once to get it.') : '…'
  return <section data-a={a} className={`ayah${mark ? ' marked' : ''}`} aria-label={`${t('Ayat', 'Ayah')} ${a}`}>
    {mark && <span className="ribbon-tag" title={t('Tempat berhenti', 'Stopping point')}><Ribbon on /></span>}
    <p className="ar" lang="ar" dir="rtl"><ArabicWords s={s} a={a} tap /></p>
    {ms && <p className="tr" lang="ms">{tr('ms', ms)}</p>}
    {ms === 'ready' && <MsIssue s={s} a={a} />}
    {en && <p className="tr en" lang="en">{tr('en', en)}</p>}
    <div className="tools">
      <span className="num">{s}:{a}</span>
      <span className="flags">
        {fav && <Heart className="fill" aria-label={t('Kegemaran', 'Favourite')} />}{bm && <Bookmark className="fill" aria-label={t('Ditanda', 'Bookmarked')} />}
        {!!notes?.length && <button data-act="more" aria-label={`${notes.length} ${t('nota lekat', 'sticky notes')}`}><StickyNote />{notes.length}</button>}
        {entries > 0 && <button data-act="more" aria-label={`${entries} ${t('catatan diari', 'diary entries')}`}><NotebookPen />{entries}</button>}
      </span>
      <button className="icon" data-act="write" aria-label={`${t('Tulis tadabbur ayat', 'Write a reflection on ayah')} ${a}`}><Feather /></button>
      <button className="icon" data-act="more" aria-label={`${t('Pilihan ayat', 'Options for ayah')} ${a}`}><MoreHorizontal /></button>
    </div>
    {showNotes && !!notes?.length && <div className="notes">{notes.map((n) => <NoteCard key={n.id} n={n} />)}</div>}
  </section>
})
