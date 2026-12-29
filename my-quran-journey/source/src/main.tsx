import '@fontsource/amiri-quran/arabic-400.css'
import '@fontsource-variable/literata/index.css'
import '@fontsource-variable/literata/wght-italic.css'
import '@fontsource-variable/figtree/index.css'
import './styles.css'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { initQuran, loadTranslation } from './lib/quran'
import { flush, getState, initStore } from './lib/store'
import { initOffline } from './lib/offline'

history.scrollRestoration = 'manual'
const root = document.getElementById('root')!
async function boot() {
  try {
    await Promise.all([initQuran(), initStore()])
    const { showMs, showEn } = getState().kv.settings
    // Text heights must be final before the reader scrolls to the saved place.
    await Promise.race([
      Promise.allSettled([document.fonts.load('32px "Amiri Quran"', 'بِسْمِ'), document.fonts.load('17px "Literata Variable"'), showMs && loadTranslation('ms'), showEn && loadTranslation('en')]),
      new Promise((r) => setTimeout(r, 4000)),
    ])
    createRoot(root).render(<App />)
    void initOffline()
  } catch (e) {
    console.error(e)
    root.innerHTML = '<div style="padding:30vh 24px 0;max-width:34rem;margin:auto;font:17px/1.6 Georgia,serif"><h1 style="font-size:24px">Teks al-Quran belum dapat dimuatkan</h1><p>Sambung ke internet dan cuba lagi. Catatan peribadi anda tidak terjejas.</p><button onclick="location.reload()" style="font:inherit;padding:10px 18px">Cuba lagi</button></div>'
  }
}
void boot()
document.addEventListener('visibilitychange', () => { if (document.hidden) void flush() })
