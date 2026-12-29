/**
 * Plain-language names for the tags of the Quranic Arabic Corpus. This only names tags that are in the
 * dataset; an unknown tag is shown as it is, never guessed.
 */
type L = [ms: string, en: string]
const POS: Record<string, L> = { N: ['Kata nama (isim)', 'Noun (ism)'], V: ['Kata kerja (fiʿil)', 'Verb (fiʿl)'], P: ['Partikel (harf)', 'Particle (harf)'] }
/** More exact part of speech, by the class it can appear under. */
const KIND: Record<string, Record<string, L>> = {
  N: {
    PRON: ['Kata ganti nama (damir)', 'Pronoun (damir)'], PN: ['Kata nama khas', 'Proper noun'], ADJ: ['Kata sifat', 'Adjective'],
    DEM: ['Kata tunjuk (isim isyarah)', 'Demonstrative'], REL: ['Kata hubung relatif (isim mausul)', 'Relative pronoun'],
    T: ['Keterangan masa', 'Time adverb'], LOC: ['Keterangan tempat', 'Location adverb'], INTG: ['Kata tanya', 'Interrogative'], COND: ['Kata syarat', 'Conditional'],
    NV: ['Kata nama bermakna perbuatan (isim fiʿil)', 'Verbal noun-phrase (ism fiʿl)'],
  },
  V: { NV: ['Kata nama bermakna perbuatan (isim fiʿil)', 'Verbal noun-phrase (ism fiʿl)'] },
  P: {
    DET: ['Kata tentu “al-”', 'Definite article “al-”'], P: ['Kata sendi (harf jar)', 'Preposition'], CONJ: ['Kata hubung', 'Conjunction'],
    REM: ['Partikel permulaan semula', 'Resumption particle'], NEG: ['Partikel nafi', 'Negative particle'], EMPH: ['Partikel penegas', 'Emphatic particle'],
    ACC: ['Partikel nasb', 'Accusative particle'], SUB: ['Kata hubung pancangan', 'Subordinating conjunction'], COND: ['Partikel syarat', 'Conditional particle'],
    INTG: ['Partikel tanya', 'Interrogative particle'], RES: ['Partikel pengkhususan', 'Restriction particle'], CERT: ['Partikel kepastian', 'Particle of certainty'],
    VOC: ['Partikel seruan', 'Vocative particle'], RSLT: ['Partikel jawapan', 'Result particle'], PRO: ['Partikel larangan', 'Prohibition particle'],
    PRP: ['Partikel tujuan', 'Purpose particle'], CIRC: ['Partikel keadaan', 'Circumstantial particle'], SUP: ['Partikel tambahan', 'Supplemental particle'],
    PREV: ['Partikel penghalang', 'Preventive particle'], FUT: ['Partikel masa depan', 'Future particle'], RET: ['Partikel penarikan balik', 'Retraction particle'],
    EXP: ['Partikel pengecualian', 'Exceptive particle'], CAUS: ['Partikel sebab', 'Particle of cause'], EXL: ['Partikel penjelasan', 'Explanation particle'],
    AMD: ['Partikel pembetulan', 'Amendment particle'], ANS: ['Partikel jawab', 'Answer particle'], INC: ['Partikel pembuka', 'Inceptive particle'],
    INT: ['Partikel tafsiran', 'Particle of interpretation'], EXH: ['Partikel galakan', 'Exhortation particle'], SUR: ['Partikel kejutan', 'Surprise particle'],
    AVR: ['Partikel penolakan', 'Aversion particle'], INL: ['Huruf muqattaʿat', 'Quranic initials'], EQ: ['Partikel penyamaan', 'Equalization particle'],
    COM: ['Partikel penyertaan', 'Comitative particle'], IMPV: ['Lam perintah', 'Imperative particle'],
    ATT: ['Ha peringatan', 'Attention particle'], DIST: ['Lam jarak jauh', 'Distance marker'], ADDR: ['Kaf seruan', 'Address marker'],
  },
}
const FEATURE: Record<string, L> = {
  NOM: ['rafʿ (nominatif)', 'nominative'], ACC: ['nasb (akusatif)', 'accusative'], GEN: ['jar (genitif)', 'genitive'], INDEF: ['nakirah (tak tentu)', 'indefinite'],
  PERF: ['kata kerja lampau (madi)', 'perfect tense'], IMPF: ['kata kerja kini/akan datang (mudariʿ)', 'imperfect tense'], IMPV: ['kata kerja perintah (amr)', 'imperative'],
  PASS: ['pasif (majhul)', 'passive voice'], ACT_PCPL: ['isim faʿil (pelaku)', 'active participle'], PASS_PCPL: ['isim mafʿul (yang dikenai)', 'passive participle'], VN: ['kata terbitan (masdar)', 'verbal noun (masdar)'],
  'MOOD:IND': ['marfuʿ', 'indicative mood'], 'MOOD:SUBJ': ['mansub', 'subjunctive mood'], 'MOOD:JUS': ['majzum', 'jussive mood'], EMPH: ['penegas', 'emphatic'],
  PREF: ['imbuhan awal', 'prefix'], SUFF: ['imbuhan akhir', 'suffix'],
}
const G: Record<string, L> = { M: ['maskulin', 'masculine'], F: ['feminin', 'feminine'] }
const NUM: Record<string, L> = { S: ['tunggal', 'singular'], D: ['dual (muthanna)', 'dual'], P: ['jamak', 'plural'] }
const PERSON: Record<string, L> = { '1': ['orang pertama', 'first person'], '2': ['orang kedua', 'second person'], '3': ['orang ketiga', 'third person'] }

export interface Parsed { form: string; kind: L; features: L[]; root?: string; lemma?: string; affix: boolean }
export function parseSegment([form, pos, feat]: readonly [string, string, string]): Parsed {
  const tags = feat.split('|').filter(Boolean)
  const kindTag = tags.find((x) => KIND[pos]?.[x])
  const out: Parsed = { form, kind: kindTag ? KIND[pos][kindTag] : POS[pos] ?? [pos, pos], features: [], affix: tags.includes('PREF') || tags.includes('SUFF') }
  let kindUsed = false
  for (const x of tags) {
    if (x === kindTag && !kindUsed) { kindUsed = true; continue }
    if (x.startsWith('ROOT:')) out.root = x.slice(5)
    else if (x.startsWith('LEM:')) out.lemma = x.slice(4)
    else if (x.startsWith('VF:')) out.features.push([`pola kata kerja ${x.slice(3)}`, `verb form ${x.slice(3)}`])
    else if (x.startsWith('FAM:')) out.features.push([`keluarga ${x.slice(4)}`, `family of ${x.slice(4)}`])
    else if (FEATURE[x]) out.features.push(FEATURE[x])
    else {
      const m = /^([123])?([MF])?([SDP])?$/.exec(x)
      if (m && !(x === 'P' && pos === 'P')) for (const v of [m[1] && PERSON[m[1]], m[2] && G[m[2]], m[3] && NUM[m[3]]]) { if (v) out.features.push(v) }
      else if (KIND[pos]?.[x] ?? KIND.P[x]) out.features.push(KIND[pos]?.[x] ?? KIND.P[x])
      else out.features.push([x, x])
    }
  }
  return out
}
