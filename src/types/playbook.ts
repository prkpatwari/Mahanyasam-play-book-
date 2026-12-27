export type RepeatCount = 1 | 3 | 5 | 11 | 108 | 'infinite';
export type PauseGap = 0 | 2 | 5;
export type PlaybackSpeed = 0.75 | 1 | 1.25 | 1.5;
export type ScriptTab = 'telugu' | 'devanagari' | 'transliteration' | 'meaning';
export type ScriptLayoutMode = 'side-by-side' | 'tabbed';
export type MediaFilter = 'all' | 'with-audio' | 'with-video' | 'with-image' | 'with-any';
export type MediaSlotKey = 'slokaAudio' | 'pravachanaAudio' | 'image' | 'video';

export interface ReferenceTable {
  id: string;
  title: string;
  headers: string[];
  rows: string[][];
  collapsed?: boolean;
}

export interface SlokaMedia {
  /** External URL or local asset path (synced to Firestore). */
  slokaAudioUrl?: string;
  slokaAudioName?: string;
  /** IndexedDB key if a local binary file was uploaded. */
  slokaAudioLocalId?: string;

  pravachanaAudioUrl?: string;
  pravachanaAudioName?: string;
  pravachanaAudioLocalId?: string;

  imageUrl?: string;
  imageName?: string;
  imageLocalId?: string;

  videoUrl?: string;
  videoName?: string;
  videoLocalId?: string;
}

export interface Sloka {
  id: string;
  chapterId: string;
  title: string;
  order: number;
  telugu: string;
  devanagari: string;
  transliteration: string;
  meaning: string;
  notes: string;
  media: SlokaMedia;
  tables: ReferenceTable[];
}

export interface Chapter {
  id: string;
  title: string;
  description: string;
  order: number;
  tables: ReferenceTable[];
}

export interface PlaybookData {
  id: string;
  title: string;
  subtitle: string;
  version: number;
  chapters: Chapter[];
  slokas: Sloka[];
  updatedAt: string;
}

export type TablePresetType = 'pada-artha' | 'nyasa' | 'checklist' | 'custom';

export interface CloudUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}
