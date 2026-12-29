import { useEffect, useMemo, useRef, useState } from 'react'
import { Bookmark, ChevronLeft, ChevronRight, Copy, Feather, FolderPlus, Heart, Languages, Pin, Plus, Star, StickyNote, Trash2 } from 'lucide-react'
import { arabic, entryAt, juzStart, loadWords, ref, surah, surahs, TRANSLATIONS, translationSync, valid, wordForms, type Word } from '../lib/quran'
import { parseSegment } from '../lib/grammar'
import { closeOverlay, goAyah, openOverlay, useLoc, type Overlay } from '../lib/nav'
import { deleteLabel, getState, patchSaved, put, remove, requestPersistence, setSettings, uid, useStore } from '../lib/store'
import { t } from '../lib/i18n'
import { setCheckpoint } from '../lib/reading'
import { LABEL_COLORS, NOTE_COLORS, type Entry, type Label, type LabelColor, type Note } from '../lib/types'
import { confirmAsk, LabelChip, Range, Sheet, Switch, Tabs, toast } from './base'
import { ArabicLine, EntryCard, NoteCard, Translation } from './ayah'
import { Ribbon } from '../views/Reader'

export function Overlays() {
  const { overlay: o } = useLoc()
  if (!o) return null
  if ('s' in o && o.s !== undefined && !valid(o.s, o.a!)) return null
  switch (o.t) {
    case 'ayah': return <AyahSheet key={`${o.s}:${o.a}`} s={o.s} a={o.a} />
    case 'words': return <WordSheet key={`${o.s}:${o.a}`} o={o} />
    case 'entry': return <EntrySheet key={o.id ?? 'new'} o={o} />
    case 'note': return <NoteSheet key={o.id ?? 'new'} o={o} />
    case 'label': return <LabelSheet key={o.id ?? 'new'} id={o.id} />
    case 'collections': return <CollectionSheet s={o.s} a={o.a} />
    case 'goto': return <GotoSheet />
    case 'display': return <Sheet title={t('Paparan bacaan', 'Reading display')}><DisplayControls /></Sheet>
  }
}

/* ---------- ayah actions ---------- */
function AyahSheet({ s, a }: { s: number; a: number }) {
  const sv = useStore((x) => x.saved[`${s}:${a}`]), cp = useStore((x) => x.kv.checkpoint)
  const notesAll = useStore((x) => x.notes), entriesAll = useStore((x) => x.entries)
  const notes = Object.values(notesAll).filter((n) => n.s === s && n.a === a), entries = Object.values(entriesAll).filter((n) => n.s === s && n.a === a).sort((x, y) => y.createdAt - x.createdAt)
  const copy = async () => {
    const st = getState().kv.settings
    const parts = [arabic(s, a), ...(['ms', 'en'] as const).filter((id) => (id === 'ms' ? st.showMs : st.showEn)).map((id) => translationSync(id, s, a) && `${translationSync(id, s, a)} (${TRANSLATIONS[id].short})`), `[${ref(s, a)}]`]
    try { await navigator.clipboard.writeText(parts.filter(Boolean).join('\n\n')); toast(t('Ayat disalin', 'Ayah copied')) } catch { toast(t('Pelayar tidak membenarkan salinan', 'The browser did not allow copying')) }
  }
  const stopped = cp?.s === s && cp.a === a
  return <Sheet title={ref(s, a)}>
    <div className="acts">
      <button className="main" onClick={() => openOverlay({ t: 'entry', s, a })}><Feather />{t('Tulis tadabbur', 'Write reflection')}</button>
      <button onClick={() => openOverlay({ t: 'note', s, a })}><StickyNote />{t('Nota lekat', 'Sticky note')}</button>
      <button onClick={() => openOverlay({ t: 'words', s, a })}><Languages />{t('Makna perkataan', 'Word meanings')}</button>
      <button aria-pressed={!!sv?.bookmark} onClick={() => patchSaved(s, a, { bookmark: !sv?.bookmark })}><Bookmark />{sv?.bookmark ? t('Ditanda', 'Bookmarked') : t('Tanda', 'Bookmark')}</button>
      <button aria-pressed={!!sv?.fav} onClick={() => patchSaved(s, a, { fav: !sv?.fav })}><Heart />{t('Kegemaran', 'Favourite')}</button>
      <button aria-pressed={!!sv?.collections.length} onClick={() => openOverlay({ t: 'collections', s, a })}><FolderPlus />{t('Koleksi', 'Collections')}</button>
      <button aria-pressed={stopped} onClick={() => { setCheckpoint(s, a); closeOverlay() }}><Ribbon on={stopped} />{t('Tempat berhenti', 'Stopping point')}</button>
      <button onClick={() => void copy()}><Copy />{t('Salin ayat', 'Copy ayah')}</button>
    </div>
    {(notes.length > 0 || entries.length > 0) && <div className="attached">{entries.map((e) => <EntryCard key={e.id} e={e} compact />)}{notes.map((n) => <NoteCard key={n.id} n={n} />)}</div>}
  </Sheet>
}

/* ---------- word by word ---------- */
function WordSheet({ o }: { o: Extract<Overlay, { t: 'words' }> }) {
  const { s, a } = o
  const [list, setList] = useState<Word[] | null>(null), [err, setErr] = useState(false), [i, setI] = useState(-1), [grammar, setGrammar] = useState(true)
  const strip = useRef<HTMLDivElement>(null)
  const load = () => { setErr(false); loadWords(s).then((all) => { const l = all[a - 1]; setList(l); setI(o.w === undefined ? 0 : entryAt(l, o.w)) }, () => setErr(true)) }
  useEffect(load, [])
  useEffect(() => { strip.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [i])
  const forms = useMemo(() => (list ? wordForms(s, a, list) : []), [list])
  const w = list?.[i]
  const segs = w?.[3].map(parseSegment) ?? []
  const root = segs.find((x) => x.root)?.root, lemma = segs.find((x) => x.lemma && !x.affix)?.lemma
  return <Sheet title={t('Makna perkataan', 'Word meaning')} actions={<button className="link" onClick={() => openOverlay({ t: 'ayah', s, a })}>{s}:{a}</button>}>
    {err && <div className="empty"><h3>{t('Data perkataan belum dimuat turun', 'Word data not downloaded yet')}</h3><button className="btn" onClick={load}>{t('Cuba lagi', 'Try again')}</button></div>}
    {list && <div className="strip" dir="rtl" lang="ar" ref={strip}>{list.map((x, k) => <button key={k} aria-pressed={k === i} onClick={() => setI(k)}><span>{forms[k]}</span><small dir="ltr" lang="en">{x[1]}</small></button>)}</div>}
    {w && <div className="word" aria-live="polite">
      <div className="word-nav"><button className="icon" disabled={i >= list!.length - 1} onClick={() => setI(i + 1)} aria-label={t('Perkataan seterusnya', 'Next word')}><ChevronLeft /></button><p className="ar" lang="ar" dir="rtl">{forms[i]}</p><button className="icon" disabled={i <= 0} onClick={() => setI(i - 1)} aria-label={t('Perkataan sebelumnya', 'Previous word')}><ChevronRight /></button></div>
      <p className="meaning" lang="en">{w[1]}</p>
      <p className="quiet">{t('Maksud perkataan dalam bahasa Inggeris (Quran.com). Data perkataan bahasa Melayu yang disahkan belum tersedia.', 'Word meaning in English (Quran.com).')}</p>
      <dl>{w[2] && <><dt>{t('Transliterasi', 'Transliteration')}</dt><dd lang="ar-Latn">{w[2]}</dd></>}
        {root && <><dt>{t('Akar kata', 'Root')}</dt><dd lang="ar" dir="rtl" className="arabic-ui">{[...root].join(' ')}</dd></>}
        {lemma && <><dt>{t('Bentuk kamus', 'Dictionary form')}</dt><dd lang="ar" dir="rtl" className="arabic-ui">{lemma}</dd></>}</dl>
      <details open={grammar} onToggle={(e) => setGrammar(e.currentTarget.open)}><summary>{t('Maklumat nahu', 'Grammar')}</summary>
        <ul className="segs">{segs.map((x, k) => <li key={k}><span lang="ar" dir="rtl" className="arabic-ui">{x.form}</span><div><b>{t(...x.kind)}</b>{x.features.length > 0 && <small>{x.features.map((f) => t(...f)).join(', ')}</small>}</div></li>)}</ul>
        <p className="quiet">{t('Analisis linguistik daripada Quranic Arabic Corpus, bukan terjemahan atau tafsir.', 'Linguistic analysis from the Quranic Arabic Corpus, not a translation or tafsir.')}</p></details>
    </div>}
    <div className="row end"><button className="btn" onClick={() => openOverlay({ t: 'entry', s, a })}><Feather />{t('Tulis tadabbur', 'Write reflection')}</button></div>
  </Sheet>
}

/* ---------- shared editor parts ---------- */
function RefPicker({ s, a, set }: { s: number; a: number; set: (s: number, a: number) => void }) {
  return <div className="refpick"><select id="ref-s" value={s} onChange={(e) => set(+e.target.value, 1)} aria-label="Surah">{surahs.map((x) => <option key={x.n} value={x.n}>{x.n}. {x.name}</option>)}</select>
    <select id="ref-a" value={a} onChange={(e) => set(s, +e.target.value)} aria-label={t('Ayat', 'Ayah')}>{Array.from({ length: surah(s).count }, (_, i) => <option key={i} value={i + 1}>{t('Ayat', 'Ayah')} {i + 1}</option>)}</select></div>
}
function LabelPicker({ value, set }: { value: string[]; set: (v: string[]) => void }) {
  const labels = useStore((x) => x.labels)
  const [name, setName] = useState('')
  const all = Object.values(labels).sort((x, y) => x.name.localeCompare(y.name))
  const add = () => {
    const n = name.trim(); if (!n) return
    const same = all.find((l) => l.name.toLowerCase() === n.toLowerCase()), now = Date.now()
    const id = same?.id ?? uid()
    if (!same) put('labels', { id, name: n, color: LABEL_COLORS[all.length % LABEL_COLORS.length], createdAt: now, updatedAt: now })
    if (!value.includes(id)) set([...value, id]); setName('')
  }
  return <fieldset className="labelpick"><legend>Label</legend><div className="chips">{all.map((l) => <LabelChip key={l.id} l={l} on={value.includes(l.id)} onClick={() => set(value.includes(l.id) ? value.filter((x) => x !== l.id) : [...value, l.id])} />)}</div>
    <div className="inline-form"><input id="new-label" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} placeholder={t('Label baharu', 'New label')} aria-label={t('Label baharu', 'New label')} /><button type="button" className="btn" disabled={!name.trim()} onClick={add}><Plus />{t('Tambah', 'Add')}</button></div></fieldset>
}
/** Textarea that grows with what is written. */
function Grow({ id, value, set, label, placeholder, focus, cls }: { id: string; value: string; set: (v: string) => void; label: string; placeholder?: string; focus?: boolean; cls?: string }) {
  const el = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { const x = el.current!; x.style.height = 'auto'; x.style.height = x.scrollHeight + 2 + 'px' }, [value])
  return <textarea id={id} ref={el} className={cls} value={value} onChange={(e) => set(e.target.value)} aria-label={label} placeholder={placeholder} autoFocus={focus} rows={1} />
}
const Status = ({ on }: { on: boolean }) => { const x = useStore((s) => s.saving); return <span className="status" role="status">{!on ? '' : x === 'error' ? t('Gagal disimpan', 'Not saved') : x === 'saving' ? t('Menyimpan…', 'Saving…') : t('Disimpan', 'Saved')}</span> }
const localInput = (n: number) => { const d = new Date(n - new Date(n).getTimezoneOffset() * 60_000); return d.toISOString().slice(0, 16) }

/* ---------- diary entry ---------- */
function EntrySheet({ o }: { o: Extract<Overlay, { t: 'entry' }> }) {
  const [e, setE] = useState<Entry>(() => {
    const now = Date.now(), old = o.id ? getState().entries[o.id] : undefined
    return old ?? { id: o.id ?? uid(), s: o.s ?? 1, a: o.a ?? 1, title: '', text: '', insight: '', action: '', labels: [], fav: false, createdAt: now, updatedAt: now }
  })
  const saved = useStore((x) => !!x.entries[e.id])
  const [isNew] = useState(!saved)
  const [open, setOpen] = useState({ insight: !!e.insight, action: !!e.action, labels: false, ref: isNew && o.s === undefined })
  const change = (p: Partial<Entry>) => {
    const n = { ...e, ...p, updatedAt: Date.now() }
    setE(n)
    const written = !!(n.text.trim() || n.title.trim() || n.insight.trim() || n.action.trim())
    if (written || saved) {
      put('entries', n)
      if (!saved) requestPersistence()
    }
  }
  const del = async () => { if (await confirmAsk(t('Padam catatan ini?', 'Delete this entry?'), t('Catatan yang dipadam tidak boleh dikembalikan.', 'A deleted entry cannot be brought back.'), t('Padam', 'Delete'))) { remove('entries', e.id); closeOverlay(); toast(t('Catatan dipadam', 'Entry deleted')) } }
  return <Sheet beside tall title={t('Catatan tadabbur', 'Reflection')} actions={<><Status on={saved} />
    <button className={`icon${e.fav ? ' on' : ''}`} aria-pressed={e.fav} onClick={() => change({ fav: !e.fav })} aria-label={t('Kegemaran', 'Favourite')}><Star /></button>
    {saved && <button className="icon" onClick={() => void del()} aria-label={t('Padam catatan', 'Delete entry')}><Trash2 /></button>}</>}>
    <div className="quote"><button className="reflink" aria-expanded={open.ref} onClick={() => setOpen({ ...open, ref: !open.ref })}>{ref(e.s, e.a)}</button>
      {open.ref && <RefPicker s={e.s} a={e.a} set={(s, a) => change({ s, a })} />}<ArabicLine s={e.s} a={e.a} clamp /><Translation s={e.s} a={e.a} clamp /></div>
    <div className="paper">
      <input id="entry-title" className="title-input" value={e.title} onChange={(x) => change({ title: x.target.value })} placeholder={t('Tajuk (pilihan)', 'Title (optional)')} aria-label={t('Tajuk', 'Title')} />
      <Grow id="entry-text" cls="ruled" value={e.text} set={(text) => change({ text })} focus={isNew} label={t('Catatan', 'Reflection')} placeholder={t('Apa yang ayat ini sampaikan kepada saya hari ini…', 'What this ayah says to me today…')} />
      {open.insight && <label className="opt" htmlFor="entry-insight"><span>{t('Inti pati', 'Key insight')}</span><Grow id="entry-insight" value={e.insight} set={(insight) => change({ insight })} label={t('Inti pati', 'Key insight')} /></label>}
      {open.action && <label className="opt" htmlFor="entry-action"><span>{t('Amalan yang ingin dibuat', 'What I will do')}</span><Grow id="entry-action" value={e.action} set={(action) => change({ action })} label={t('Amalan', 'Practical action')} /></label>}
    </div>
    {!open.labels && e.labels.length > 0 && <div className="chips">{e.labels.map((l) => getState().labels[l]).filter((x): x is Label => !!x).map((l) => <LabelChip key={l.id} l={l} on onClick={() => setOpen({ ...open, labels: true })} />)}</div>}
    {open.labels && <LabelPicker value={e.labels} set={(labels) => change({ labels })} />}
    <div className="row wrap adders">
      {!open.labels && <button className="chip plain" onClick={() => setOpen({ ...open, labels: true })}><Plus />Label</button>}
      {!open.insight && <button className="chip plain" onClick={() => setOpen({ ...open, insight: true })}><Plus />{t('Inti pati', 'Key insight')}</button>}
      {!open.action && <button className="chip plain" onClick={() => setOpen({ ...open, action: true })}><Plus />{t('Amalan', 'Action')}</button>}
    </div>
    <div className="row wrap foot"><label className="when" htmlFor="entry-when">{t('Tarikh', 'Date')} <input id="entry-when" type="datetime-local" value={localInput(e.createdAt)} onChange={(x) => { const v = new Date(x.target.value).getTime(); if (Number.isFinite(v)) change({ createdAt: v }) }} /></label>
      <button className="btn primary" onClick={closeOverlay}>{t('Selesai', 'Done')}</button></div>
    <p className="quiet">{t('Catatan peribadi, bukan tafsir. Disimpan sendiri semasa anda menulis.', 'A personal reflection, not tafsir. It saves itself as you write.')}</p>
  </Sheet>
}

/* ---------- sticky note ---------- */
const COLOR_NAMES = (): Record<Note['color'], string> => ({ cream: t('Krim', 'Cream'), sage: t('Hijau lembut', 'Sage'), blue: t('Biru lembut', 'Soft blue'), yellow: t('Kuning redup', 'Muted yellow'), grey: t('Kelabu muda', 'Light grey') })
function NoteSheet({ o }: { o: Extract<Overlay, { t: 'note' }> }) {
  const [n, setN] = useState<Note>(() => {
    const now = Date.now(), old = o.id ? getState().notes[o.id] : undefined
    return old ?? { id: o.id ?? uid(), s: o.s ?? 1, a: o.a ?? 1, text: '', color: 'cream', pinned: false, labels: [], createdAt: now, updatedAt: now }
  })
  const saved = useStore((x) => !!x.notes[n.id])
  const [isNew] = useState(!saved)
  const [open, setOpen] = useState({ labels: false, ref: isNew && o.s === undefined })
  const change = (p: Partial<Note>) => {
    const x = { ...n, ...p, updatedAt: Date.now() }
    setN(x)
    if (x.text.trim() || saved) { put('notes', x); if (!saved) requestPersistence() }
  }
  const del = async () => { if (await confirmAsk(t('Padam nota ini?', 'Delete this note?'), t('Nota yang dipadam tidak boleh dikembalikan.', 'A deleted note cannot be brought back.'), t('Padam', 'Delete'))) { remove('notes', n.id); closeOverlay(); toast(t('Nota dipadam', 'Note deleted')) } }
  return <Sheet beside title={t('Nota lekat', 'Sticky note')} actions={<><Status on={saved} />
    <button className={`icon${n.pinned ? ' on' : ''}`} aria-pressed={n.pinned} onClick={() => change({ pinned: !n.pinned })} aria-label={t('Semat nota', 'Pin note')}><Pin /></button>
    {saved && <button className="icon" onClick={() => void del()} aria-label={t('Padam nota', 'Delete note')}><Trash2 /></button>}</>}>
    <button className="reflink" aria-expanded={open.ref} onClick={() => setOpen({ ...open, ref: !open.ref })}>{ref(n.s, n.a)}</button>
    {open.ref && <RefPicker s={n.s} a={n.a} set={(s, a) => change({ s, a })} />}
    <div className="sticky edit" data-c={n.color}><Grow id="note-text" value={n.text} set={(text) => change({ text })} focus={isNew} label={t('Nota', 'Note')} placeholder={t('Nota ringkas…', 'A short note…')} /></div>
    <div className="swatches" role="group" aria-label={t('Warna nota', 'Note colour')}>{NOTE_COLORS.map((c) => <button key={c} data-c={c} aria-pressed={n.color === c} aria-label={COLOR_NAMES()[c]} onClick={() => change({ color: c })} />)}</div>
    {open.labels ? <LabelPicker value={n.labels} set={(labels) => change({ labels })} /> : <div className="row wrap adders">{n.labels.map((l) => getState().labels[l]).filter((x): x is Label => !!x).map((l) => <LabelChip key={l.id} l={l} on onClick={() => setOpen({ ...open, labels: true })} />)}<button className="chip plain" onClick={() => setOpen({ ...open, labels: true })}><Plus />Label</button></div>}
    <div className="row end"><button className="btn primary" onClick={closeOverlay}>{t('Selesai', 'Done')}</button></div>
  </Sheet>
}

/* ---------- label ---------- */
function LabelSheet({ id }: { id?: string }) {
  const labels = useStore((x) => x.labels)
  const old = id ? labels[id] : undefined
  const [name, setName] = useState(old?.name ?? ''), [color, setColor] = useState<LabelColor>(old?.color ?? 'moss')
  const clash = Object.values(labels).some((l) => l.id !== id && l.name.toLowerCase() === name.trim().toLowerCase())
  const save = () => { const now = Date.now(); put('labels', { ...(old ?? { id: uid(), createdAt: now }), name: name.trim(), color, updatedAt: now }); closeOverlay() }
  const del = async () => { if (old && await confirmAsk(t(`Padam label “${old.name}”?`, `Delete the label “${old.name}”?`), t('Catatan dan nota kekal; hanya label ini dibuang daripadanya.', 'Entries and notes stay; only this label is taken off them.'), t('Padam', 'Delete'))) { deleteLabel(old.id); closeOverlay() } }
  return <Sheet title={old ? t('Sunting label', 'Edit label') : t('Label baharu', 'New label')}><form onSubmit={(e) => { e.preventDefault(); if (name.trim() && !clash) save() }}>
    <input id="label-name" className="box" value={name} maxLength={60} autoFocus={!old} onChange={(e) => setName(e.target.value)} placeholder={t('Nama label', 'Label name')} aria-label={t('Nama label', 'Label name')} />
    {clash && <p className="issue" role="alert">{t('Label dengan nama ini sudah ada.', 'A label with this name already exists.')}</p>}
    <div className="swatches" role="group" aria-label={t('Warna label', 'Label colour')}>{LABEL_COLORS.map((c, i) => <button type="button" key={c} className="lab" data-c={c} aria-pressed={c === color} aria-label={`${t('Warna', 'Colour')} ${i + 1}`} onClick={() => setColor(c)} />)}</div>
    <div className="row end">{old && <button type="button" className="btn danger" onClick={() => void del()}>{t('Padam', 'Delete')}</button>}<button className="btn primary" disabled={!name.trim() || clash}>{t('Simpan', 'Save')}</button></div></form></Sheet>
}

/* ---------- collections ---------- */
function CollectionSheet({ s, a }: { s: number; a: number }) {
  const cols = useStore((x) => x.collections), sv = useStore((x) => x.saved[`${s}:${a}`])
  const [name, setName] = useState('')
  const inn = sv?.collections ?? []
  const toggle = (id: string) => patchSaved(s, a, { collections: inn.includes(id) ? inn.filter((x) => x !== id) : [...inn, id] })
  return <Sheet title={`${t('Koleksi untuk', 'Collections for')} ${s}:${a}`}>
    {Object.values(cols).sort((x, y) => x.name.localeCompare(y.name)).map((c) => <Switch key={c.id} on={inn.includes(c.id)} set={() => toggle(c.id)}>{c.name}</Switch>)}
    <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; const now = Date.now(), id = uid(); put('collections', { id, name: name.trim(), createdAt: now, updatedAt: now }); toggle(id); setName('') }}>
      <input id="new-col" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={t('Koleksi baharu', 'New collection')} aria-label={t('Koleksi baharu', 'New collection')} /><button className="btn" disabled={!name.trim()}><Plus />{t('Cipta', 'Create')}</button></form>
    <div className="row end"><button className="btn primary" onClick={closeOverlay}>{t('Selesai', 'Done')}</button></div></Sheet>
}

/* ---------- go to + display ---------- */
function GotoSheet() {
  const m = /^quran-(\d+)-(\d+)/.exec(useLoc().hash)
  const [p, setP] = useState({ s: m ? +m[1] : 1, a: m ? +m[2] : 1 })
  return <Sheet title={t('Pergi ke ayat', 'Go to ayah')}><form onSubmit={(e) => { e.preventDefault(); goAyah(p.s, p.a) }}><RefPicker s={p.s} a={p.a} set={(s, a) => setP({ s, a })} /><button className="btn primary wide">{t('Pergi', 'Go')}</button></form>
    <h3>Juz</h3><div className="juzgrid">{Array.from({ length: 30 }, (_, i) => i + 1).map((j) => <button key={j} onClick={() => { const x = juzStart(j); goAyah(x.s, x.a) }}>{j}</button>)}</div></Sheet>
}
export function DisplayControls() {
  const s = useStore((x) => x.kv.settings)
  return <div className="display">
    <Tabs label={t('Mod bacaan', 'Reading mode')} value={s.mode} onChange={(mode) => setSettings({ mode })} items={[['ayah', t('Ayat demi ayat', 'Ayah by ayah')], ['mushaf', t('Bacaan berterusan', 'Continuous')]]} />
    <p className="ar sample" lang="ar" dir="rtl">{arabic(1, 1)}</p>
    <Range value={s.arabicSize} min={22} max={60} set={(arabicSize) => setSettings({ arabicSize })}>{t('Saiz teks Arab', 'Arabic size')}</Range>
    <Range value={s.textSize} min={14} max={28} set={(textSize) => setSettings({ textSize })}>{t('Saiz terjemahan', 'Translation size')}</Range>
    <Switch on={s.showMs} set={(showMs) => setSettings({ showMs })}>{t('Terjemahan Melayu (Basmeih)', 'Malay translation (Basmeih)')}</Switch>
    <Switch on={s.showEn} set={(showEn) => setSettings({ showEn })}>{t('Terjemahan Inggeris (Saheeh International)', 'English translation (Saheeh International)')}</Switch>
    {s.mode === 'mushaf' && <p className="quiet">{t('Terjemahan dan nota dipaparkan dalam mod “Ayat demi ayat”.', 'Translations and notes appear in “Ayah by ayah” mode.')}</p>}
  </div>
}
