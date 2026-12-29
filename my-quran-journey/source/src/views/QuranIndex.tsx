import { useState } from 'react'
import { Search } from 'lucide-react'
import { juzStart, surah, surahs, valid } from '../lib/quran'
import { findSurahs, parseRef } from '../lib/search'
import { go, goAyah } from '../lib/nav'
import { useStore } from '../lib/store'
import { t } from '../lib/i18n'
import { Empty, Tabs } from '../ui/base'
import { Ribbon } from './Reader'

export function QuranIndex() {
  const [tab, setTab] = useState<'surah' | 'juz'>('surah')
  const [q, setQ] = useState('')
  const cp = useStore((s) => s.kv.checkpoint)
  const jump = parseRef(q)
  const list = q.trim() ? (jump ? [surah(jump.s)] : findSurahs(q)) : surahs
  return <div className="page">
    <header className="head"><h1>Quran</h1><button className="icon" onClick={() => go('cari')} aria-label={t('Cari dalam teks', 'Search the text')}><Search /></button></header>
    <form className="field-search" onSubmit={(e) => { e.preventDefault(); if (jump) goAyah(jump.s, jump.a); else if (list[0]) goAyah(list[0].n, 1) }}>
      <Search /><input id="surah-q" type="search" enterKeyHint="go" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Nama surah atau rujukan, cth. 38:29', 'Surah name or reference, e.g. 38:29')} aria-label={t('Cari surah atau rujukan', 'Find a surah or reference')} /></form>
    {jump && valid(jump.s, jump.a) && <button className="btn primary wide" onClick={() => goAyah(jump.s, jump.a)}>{t('Pergi ke', 'Go to')} {surah(jump.s).name} {jump.s}:{jump.a}</button>}
    {!q.trim() && <Tabs label={t('Susunan', 'Order')} value={tab} onChange={setTab} items={[['surah', 'Surah'], ['juz', 'Juz']]} />}
    {tab === 'surah' || q.trim() ? <ul className="index">
      {list.map((x) => <li key={x.n}><a href={`#quran-${x.n}-1`} onClick={(e) => { e.preventDefault(); goAyah(x.n, 1) }}>
        <span className="n">{x.n}</span><span className="nm"><b>{x.name}</b><small>{x.en} · {x.count} {t('ayat', 'ayahs')}</small></span>
        {cp?.s === x.n && <Ribbon on />}<span className="arname" lang="ar" dir="rtl">{x.ar}</span></a></li>)}
      {!list.length && <Empty title={t('Tiada surah sepadan', 'No matching surah')}><p>{t('Cuba ejaan lain, nombor surah, atau nama dalam tulisan Arab.', 'Try another spelling, the surah number, or the Arabic name.')}</p></Empty>}
    </ul> : <ul className="index juz">
      {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => { const p = juzStart(j); return <li key={j}><a href={`#quran-${p.s}-${p.a}`} onClick={(e) => { e.preventDefault(); goAyah(p.s, p.a) }}>
        <span className="n">{j}</span><span className="nm"><b>Juz {j}</b><small>{t('Bermula', 'Starts at')} {surah(p.s).name} {p.s}:{p.a}</small></span></a></li> })}
    </ul>}
  </div>
}
