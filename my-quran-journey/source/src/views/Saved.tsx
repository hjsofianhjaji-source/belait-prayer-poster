import { useState } from 'react'
import { Folder, NotebookPen, Plus, StickyNote, Trash2 } from 'lucide-react'
import { go, goAyah, openOverlay } from '../lib/nav'
import { deleteCollection, put, uid, useStore } from '../lib/store'
import { ref } from '../lib/quran'
import { t } from '../lib/i18n'
import type { Saved as S } from '../lib/types'
import { ArabicLine, NoteCard, EntryCard, Translation } from '../ui/ayah'
import { confirmAsk, Empty, More, Tabs } from '../ui/base'

function Item({ x }: { x: S }) {
  const notesAll = useStore((s) => s.notes), entriesAll = useStore((s) => s.entries)
  const [open, setOpen] = useState(false)
  const notes = Object.values(notesAll).filter((n) => n.s === x.s && n.a === x.a), entries = Object.values(entriesAll).filter((n) => n.s === x.s && n.a === x.a)
  return <article className="saved">
    <div className="row"><button className="reflink" onClick={() => goAyah(x.s, x.a)}>{ref(x.s, x.a)}</button>
      {notes.length + entries.length > 0 && <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{notes.length > 0 && <><StickyNote />{notes.length} </>}{entries.length > 0 && <><NotebookPen />{entries.length} </>}{open ? t('Tutup', 'Hide') : t('Lihat catatan', 'View notes')}</button>}
      <button className="link" onClick={() => openOverlay({ t: 'ayah', s: x.s, a: x.a })}>{t('Pilihan', 'Options')}</button></div>
    <ArabicLine s={x.s} a={x.a} clamp /><Translation s={x.s} a={x.a} clamp />
    {open && <div className="attached">{entries.map((e) => <EntryCard key={e.id} e={e} compact />)}{notes.map((n) => <NoteCard key={n.id} n={n} />)}</div>}
  </article>
}

export function Saved({ tab = 'penanda', arg }: { tab?: string; arg?: string }) {
  const saved = useStore((s) => s.saved), cols = useStore((s) => s.collections)
  const [name, setName] = useState('')
  const all = Object.values(saved).sort((a, b) => b.updatedAt - a.updatedAt)
  const col = arg ? cols[arg] : undefined
  const list = tab === 'koleksi' ? (col ? all.filter((x) => x.collections.includes(col.id)) : []) : all.filter((x) => (tab === 'kegemaran' ? x.fav : x.bookmark))
  return <div className="page">
    <header className="head"><h1>{t('Simpanan', 'Saved')}</h1></header>
    <Tabs label={t('Jenis simpanan', 'Saved type')} value={tab} onChange={(v) => go('simpanan-' + v)} items={[['penanda', t('Penanda', 'Bookmarks')], ['kegemaran', t('Kegemaran', 'Favourites')], ['koleksi', t('Koleksi', 'Collections')]]} />
    {tab === 'koleksi' && !col && <>
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; const now = Date.now(); put('collections', { id: uid(), name: name.trim(), createdAt: now, updatedAt: now }); setName('') }}>
        <input id="col-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={t('Nama koleksi baharu', 'New collection name')} aria-label={t('Nama koleksi baharu', 'New collection name')} /><button className="btn" disabled={!name.trim()}><Plus />{t('Cipta', 'Create')}</button></form>
      <ul className="labels">{Object.values(cols).sort((a, b) => a.name.localeCompare(b.name)).map((c) => <li key={c.id}><button onClick={() => go('simpanan-koleksi-' + c.id)}><Folder /><b>{c.name}</b><span>{all.filter((x) => x.collections.includes(c.id)).length}</span></button></li>)}</ul>
      {!Object.keys(cols).length && <Empty title={t('Belum ada koleksi', 'No collections yet')}><p>{t('Kumpulkan ayat mengikut tema anda sendiri, contohnya “Doa para nabi”.', 'Group ayahs under your own themes, such as “Prayers of the prophets”.')}</p></Empty>}
    </>}
    {col && <div className="row"><input id="col-rename" className="title-input" defaultValue={col.name} key={col.id} maxLength={80} aria-label={t('Nama koleksi', 'Collection name')} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== col.name) put('collections', { ...col, name: v, updatedAt: Date.now() }); else e.target.value = col.name }} />
      <button className="icon" aria-label={t('Padam koleksi', 'Delete collection')} onClick={async () => { if (await confirmAsk(t('Padam koleksi ini?', 'Delete this collection?'), t('Ayat yang ditanda atau digemari kekal tersimpan. Ayat yang hanya berada dalam koleksi ini akan keluar daripada Simpanan.', 'Bookmarked and favourite ayahs stay saved. Ayahs that are only in this collection leave Saved.'), t('Padam', 'Delete'))) { deleteCollection(col.id); go('simpanan-koleksi') } }}><Trash2 /></button></div>}
    {(tab !== 'koleksi' || col) && (list.length ? <More items={list} step={25} render={(x) => <Item key={x.id} x={x} />} />
      : <Empty title={tab === 'kegemaran' ? t('Belum ada ayat kegemaran', 'No favourite ayahs yet') : col ? t('Koleksi ini kosong', 'This collection is empty') : t('Belum ada penanda', 'No bookmarks yet')}><p>{t('Tekan “…” pada mana-mana ayat untuk menyimpannya.', 'Tap “…” on any ayah to save it.')}</p></Empty>)}
  </div>
}
