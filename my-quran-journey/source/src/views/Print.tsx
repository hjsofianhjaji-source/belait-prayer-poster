import { useEffect } from 'react'
import { arabic, ayahEnd, ref, translationSync } from '../lib/quran'
import { fmtDate, fmtTime, t } from '../lib/i18n'
import { go } from '../lib/nav'
import { useStore, type State } from '../lib/store'
import { download } from '../lib/backup'
import { useTranslation } from '../ui/ayah'
import { Empty } from '../ui/base'

const KEY = 'mqj-print'
export const setPrintSelection = (ids: string[]) => { try { sessionStorage.setItem(KEY, JSON.stringify(ids)) } catch { /* selection simply is not remembered */ } mem = ids }
let mem: string[] = []
const selection = (): string[] => { if (mem.length) return mem; try { return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') } catch { return [] } }
const esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** One HTML body, used both for printing and for the downloadable document. */
function body(st: State) {
  const list = selection().map((i) => st.entries[i]).filter(Boolean).sort((a, b) => a.createdAt - b.createdAt)
  const en = !st.kv.settings.showMs && st.kv.settings.showEn
  const para = (x: string) => esc(x).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('')
  return { n: list.length, html: list.map((e) => `<article>
<header><span>${esc(fmtDate(e.createdAt))}, ${esc(fmtTime(e.createdAt))}</span><b>${esc(ref(e.s, e.a))}</b></header>
<p class="q" lang="ar" dir="rtl">${esc(arabic(e.s, e.a))} ${ayahEnd(e.a)}</p>
<p class="t" lang="${en ? 'en' : 'ms'}">${esc(translationSync(en ? 'en' : 'ms', e.s, e.a) ?? '')}<br><small>${en ? 'Saheeh International' : 'Tafsir Pimpinan Ar-Rahman, Abdullah Muhammad Basmeih'}</small></p>
<h3>${esc(e.title || t('Catatan peribadi', 'Personal reflection'))}</h3>${para(e.text)}
${e.insight ? `<h4>${t('Inti pati', 'Key insight')}</h4>${para(e.insight)}` : ''}${e.action ? `<h4>${t('Amalan', 'Practical action')}</h4>${para(e.action)}` : ''}
${e.labels.length ? `<p class="l">${e.labels.map((l) => esc(st.labels[l]?.name ?? '')).filter(Boolean).join(' · ')}</p>` : ''}</article>`).join('') +
`<footer>${t('Catatan di atas ialah renungan peribadi, bukan tafsir muktabar. Teks al-Quran: Tanzil Project (tanzil.net).', 'These are personal reflections, not authoritative tafsir. Quran text: Tanzil Project (tanzil.net).')}</footer>` }
}
const DOC_CSS = `body{font:16px/1.6 Georgia,serif;color:#222;max-width:42rem;margin:2rem auto;padding:0 1rem}article{border-top:1px solid #bbb;padding:1.2rem 0;break-inside:avoid-page}header{display:flex;justify-content:space-between;gap:1rem;font-size:.9rem;color:#555}.q{font:28px/2.2 "Amiri Quran","Traditional Arabic","Scheherazade New",serif;text-align:right}.t{color:#444}h3{margin:1rem 0 .3rem}h4{margin:.8rem 0 0}.l,footer{font-size:.85rem;color:#555}`

export function PrintView() {
  const st = useStore((s) => s)
  const en = !st.kv.settings.showMs && st.kv.settings.showEn
  const ready = useTranslation(en ? 'en' : 'ms')
  const { n, html } = body(st)
  useEffect(() => { document.documentElement.classList.add('printing'); return () => document.documentElement.classList.remove('printing') }, [])
  if (!n) return <div className="page"><Empty title={t('Tiada catatan dipilih', 'No entries selected')}><button className="btn" onClick={() => go('diari')}>{t('Kembali ke Diari', 'Back to Diary')}</button></Empty></div>
  return <div className="page print">
    <header className="head no-print"><h1>{t('Dokumen', 'Document')}</h1></header>
    <div className="row wrap no-print"><button className="btn primary" disabled={ready === 'loading'} onClick={() => window.print()}>{t('Cetak atau simpan PDF', 'Print or save as PDF')}</button>
      <button className="btn" disabled={ready === 'loading'} onClick={() => download(`tadabbur-${new Date().toISOString().slice(0, 10)}.html`, `<!doctype html><html lang="${st.kv.settings.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Diari Tadabbur</title><style>${DOC_CSS}</style><h1>Diari Tadabbur</h1>${html}`, 'text/html')}>{t('Muat turun fail', 'Download file')}</button></div>
    <div className="doc" dangerouslySetInnerHTML={{ __html: html /* every value above goes through esc() */ }} />
  </div>
}
