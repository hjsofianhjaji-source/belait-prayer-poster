import { getState } from './store'
/** Inline two-language text: t('Utama', 'Home'). Every screen re-renders when the language changes. */
export const t = (ms: string, en: string) => (getState().kv.settings.lang === 'en' ? en : ms)
const loc = () => t('ms-MY', 'en-GB')
export const fmtDate = (n: number) => new Date(n).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const fmtShort = (n: number) => new Date(n).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtMonth = (n: number) => new Date(n).toLocaleDateString(loc(), { month: 'long', year: 'numeric' })
export const fmtTime = (n: number) => new Date(n).toLocaleTimeString(loc(), { hour: 'numeric', minute: '2-digit' })
export const dayKey = (n: number) => { const d = new Date(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export function fmtAgo(n: number) {
  const days = Math.round((new Date(dayKey(Date.now()) + 'T00:00').getTime() - new Date(dayKey(n) + 'T00:00').getTime()) / 864e5)
  if (days <= 0) return `${t('Hari ini', 'Today')}, ${fmtTime(n)}`
  if (days === 1) return `${t('Semalam', 'Yesterday')}, ${fmtTime(n)}`
  return fmtShort(n)
}
