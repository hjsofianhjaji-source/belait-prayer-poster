# My Quran Journey

A private Quran reader and tadabbur diary. Installable web app; works offline; no account, ads, analytics or AI.

READ → UNDERSTAND → REFLECT → RECORD → REVISIT → LIVE

- `index.html`, `assets/`, `icons/`, `sw.js`: the built app, ready to serve
- `data/`: Quran datasets, kept apart from the code ([DATA-SOURCES.md](DATA-SOURCES.md))
- `source/`: source code and tests ([test results](source/tests/RESULTS.md))

## Put it on your phone or tablet

The app needs an HTTPS address. This repository already uses GitHub Pages, so once this folder is on the
published branch (`main`) it is at:

`https://hjsofianhjaji-source.github.io/belait-prayer-poster/my-quran-journey/`

- **iPhone (Safari):** open the address, Share, **Add to Home Screen**. Then use that icon: Safari may clear
  a website's data after 7 days without use, but not a Home Screen app's. The icon and the Safari tab keep
  separate notes, so choose one.
- **Samsung tablet (Chrome or Samsung Internet):** menu, **Install app** / **Add to Home screen**.
- **Desktop Chrome or Edge:** install icon in the address bar.

Stay online on first opening until Tetapan > Luar talian says everything is saved (about 13 MB).

## Daily use

1. **Sambung Bacaan** on Home returns to your stopping point.
2. Tap an Arabic word for its meaning, root and grammar.
3. Tap the pen under an ayah to write; it saves as you type. **…** has sticky notes, bookmark, favourite, collections.
4. **Tandakan Tempat Berhenti** sets your stopping point. Browsing elsewhere never changes it.

**Back up.** Notes exist only on the device you wrote them on. Tetapan > Eksport sandaran saves a JSON file;
Import can merge it into another device or replace what is there. The file is not encrypted.

## Develop

Needs Node 22.18 or later. In `source/`:

```
npm install
npm run dev        # development server
npm run build      # type-check and write the built app to this folder
npm run preview    # serve the built app at http://localhost:4173
npm test           # data checks + browser acceptance test (needs Playwright with Chromium)
npm run data       # rebuild ../data from the upstream datasets, stopping if any check fails
```

**Architecture.** React, TypeScript and Vite. Personal data is in IndexedDB (`idb`), with an in-memory copy the
screens read. Two choices differ from the brief's suggestions: plain CSS with design variables instead of Tailwind
(one theme, one stylesheet, nothing extra to maintain), and a short hand-written service worker, so app updates and the
large Quran data are cached separately. `src/lib` holds data and logic, `src/ui` shared parts, `src/views` the screens.

## Known limitations

- **Not yet tested on a real iPhone or Samsung tablet.** Tests ran in Chromium with emulated devices; Safari's
  engine was not available. Please run the checklist below once.
- **No Malay word-by-word.** No verified dataset was found, so word meanings are in English and labelled so.
- **The Basmeih text has known defects.** The digital copy Tanzil distributes has lost or wrong words. Eleven ayahs where
  the meaning is affected carry a remark in the app (for example 53:23, missing "tidak"); smaller spelling slips
  remain. The text itself is unchanged. The remarks come from another project's comparison and should be checked
  against a printed copy.
- **Usage rights.** Both translations are for non-commercial use only. The licence of the English word meanings is not
  stated by their source. This repository is public, so read DATA-SOURCES.md before sharing the app widely.
- Devices do not sync; move notes with export and import. Anyone who can unlock the device can read the diary.
- Reading history estimates what was read from what stayed on screen.
- Page numbers follow the 604-page Madinah mushaf in Tanzil's metadata.

## Checklist for your own devices

- [ ] Add to Home Screen, open from the icon, wait for "Luar talian" to finish
- [ ] Aeroplane mode: open the app, read, tap a word, write a note
- [ ] Close the app fully, reopen: the note and stopping point are there
- [ ] Write with the on-screen keyboard: the text stays visible above it
- [ ] Export a backup, find the file, import it on another device with Gabungkan
- [ ] Print selected entries

## Suggestions for later

1. Obtain a corrected Basmeih text (and written permission) from the publisher or JAKIM.
2. Commission or license a verified Malay word-by-word dataset.
3. Encrypted backup and an optional app lock.
4. Reflections on a range of ayahs; "all ayahs with this root".
5. Recitation audio for one ayah at a time.
6. A gentle "on this day" view of past reflections.
