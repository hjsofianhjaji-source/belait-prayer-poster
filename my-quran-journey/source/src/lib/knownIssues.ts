/**
 * Places where the digital copy of Basmeih distributed by Tanzil (and mirrored everywhere) has lost or
 * misplaced words in a way that affects the meaning. The app shows the source text unchanged and
 * adds this remark beneath it. Reported by the open-source Taqwa project after comparing with
 * QuranEnc's copy of the same translation; the Arabic text is not affected.
 */
export const MS_ISSUES: Record<string, { has: string; note: [ms: string, en: string] }> = {
  '3:173': { has: 'Cukuplah untuk', note: ['“Cukuplah untuk” sepatutnya “Cukuplah Allah untuk”.', '“Cukuplah untuk” should read “Cukuplah Allah untuk”.'] },
  '3:180': { has: '(mukjizat) yang nyata dan dengan (korban)', note: ['Ayat di hujung, bermula “(mukjizat) yang nyata dan dengan (korban)…”, ialah serpihan terjemahan 3:183 yang tersalah letak.', 'The closing words, from “(mukjizat) yang nyata dan dengan (korban)…”, are a misplaced fragment of 3:183.'] },
  '3:183': { has: '(korban) yang kamu membunuh', note: ['Beberapa perkataan tercicir selepas “(korban) yang kamu”; serpihannya berada di hujung 3:180.', 'Some words are missing after “(korban) yang kamu”; the fragment sits at the end of 3:180.'] },
  '6:138': { has: 'bintang-bintang', note: ['“bintang-bintang” sepatutnya “binatang-binatang”.', '“bintang-bintang” (stars) should read “binatang-binatang” (animals).'] },
  '11:7': { has: 'dalam masa', note: ['“dalam masa” sepatutnya “dalam enam masa”.', '“dalam masa” should read “dalam enam masa” (in six periods).'] },
  '12:105': { has: 'pagi dan datang', note: ['“pagi dan datang” sepatutnya “pergi dan datang”.', '“pagi dan datang” should read “pergi dan datang”.'] },
  '27:30': { has: '(seperti berikut): `', note: ['Terjemahan basmalah di hujung ayat ini tercicir dalam salinan sumber.', 'The translation of the basmala at the end of this ayah is missing from the source copy.'] },
  '33:50': { has: 'buka bagi', note: ['“buka bagi” sepatutnya “bukan bagi”.', '“buka bagi” should read “bukan bagi” (not for).'] },
  '35:19': { has: 'orang buat', note: ['“orang buat” sepatutnya “orang buta”.', '“orang buat” should read “orang buta” (the blind).'] },
  '51:49': { has: 'supaya kami dan mengingati', note: ['“supaya kami dan mengingati” sepatutnya “supaya kamu mengingati”.', '“supaya kami dan mengingati” should read “supaya kamu mengingati”.'] },
  '53:23': { has: 'Allah sekali-kali', note: ['Perkataan “tidak” tercicir: “Allah sekali-kali” sepatutnya “Allah tidak sekali-kali”.', 'The word “tidak” (not) is missing: “Allah sekali-kali” should read “Allah tidak sekali-kali”.'] },
}
