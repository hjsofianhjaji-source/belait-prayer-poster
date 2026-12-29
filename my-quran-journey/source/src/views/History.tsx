import { goAyah } from '../lib/nav'
import { surah } from '../lib/quran'
import { useStore } from '../lib/store'
import { dayKey, fmtAgo, fmtDate, fmtTime, t } from '../lib/i18n'
import type { Session } from '../lib/types'
import { Empty, More } from '../ui/base'

export const SessionRow = ({ x, when }: { x: Session; when?: boolean }) =>
  <button className="session" onClick={() => goAyah(x.s, x.to)}><b>{surah(x.s).name}</b><span>{x.from === x.to ? `${t('Ayat', 'Ayah')} ${x.to}` : `${t('Ayat', 'Ayahs')} ${x.from}–${x.to}`}</span><time>{when ? fmtAgo(x.updatedAt) : fmtTime(x.updatedAt)}</time></button>

export function History() {
  const all = useStore((s) => s.sessions)
  const days = Object.entries(group(Object.values(all)))
  return <div className="page"><header className="head"><h1>{t('Sejarah bacaan', 'Reading history')}</h1></header>
    {days.length ? <More items={days} step={30} render={([d, list]) => <section key={d} className="day"><h2>{fmtDate(list[0].updatedAt)}</h2>{list.map((x) => <SessionRow key={x.id} x={x} />)}</section>} />
      : <Empty title={t('Belum ada sejarah', 'No history yet')}><p>{t('Bacaan anda akan direkodkan di sini secara automatik.', 'What you read is noted here automatically.')}</p></Empty>}
  </div>
}
function group(list: Session[]) {
  const out: Record<string, Session[]> = {}
  for (const x of list.sort((a, b) => b.updatedAt - a.updatedAt)) (out[dayKey(x.updatedAt)] ??= []).push(x)
  return out
}
