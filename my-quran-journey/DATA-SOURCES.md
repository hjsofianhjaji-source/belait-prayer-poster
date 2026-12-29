# Quranic data source register

Built 29 December 2026 by `source/scripts/build-data.mjs`. Nothing in `data/` was typed, generated or corrected by hand.
The publishers' own sites could not be reached from the build environment, so files came from public mirrors and were
cross-checked. SHA-256 of every shipped file: `data/manifest.json`. Licence terms below are as stated in the files
or as reported by the mirrors, except where marked.

| Content | Dataset and version | Obtained from | Licence |
|---|---|---|---|
| Arabic text (`quran/uthmani.txt`) | Tanzil Quran Text, Uthmani 1.1, Hafs, with pause marks. Shipped byte for byte with its notice | GitHub `rzrizaldy/quran-turn`, matching its published SHA-256 | CC BY 3.0; verbatim only; credit and link to tanzil.net |
| Surah, juz, page data (`quran/meta.json`) | Tanzil Quran Metadata 1.0; romanised names from Quran.com | same | CC BY 3.0 |
| Malay translation (`translations/ms.basmeih.txt`) | Tafsir Pimpinan Ar-Rahman, Abdullah Muhammad Basmeih (Tanzil `ms.basmeih`; edition not stated) | GitHub `Damarcreative/QuranAPI` | Tanzil: non-commercial only. The publisher's own permission has **not** been obtained |
| English translation (`translations/en.sahih.txt`) | Saheeh International (Tanzil `en.sahih`) | same | Tanzil: non-commercial only |
| Word meanings, transliteration (`words/`) | Quran.com English word by word | npm `@kmaslesa/holy-quran-word-by-word-full-data` 1.0.6 | **Data licence not stated** (the package says ISC, which covers its code) |
| Roots, dictionary forms, grammar (`words/`) | Quranic Arabic Corpus 0.4, Kais Dukes, as edited in a public fork | GitHub `mustafa0x/quran-morphology` | GNU GPL per the Corpus (from general knowledge; the fork states none) |
| Modern spelling (`search/imlai.txt`), search only | King Fahd Glorious Quran Printing Complex | npm `@quran.ws/text` 0.1.1 | CC BY 4.0 per the package |
| Fonts | Amiri Quran, Literata, Figtree | npm `@fontsource` | SIL OFL 1.1 |

## Verification

- 114 surahs and 6,236 ayahs, in order, with Tanzil's own counts.
- Identical to a second Tanzil 1.1 copy from another mirror, ignoring pause signs and tatweel.
- The letters of every ayah agree with the King Fahd Complex Hafs text, a separate source. That comparison covers letters,
  not vowel marks; vowel marks are covered by the second Tanzil copy.
- Each translation has the same words as a second copy. Both copies descend from Tanzil, so this shows faithful copying,
  not freedom from errors in Tanzil's file.
- 77,429 word entries line up with the Arabic words. In 2:181, 8:6, 13:37 and 37:130 two written words share one entry.
- Full results: `source/tests/RESULTS.md`.

## Display choices

- Tanzil's file puts the basmala before ayah 1 of 112 surahs. The app shows it above the surah, not as part of ayah 1.
- Remarks on defects in the Basmeih copy (`source/src/lib/knownIssues.ts`) rely on the comparison published by the
  open-source project `MohamedAbulgasem/Taqwa`. The faulty wording was confirmed in our copy; the suggested readings were
  not checked against print.
- Personal notes are stored only in the browser's database, never with these files, and are labelled as not being tafsir.
