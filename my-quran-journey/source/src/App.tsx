import { useEffect } from 'react'
import { BookOpen, Bookmark, Feather, House, Settings as Cog } from 'lucide-react'
import { go, savedScroll, useLoc } from './lib/nav'
import { useStore } from './lib/store'
import { t } from './lib/i18n'
import { applyUpdate, useOffline } from './lib/offline'
import { valid } from './lib/quran'
import { Feedback } from './ui/base'
import { Overlays } from './ui/overlays'
import { Home } from './views/Home'
import { QuranIndex } from './views/QuranIndex'
import { Reader } from './views/Reader'
import { Diary } from './views/Diary'
import { Saved } from './views/Saved'
import { Settings, Sources } from './views/Settings'
import { Search } from './views/Search'
import { History } from './views/History'
import { PrintView } from './views/Print'

function Page() {
  const { hash, tick, resume } = useLoc()
  const [page, ...rest] = hash.split('-')
  const isReader = page === 'quran' && valid(+rest[0], +rest[1])
  useEffect(() => { if (!isReader) scrollTo(0, resume ? savedScroll(hash) : 0) }, [tick])
  if (isReader) return <Reader s={+rest[0]} a={+rest[1]} tick={tick} />
  switch (page) {
    case 'quran': return <QuranIndex />
    case 'diari': return <Diary tab={rest[0]} arg={rest[1]} />
    case 'simpanan': return <Saved tab={rest[0]} arg={rest[1]} />
    case 'tetapan': return rest[0] === 'sumber' ? <Sources /> : <Settings />
    case 'cari': return <Search />
    case 'sejarah': return <History />
    case 'cetak': return <PrintView />
    default: return <Home />
  }
}

export function App() {
  const { hash } = useLoc()
  const st = useStore((s) => s.kv.settings)
  const saving = useStore((s) => s.saving), persistent = useStore((s) => s.persistent)
  const { update } = useOffline()
  useEffect(() => {
    const r = document.documentElement
    r.lang = st.lang
    // The class is separate from data-theme, which a host page may set for its own light/dark choice.
    if (st.theme === 'auto') delete r.dataset.mode; else r.dataset.mode = st.theme
    r.style.setProperty('--ar', `${st.arabicSize}px`); r.style.setProperty('--tr', `${st.textSize}px`)
  }, [st])
  const page = hash.split('-')[0]
  const nav: [string, string, typeof House, string[]][] = [
    ['home', t('Utama', 'Home'), House, ['home', 'cari', 'sejarah']], ['quran', 'Quran', BookOpen, ['quran']],
    ['diari', t('Diari', 'Diary'), Feather, ['diari', 'cetak']], ['simpanan', t('Simpanan', 'Saved'), Bookmark, ['simpanan']], ['tetapan', t('Tetapan', 'Settings'), Cog, ['tetapan']],
  ]
  return <>
    <nav className="nav" aria-label={t('Navigasi utama', 'Main navigation')}>
      {nav.map(([h, name, I, own]) => <a key={h} href={'#' + h} aria-current={own.includes(page) ? 'page' : undefined} onClick={(e) => { e.preventDefault(); go(h) }}><I /><span>{name}</span></a>)}
    </nav>
    <main key={st.lang}>
      {(!persistent || saving === 'error') && <div className="alert" role="alert">{persistent
        ? t('Perubahan terakhir belum dapat disimpan. Jangan tutup aplikasi; eksport sandaran di Tetapan.', 'The last change could not be saved. Keep the app open and export a backup in Settings.')
        : t('Pelayar ini tidak membenarkan simpanan. Catatan akan hilang apabila halaman ditutup.', 'This browser does not allow storage. Notes will be lost when the page closes.')}</div>}
      {update && <div className="alert calm">{t('Versi baharu sudah sedia.', 'A new version is ready.')} <button className="btn" onClick={applyUpdate}>{t('Kemas kini', 'Update')}</button></div>}
      <Page />
    </main>
    <Overlays />
    <Feedback />
  </>
}
