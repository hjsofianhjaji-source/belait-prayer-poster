/** Text folding for search only. Nothing here is ever shown as Quran text. */
const MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff\u0640]/g
export const foldArabic = (t: string) => t.normalize('NFD').replace(MARKS, '')
  .replace(/[ٱأإآٲٳ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه').replace(/ء/g, '').replace(/\s+/g, ' ').trim()
export const isArabic = (t: string) => /[\u0600-\u06ff]/.test(t)
export const foldLatin = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`ʿʾ]/g, "'").toLowerCase()
/** Forgiving key for surah names: "Al-Faatiha", "al fatihah" and "fatiha" all meet. */
export const nameKey = (t: string) => foldLatin(t).replace(/^(surah|surat)\s+/, '').replace(/^(al|an|ar|as|ash|at|az|ad|adh)[\s-]+/, '')
  .replace(/[^a-z0-9]/g, '').replace(/(.)\1+/g, '$1').replace(/h$/, '').replace(/y/g, 'i').replace(/(.)\1+/g, '$1')
