import { useEffect, useState } from 'react'
import { Search as Icon } from 'lucide-react'
import { go, goAyah } from '../lib/nav'
import { marks, searchPersonal, searchQuran, type AyahHit, type Results } from '../lib/search'
import { ref, surah, translationSync, type TransId } from '../lib/quran'
import { useStore } from '../lib/store'
import { t } from '../lib/i18n'
import { ArabicLine, EntryCard, NoteCard, Translation } from '../ui/ayah'
import { Empty, LabelChip, More, Tabs } from '../ui/base'

type Tab = 'semua' | 'ar' | 'ms' | 'en' | 'diari' | 'nota'
const mem = { q: '', tab: 'semua' as Tab }
const Hit = ({ h, q, lang }: { h: AyahHit; q: string; lang: 'ar' | TransId }) => <button className="hit" onClick={() => goAyah(h.s, h.a)}><b>{ref(h.s, h.a)}</b>
  {lang === 'ar' ? <><ArabicLine s={h.s} a={h.a} clamp /><Translation s={h.s} a={h.a} clamp /></> : <p className="tr" lang={lang}>{marks(translationSync(lang, h.s, h.a) ?? '', q).map(([x, on], i) => (on ? <mark key={i}>{x}</mark> : x))}</p>}</button>

export function Search() {
  const [q, setQ] = useState(mem.q), [tab, setTab] = useState<Tab>(mem.tab)
  const [r, setR] = useState<{ q: string; res: Results } | null>(null), [err, setErr] = useState(false)
  const st = useStore((s) => s)
  useEffect(() => {
    mem.q = q; let live = true
    if (!q.trim()) { setR(null); return }
    const id = setTimeout(() => searchQuran(q).then((res) => { if (live) { setR({ q, res }); setErr(false) } }, () => live && setErr(true)), 220)
    return () => { live = false; clearTimeout(id) }
  }, [q])
  const pick = (v: Tab) => { mem.tab = v; setTab(v) }
  const p = q.trim() ? searchPersonal(q, st) : { entries: [], notes: [], labels: [] }
  const res = r?.q === q ? r.res : null
  const n = res ? { ar: res.arabic.length, ms: res.ms.length, en: res.en.length, diari: p.entries.length, nota: p.notes.length } : null
  const total = n ? n.ar + n.ms + n.en + n.diari + n.nota : 0
  const items = ([['semua', t('Semua', 'All')], ['ar', t('Teks Arab', 'Arabic')], ['ms', t('Terjemahan Melayu', 'Malay translation')], ['en', t('Terjemahan Inggeris', 'English translation')], ['diari', t('Diari', 'Diary')], ['nota', t('Nota', 'Notes')]] as [Tab, string][])
    .filter(([k]) => k === 'semua' || (n?.[k as 'ar'] ?? 0) > 0).map(([k, x]) => [k, k === 'semua' ? x : `${x} ${n![k as 'ar']}`] as [Tab, string])
  const shown = items.some(([k]) => k === tab) ? tab : 'semua'
  const step = shown === 'semua' ? 4 : 30
  const sec = (k: Tab, title: string, body: React.ReactNode, count: number) => (shown === 'semua' || shown === k) && count > 0 && <section key={k}><h2>{title}{shown === 'semua' && count > step && <button className="link" onClick={() => pick(k)}>{t('Lihat semua', 'See all')} {count}</button>}</h2>{body}</section>
  const list = <T,>(l: T[], render: (x: T) => React.ReactNode) => (shown === 'semua' ? l.slice(0, step).map(render) : <More key={q} items={l} step={step} render={render} />)
  return <div className="page search">
    <header className="head"><h1>{t('Cari', 'Search')}</h1></header>
    <form className="field-search" onSubmit={(e) => { e.preventDefault(); if (res?.jump) goAyah(res.jump.s, res.jump.a); (document.activeElement as HTMLElement)?.blur() }}><Icon />
      <input id="q" type="search" autoFocus={!mem.q} dir="auto" autoComplete="off" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Surah, 38:29, perkataan, catatan…', 'Surah, 38:29, a word, a note…')} aria-label={t('Cari', 'Search')} /></form>
    {err && <Empty title={t('Carian memerlukan data yang belum dimuat turun', 'Search needs data that is not downloaded yet')}><p>{t('Sambung ke internet sekali, kemudian cuba lagi.', 'Connect to the internet once, then try again.')}</p></Empty>}
    {!q.trim() && <p className="quiet">{t('Cari nama surah, rujukan seperti 1:5, teks Arab (dengan atau tanpa baris), terjemahan, diari, nota atau label.', 'Look for a surah name, a reference such as 1:5, Arabic text (with or without vowel marks), a translation, your diary, notes or labels.')}</p>}
    {res && <>
      {res.jump && <button className="btn primary wide" onClick={() => goAyah(res.jump!.s, res.jump!.a)}>{t('Pergi ke', 'Go to')} {ref(res.jump.s, res.jump.a)}</button>}
      {!res.jump && res.surahs.length > 0 && <div className="chips">{res.surahs.slice(0, 6).map((s) => <button key={s.n} className="chip plain" onClick={() => goAyah(s.n, 1)}>{s.n}. {surah(s.n).name}</button>)}</div>}
      {p.labels.length > 0 && <div className="chips">{p.labels.map((l) => <LabelChip key={l.id} l={l} onClick={() => go('diari-label-' + l.id)} />)}</div>}
      {total > 0 && <Tabs label={t('Jenis hasil', 'Result type')} value={shown} onChange={pick} items={items} />}
      {sec('diari', t('Diari', 'Diary'), list(p.entries, (e) => <EntryCard key={e.id} e={e} compact />), p.entries.length)}
      {sec('nota', t('Nota lekat', 'Sticky notes'), <div className="notes grid">{list(p.notes, (x) => <NoteCard key={x.id} n={x} showRef />)}</div>, p.notes.length)}
      {sec('ar', t('Teks Arab', 'Arabic text'), <>{res.loose && <p className="quiet">{t('Tiada padanan tepat; ini hasil dengan ejaan alif yang berbeza.', 'No exact match; these differ in how alef is written.')}</p>}{list(res.arabic, (h) => <Hit key={`${h.s}:${h.a}`} h={h} q={q} lang="ar" />)}</>, res.arabic.length)}
      {sec('ms', t('Terjemahan Melayu', 'Malay translation'), list(res.ms, (h) => <Hit key={`${h.s}:${h.a}`} h={h} q={q} lang="ms" />), res.ms.length)}
      {sec('en', t('Terjemahan Inggeris', 'English translation'), list(res.en, (h) => <Hit key={`${h.s}:${h.a}`} h={h} q={q} lang="en" />), res.en.length)}
      {!total && !res.jump && !res.surahs.length && !p.labels.length && <Empty title={t('Tiada hasil', 'No results')}><p>{t('Semak ejaan, atau cuba satu perkataan sahaja.', 'Check the spelling, or try a single word.')}</p></Empty>}
    </>}
  </div>
}
