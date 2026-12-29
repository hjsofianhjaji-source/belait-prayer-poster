import { Fragment, memo, useEffect, useState } from 'react'
import { Pin, Star } from 'lucide-react'
import { arabic, ayahEnd, isWordToken, loadTranslation, ref, translationReady, translationSync, type TransId } from '../lib/quran'
import { MS_ISSUES } from '../lib/knownIssues'
import { goAyah, openOverlay } from '../lib/nav'
import { fmtAgo, fmtTime, t } from '../lib/i18n'
import { useStore } from '../lib/store'
import type { Entry, Note } from '../lib/types'
import { LabelChips } from './base'

/** The ayah exactly as in the dataset; each written word is its own span so it can be tapped. */
export const ArabicWords = memo(function ArabicWords({ s, a, tap }: { s: number; a: number; tap?: boolean }) {
  let w = 0
  return <>{arabic(s, a).split(' ').map((tok, i) => <Fragment key={i}>{i > 0 && ' '}{tap && isWordToken(tok) ? <span className="w" data-w={w++}>{tok}</span> : tok}</Fragment>)}</>
})
/** `clamp` shows an excerpt of a long ayah. It only ever stops between words, never inside one. */
export function ArabicLine({ s, a, clamp }: { s: number; a: number; clamp?: boolean }) {
  const toks = arabic(s, a).split(' ')
  const cut = clamp && toks.length > 16
  return <p className="ar line" lang="ar" dir="rtl">{cut ? toks.slice(0, 12).join(' ') : toks.join(' ')}{' '}{cut && <span className="end">… </span>}<span className="end">{ayahEnd(a)}</span></p>
}

export function useTranslation(id: TransId, on = true) {
  const [st, set] = useState<'ready' | 'loading' | 'error'>(translationReady(id) ? 'ready' : 'loading')
  useEffect(() => { let live = true; if (on && !translationReady(id)) loadTranslation(id).then(() => live && set('ready'), () => live && set('error')); return () => { live = false } }, [id, on])
  return on && translationReady(id) ? 'ready' : st
}
export function MsIssue({ s, a }: { s: number; a: number }) {
  const x = MS_ISSUES[`${s}:${a}`]
  return x ? <p className="issue">{t('Catatan salinan sumber: ', 'Note on the source copy: ')}{t(...x.note)}</p> : null
}
/** The translation the reader has chosen to see (Malay unless only English is on). */
export function Translation({ s, a, clamp }: { s: number; a: number; clamp?: boolean }) {
  const { showMs, showEn } = useStore((x) => x.kv.settings)
  const id: TransId = !showMs && showEn ? 'en' : 'ms'
  const st = useTranslation(id)
  return <p className={`tr${clamp ? ' clamp' : ''}`} lang={id}>{st === 'ready' ? translationSync(id, s, a) : st === 'error' ? t('Terjemahan belum dimuat turun.', 'Translation not downloaded yet.') : '…'}</p>
}

export const NoteCard = ({ n, showRef }: { n: Note; showRef?: boolean }) =>
  <div className="sticky" data-c={n.color}>
    <button className="cover" onClick={() => openOverlay({ t: 'note', id: n.id })} aria-label={t('Sunting nota', 'Edit note')} />
    {showRef && <button className="reflink" onClick={() => goAyah(n.s, n.a)}>{ref(n.s, n.a)}</button>}
    {n.pinned && <Pin className="pin" aria-label={t('Disemat', 'Pinned')} />}
    <p>{n.text}</p><LabelChips ids={n.labels} />
  </div>

export const EntryCard = ({ e, compact }: { e: Entry; compact?: boolean }) =>
  <article className="entry">
    <button className="cover" onClick={() => openOverlay({ t: 'entry', id: e.id })} aria-label={t('Buka catatan', 'Open entry')} />
    <div className="meta"><time dateTime={new Date(e.createdAt).toISOString()}>{compact ? fmtAgo(e.createdAt) : fmtTime(e.createdAt)}</time>
      <button className="reflink" onClick={() => goAyah(e.s, e.a)}>{ref(e.s, e.a)}</button>{e.fav && <Star className="fill" aria-label={t('Kegemaran', 'Favourite')} />}</div>
    {e.title && <h3>{e.title}</h3>}
    <p className="text">{e.text || <em>{t('Belum ada catatan', 'No note yet')}</em>}</p>
    {!compact && e.insight && <p className="extra"><b>{t('Inti pati', 'Key insight')}</b> {e.insight}</p>}
    {!compact && e.action && <p className="extra"><b>{t('Amalan', 'Action')}</b> {e.action}</p>}
    <LabelChips ids={e.labels} />
  </article>

