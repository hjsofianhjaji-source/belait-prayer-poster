/** Personal data only. Quran text, translations and linguistic data live in quran.ts. */
export interface Rec { id: string; createdAt: number; updatedAt: number }
export interface Entry extends Rec {
  s: number; a: number
  title: string; text: string; insight: string; action: string
  labels: string[]; fav: boolean
}
export const NOTE_COLORS = ['cream', 'sage', 'blue', 'yellow', 'grey'] as const
export type NoteColor = (typeof NOTE_COLORS)[number]
export interface Note extends Rec { s: number; a: number; text: string; color: NoteColor; pinned: boolean; labels: string[] }
export const LABEL_COLORS = ['moss', 'olive', 'teal', 'sky', 'plum', 'rose', 'clay', 'sand'] as const
export type LabelColor = (typeof LABEL_COLORS)[number]
export interface Label extends Rec { name: string; color: LabelColor }
/** id is "surah:ayah" */
export interface Saved extends Rec { s: number; a: number; bookmark: boolean; fav: boolean; collections: string[] }
export interface Collection extends Rec { name: string }
/** One sitting with one surah. */
export interface Session extends Rec { s: number; from: number; to: number }

export interface Tables {
  entries: Entry; notes: Note; labels: Label; saved: Saved; collections: Collection; sessions: Session
}
export type Table = keyof Tables
export const TABLES: Table[] = ['entries', 'notes', 'labels', 'saved', 'collections', 'sessions']

export interface Place { s: number; a: number; at: number; /** how far into the ayah, 0..1 */ frac?: number }
export interface Settings {
  lang: 'ms' | 'en'; theme: 'auto' | 'light' | 'dark'
  arabicSize: number; textSize: number
  showMs: boolean; showEn: boolean; showNotes: boolean
  mode: 'ayah' | 'mushaf'
}
export interface KV {
  settings: Settings
  lastRead: Place | null
  checkpoint: Place | null
  recents: Place[]
  lastBackup: number | null
  seeded: boolean
}
