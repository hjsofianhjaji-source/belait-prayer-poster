import { useMemo, useState } from 'react'
import { Feather, Pin, Plus, Printer, Star } from 'lucide-react'
import { go, openOverlay } from '../lib/nav'
import { useStore } from '../lib/store'
import { surah } from '../lib/quran'
import { dayKey, fmtDate, fmtMonth, t } from '../lib/i18n'
import type { Entry, Note, Session } from '../lib/types'
import { EntryCard, NoteCard } from '../ui/ayah'
import { Empty, LabelChip, More, Tabs } from '../ui/base'
import { SessionRow } from './History'
import { setPrintSelection } from './Print'

type Tab = 'catatan' | 'masa' | 'nota' | 'label'
const byDay = <T extends { createdAt: number }>(l: T[]) => { const m = new Map<string, T[]>(); for (const x of l) { const k = dayKey(x.createdAt); (m.get(k) ?? m.set(k, []).get(k)!).push(x) } return [...m] }

export function Diary({ tab = 'catatan', arg }: { tab?: string; arg?: string }) {
  const place = useStore((s) => s.kv.checkpoint ?? s.kv.lastRead)
  const at = place && { s: place.s, a: place.a }
  return <div className="page diary">
    <header className="head"><h1>{t('Diari', 'Diary')}</h1>
      <button className="btn primary" onClick={() => openOverlay(tab === 'nota' ? { t: 'note', ...at } : tab === 'label' ? { t: 'label' } : { t: 'entry', ...at })}>
        {tab === 'label' || tab === 'nota' ? <Plus /> : <Feather />}{tab === 'nota' ? t('Nota baharu', 'New note') : tab === 'label' ? t('Label baharu', 'New label') : t('Tulis', 'Write')}</button></header>
    <Tabs label={t('Bahagian diari', 'Diary sections')} value={tab as Tab} onChange={(v) => go('diari-' + v)} items={[['catatan', t('Catatan', 'Entries')], ['masa', t('Garis masa', 'Timeline')], ['nota', t('Nota lekat', 'Sticky notes')], ['label', 'Label']]} />
    {tab === 'masa' ? <Timeline /> : tab === 'nota' ? <Notes /> : tab === 'label' ? <Labels id={arg} /> : <Entries />}
  </div>
}

function LabelFilter({ value, set, used }: { value: string[]; set: (v: string[]) => void; used: Set<string> }) {
  const labels = useStore((s) => s.labels)
  const l = Object.values(labels).filter((x) => used.has(x.id)).sort((a, b) => a.name.localeCompare(b.name))
  return l.length ? <div className="chips scroll" role="group" aria-label={t('Tapis mengikut label', 'Filter by label')}>{l.map((x) => <LabelChip key={x.id} l={x} on={value.includes(x.id)} onClick={() => set(value.includes(x.id) ? value.filter((y) => y !== x.id) : [...value, x.id])} />)}</div> : null
}

function Entries() {
  const all = useStore((s) => s.entries)
  const [labels, setLabels] = useState<string[]>([]), [fav, setFav] = useState(false), [old, setOld] = useState(false)
  const [picking, setPicking] = useState(false), [picked, setPicked] = useState<string[]>([])
  const list = useMemo(() => Object.values(all).filter((e) => (!fav || e.fav) && labels.every((l) => e.labels.includes(l))).sort((a, b) => (old ? 1 : -1) * (a.createdAt - b.createdAt)), [all, labels, fav, old])
  const total = Object.keys(all).length
  if (!total) return <Empty title={t('Buku catatan anda masih kosong', 'Your notebook is still empty')}><p>{t('Tulis satu ayat pun memadai. Buka mana-mana ayat, tekan ikon pena, dan catat apa yang terlintas.', 'Even one sentence is enough. Open any ayah, tap the pen, and write what comes to mind.')}</p><button className="btn primary" onClick={() => go('quran')}>{t('Buka Quran', 'Open the Quran')}</button></Empty>
  let month = ''
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
  return <>
    <div className="row wrap">
      <button className="chip plain" aria-pressed={fav} onClick={() => setFav(!fav)}><Star />{t('Kegemaran', 'Favourites')}</button>
      <button className="chip plain" onClick={() => setOld(!old)}>{old ? t('Terlama dahulu', 'Oldest first') : t('Terbaharu dahulu', 'Newest first')}</button>
      <button className="chip plain" aria-pressed={picking} onClick={() => { setPicking(!picking); setPicked([]) }}><Printer />{t('Pilih untuk cetak', 'Select to print')}</button>
    </div>
    <LabelFilter value={labels} set={setLabels} used={new Set(Object.values(all).flatMap((e) => e.labels))} />
    {picking && <div className="pickbar"><span>{picked.length} {t('dipilih', 'selected')}</span><button className="btn" onClick={() => setPicked(picked.length === list.length ? [] : list.map((e) => e.id))}>{picked.length === list.length ? t('Kosongkan', 'Clear') : t('Pilih semua', 'Select all')}</button>
      <button className="btn primary" disabled={!picked.length} onClick={() => { setPrintSelection(picked); go('cetak') }}>{t('Sediakan dokumen', 'Prepare document')}</button></div>}
    {!list.length && <Empty title={t('Tiada catatan sepadan', 'No matching entries')}><button className="btn" onClick={() => { setLabels([]); setFav(false) }}>{t('Buang tapisan', 'Clear filters')}</button></Empty>}
    <More items={list} render={(e: Entry) => {
      const m = fmtMonth(e.createdAt), head = m !== month && (month = m), d = new Date(e.createdAt)
      return <div key={e.id}>{head && <h2 className="month">{head}</h2>}<div className="dated">
        {picking ? <label className="tick"><input type="checkbox" checked={picked.includes(e.id)} onChange={() => toggle(e.id)} aria-label={t('Pilih catatan', 'Select entry')} /></label>
          : <div className="day-no"><b>{d.getDate()}</b><small>{d.toLocaleDateString(t('ms-MY', 'en-GB'), { weekday: 'short' })}</small></div>}
        <EntryCard e={e} /></div></div>
    }} />
  </>
}

type Item = { createdAt: number; e?: Entry; n?: Note; x?: Session }
function Timeline() {
  const entries = useStore((s) => s.entries), notes = useStore((s) => s.notes), sessions = useStore((s) => s.sessions)
  const days = useMemo(() => byDay<Item>([...Object.values(entries).map((e) => ({ createdAt: e.createdAt, e })), ...Object.values(notes).map((n) => ({ createdAt: n.createdAt, n })), ...Object.values(sessions).map((x) => ({ createdAt: x.createdAt, x }))].sort((a, b) => b.createdAt - a.createdAt)), [entries, notes, sessions])
  if (!days.length) return <Empty title={t('Garis masa bermula apabila anda membaca', 'The timeline starts when you read')} />
  return <div className="timeline"><More items={days} step={20} render={([d, items]) => <section key={d} className="day"><h2>{fmtDate(items[0].createdAt)}</h2>
    {items.map((i) => i.e ? <EntryCard key={i.e.id} e={i.e} /> : i.n ? <NoteCard key={i.n.id} n={i.n} showRef /> : <SessionRow key={i.x!.id} x={i.x!} />)}</section>} /></div>
}

function Notes() {
  const all = useStore((s) => s.notes)
  const [labels, setLabels] = useState<string[]>([]), [pinned, setPinned] = useState(false)
  const list = Object.values(all).filter((n) => (!pinned || n.pinned) && labels.every((l) => n.labels.includes(l))).sort((a, b) => +b.pinned - +a.pinned || b.updatedAt - a.updatedAt)
  if (!Object.keys(all).length) return <Empty title={t('Belum ada nota lekat', 'No sticky notes yet')}><p>{t('Buka pilihan pada mana-mana ayat dan pilih “Nota lekat”. Nota akan muncul di bawah ayat itu.', 'Open the options on any ayah and choose “Sticky note”. The note appears beneath that ayah.')}</p></Empty>
  return <><div className="row wrap"><button className="chip plain" aria-pressed={pinned} onClick={() => setPinned(!pinned)}><Pin />{t('Disemat sahaja', 'Pinned only')}</button></div>
    <LabelFilter value={labels} set={setLabels} used={new Set(Object.values(all).flatMap((n) => n.labels))} />
    <div className="notes grid"><More items={list} render={(n) => <NoteCard key={n.id} n={n} showRef />} /></div></>
}

function Labels({ id }: { id?: string }) {
  const labels = useStore((s) => s.labels), entries = useStore((s) => s.entries), notes = useStore((s) => s.notes)
  const E = Object.values(entries), N = Object.values(notes)
  const l = id ? labels[id] : undefined
  if (!l) return <ul className="labels">{Object.values(labels).sort((a, b) => a.name.localeCompare(b.name)).map((x) => {
    const n = E.filter((e) => e.labels.includes(x.id)).length + N.filter((e) => e.labels.includes(x.id)).length
    return <li key={x.id} data-c={x.color}><button onClick={() => go('diari-label-' + x.id)}><i /><b>{x.name}</b><span>{n || ''}</span></button><button className="link" onClick={() => openOverlay({ t: 'label', id: x.id })} aria-label={`${t('Sunting', 'Edit')} ${x.name}`}>{t('Sunting', 'Edit')}</button></li>
  })}</ul>
  const es = E.filter((e) => e.labels.includes(l.id)).sort((a, b) => b.createdAt - a.createdAt), ns = N.filter((e) => e.labels.includes(l.id)).sort((a, b) => b.updatedAt - a.updatedAt)
  const ayahs = [...new Map([...es, ...ns].map((x) => [`${x.s}:${x.a}`, x])).values()].sort((a, b) => a.s - b.s || a.a - b.a)
  return <div className="label-view"><div className="row"><LabelChip l={l} /><button className="link" onClick={() => openOverlay({ t: 'label', id: l.id })}>{t('Sunting label', 'Edit label')}</button><button className="link" onClick={() => go('diari-label')}>{t('Semua label', 'All labels')}</button></div>
    {!ayahs.length && <Empty title={t('Belum ada catatan dengan label ini', 'Nothing carries this label yet')} />}
    {ayahs.length > 0 && <><h2>{t('Ayat', 'Ayahs')}</h2><div className="chips">{ayahs.map((x) => <button key={`${x.s}:${x.a}`} className="chip plain" onClick={() => go(`quran-${x.s}-${x.a}`)}>{surah(x.s).name} {x.s}:{x.a}</button>)}</div></>}
    {es.length > 0 && <><h2>{t('Catatan', 'Entries')}</h2><More items={es} render={(e) => <EntryCard key={e.id} e={e} compact />} /></>}
    {ns.length > 0 && <><h2>{t('Nota lekat', 'Sticky notes')}</h2><div className="notes grid">{ns.map((n) => <NoteCard key={n.id} n={n} showRef />)}</div></>}
  </div>
}
