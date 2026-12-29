import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { closeOverlay } from '../lib/nav'
import { t } from '../lib/i18n'
import { useStore } from '../lib/store'
import type { Label } from '../lib/types'

/* ---------- toast + confirm ---------- */
interface Ask { title: string; body: string; yes: string; resolve: (v: boolean) => void }
let ui: { toast: { text: string; undo?: () => void } | null; ask: Ask | null } = { toast: null, ask: null }
const subs = new Set<() => void>()
const set = (p: Partial<typeof ui>) => { ui = { ...ui, ...p }; subs.forEach((f) => f()) }
let timer = 0
export function toast(text: string, undo?: () => void) {
  clearTimeout(timer); set({ toast: { text, undo } }); timer = window.setTimeout(() => set({ toast: null }), undo ? 6000 : 2600)
}
export const confirmAsk = (title: string, body: string, yes: string) => new Promise<boolean>((resolve) => set({ ask: { title, body, yes, resolve } }))

export function Feedback() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => ui)
  const dlg = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (s.ask && !dlg.current?.open) dlg.current?.showModal() }, [s.ask])
  const done = (v: boolean) => { const a = s.ask; dlg.current?.close(); set({ ask: null }); a?.resolve(v) }
  return <>
    <div className="toast-wrap" role="status">{s.toast && <div className="toast">{s.toast.text}{s.toast.undo && <button onClick={() => { s.toast?.undo?.(); set({ toast: null }) }}>{t('Batal', 'Undo')}</button>}</div>}</div>
    {s.ask && <dialog ref={dlg} className="ask" onCancel={(e) => { e.preventDefault(); done(false) }} aria-labelledby="ask-t">
      <h2 id="ask-t">{s.ask.title}</h2><p>{s.ask.body}</p>
      <div className="row end"><button className="btn" autoFocus onClick={() => done(false)}>{t('Batal', 'Cancel')}</button><button className="btn danger" onClick={() => done(true)}>{s.ask.yes}</button></div>
    </dialog>}
  </>
}

/* ---------- sheet ---------- */
/** Bottom sheet on phones, side panel on wide screens. `beside` leaves the page usable on wide screens. */
export function Sheet({ title, children, beside, tall, actions }: { title: ReactNode; children: ReactNode; beside?: boolean; tall?: boolean; actions?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    if (!box.current?.contains(before)) box.current?.focus({ preventScroll: true })
    const modal = () => !(beside && matchMedia('(min-width: 1000px)').matches)
    if (modal()) document.documentElement.classList.add('locked')
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') { e.preventDefault(); closeOverlay() }
      if (e.key === 'Tab' && modal()) {
        const f = [...box.current!.querySelectorAll<HTMLElement>('button,input,textarea,select,a[href]')].filter((x) => x.offsetParent && !(x as HTMLButtonElement).disabled)
        if (!f.length) return
        const first = f[0], last = f[f.length - 1], cur = document.activeElement
        if (e.shiftKey && (cur === first || cur === box.current)) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus() }
      }
    }
    const vv = window.visualViewport
    const kb = () => box.current?.style.setProperty('--kb', `${Math.max(0, innerHeight - (vv ? vv.height + vv.offsetTop : innerHeight))}px`)
    kb(); vv?.addEventListener('resize', kb); vv?.addEventListener('scroll', kb)
    addEventListener('keydown', key)
    return () => {
      document.documentElement.classList.remove('locked'); removeEventListener('keydown', key)
      vv?.removeEventListener('resize', kb); vv?.removeEventListener('scroll', kb)
      // Not when another sheet has just taken this one's place: it already holds the cursor.
      if (before?.isConnected && !document.querySelector('.sheet')) before.focus({ preventScroll: true })
    }
  }, [beside])
  return <div className={`sheet-wrap${beside ? ' beside' : ''}`}>
    <div className="backdrop" onClick={closeOverlay} />
    <div ref={box} className={`sheet${tall ? ' tall' : ''}`} role="dialog" aria-modal={!beside} aria-label={typeof title === 'string' ? title : undefined} tabIndex={-1}>
      <header><h2>{title}</h2>{actions}<button className="icon" onClick={closeOverlay} aria-label={t('Tutup', 'Close')}><X /></button></header>
      <div className="sheet-body">{children}</div>
    </div>
  </div>
}

/* ---------- small pieces ---------- */
export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: [T, string][]; label: string }) {
  return <div className="tabs" role="group" aria-label={label}>{items.map(([v, n]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{n}</button>)}</div>
}
export const Switch = ({ on, set: s, children }: { on: boolean; set: (v: boolean) => void; children: ReactNode }) =>
  <label className="switch"><span>{children}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => s(e.target.checked)} /></label>
export const Range = ({ value, set: s, min, max, children }: { value: number; set: (v: number) => void; min: number; max: number; children: ReactNode }) =>
  <label className="range"><span>{children}</span><input type="range" min={min} max={max} value={value} onChange={(e) => s(+e.target.value)} /><output>{value}</output></label>
export const LabelChip = ({ l, on, onClick }: { l: Label; on?: boolean; onClick?: () => void }) =>
  onClick ? <button type="button" className="chip" data-c={l.color} aria-pressed={!!on} onClick={onClick}><i />{l.name}</button> : <span className="chip" data-c={l.color}><i />{l.name}</span>
export function LabelChips({ ids }: { ids: string[] }) {
  const all = useStore((s) => s.labels)
  const l = ids.map((i) => all[i]).filter(Boolean)
  return l.length ? <div className="chips">{l.map((x) => <LabelChip key={x.id} l={x} />)}</div> : null
}
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><h3>{title}</h3>{children}</div>
/** A list that starts short and grows on request. */
export function More<T>({ items, step = 40, render }: { items: T[]; step?: number; render: (x: T) => ReactNode }) {
  const [n, setN] = useState(step)
  return <>{items.slice(0, n).map(render)}{items.length > n && <button className="btn wide" onClick={() => setN(n + step)}>{t('Tunjuk lagi', 'Show more')} ({items.length - n})</button>}</>
}
