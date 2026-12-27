import LZString from 'lz-string';
import type {
  Chapter,
  MediaFilter,
  MediaSlotKey,
  PlaybookData,
  ReferenceTable,
  Sloka,
  SlokaMedia,
  TablePresetType,
} from '../types/playbook';

export const LIMITS = {
  id: 128,
  playbookTitle: 160,
  playbookSubtitle: 300,
  chapterTitle: 160,
  chapterDescription: 500,
  slokaTitle: 200,
  scriptText: 12000,
  meaningText: 20000,
  notesText: 10000,
  url: 2000,
  maxTables: 10,
  maxChapters: 40,
  maxSlokas: 150,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function generateSafeId(prefix = 'item'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'item';
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${cleanPrefix}_${ts}_${rand}`.slice(0, LIMITS.id);
}

export function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function formatSlokaNumber(chapterIndex: number, slokaIndex: number): string {
  return `${chapterIndex + 1}.${slokaIndex + 1}`;
}

export function getSortedChapters(chapters: Chapter[]): Chapter[] {
  return [...chapters].sort((a, b) => a.order - b.order);
}

export function getChapterSlokas(slokas: Sloka[], chapterId: string): Sloka[] {
  return [...slokas]
    .filter((s) => s.chapterId === chapterId)
    .sort((a, b) => a.order - b.order);
}

export function normalizeChapterOrders(chapters: Chapter[]): Chapter[] {
  return getSortedChapters(chapters).map((ch, idx) => ({ ...ch, order: idx }));
}

export function normalizeSlokaOrders(slokas: Sloka[], chapterId: string): Sloka[] {
  const inChapter = getChapterSlokas(slokas, chapterId).map((s, idx) => ({
    ...s,
    order: idx,
  }));
  const byId = new Map(inChapter.map((s) => [s.id, s]));
  return slokas.map((s) => byId.get(s.id) ?? s);
}

export function moveChapter(
  chapters: Chapter[],
  chapterId: string,
  direction: 'up' | 'down',
): Chapter[] {
  const sorted = getSortedChapters(chapters);
  const idx = sorted.findIndex((c) => c.id === chapterId);
  if (idx === -1) return chapters;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= sorted.length) return chapters;
  const next = [...sorted];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next.map((c, i) => ({ ...c, order: i }));
}

export function moveSloka(
  slokas: Sloka[],
  chapterId: string,
  slokaId: string,
  direction: 'up' | 'down',
): Sloka[] {
  const chapterList = getChapterSlokas(slokas, chapterId);
  const idx = chapterList.findIndex((s) => s.id === slokaId);
  if (idx === -1) return slokas;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= chapterList.length) return slokas;
  const reordered = [...chapterList];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(targetIdx, 0, moved);
  const updatedById = new Map(reordered.map((s, i) => [s.id, { ...s, order: i }]));
  return slokas.map((s) => updatedById.get(s.id) ?? s);
}

export function transferSlokaToChapter(
  slokas: Sloka[],
  slokaId: string,
  targetChapterId: string,
): Sloka[] {
  const sloka = slokas.find((s) => s.id === slokaId);
  if (!sloka || sloka.chapterId === targetChapterId) return slokas;

  const sourceChapterId = sloka.chapterId;
  const targetCount = slokas.filter((s) => s.chapterId === targetChapterId).length;
  const updated = slokas.map((s) =>
    s.id === slokaId
      ? { ...s, chapterId: targetChapterId, order: targetCount }
      : s,
  );
  return normalizeSlokaOrders(updated, sourceChapterId);
}

export function hasMediaSlot(media: SlokaMedia, slot: MediaSlotKey): boolean {
  switch (slot) {
    case 'slokaAudio':
      return Boolean(media.slokaAudioUrl?.trim() || media.slokaAudioLocalId);
    case 'pravachanaAudio':
      return Boolean(media.pravachanaAudioUrl?.trim() || media.pravachanaAudioLocalId);
    case 'image':
      return Boolean(media.imageUrl?.trim() || media.imageLocalId);
    case 'video':
      return Boolean(media.videoUrl?.trim() || media.videoLocalId);
  }
}

export function hasAnyMedia(media: SlokaMedia): boolean {
  return (
    hasMediaSlot(media, 'slokaAudio') ||
    hasMediaSlot(media, 'pravachanaAudio') ||
    hasMediaSlot(media, 'image') ||
    hasMediaSlot(media, 'video')
  );
}

export function filterSlokas(
  slokas: Sloka[],
  chapters: Chapter[],
  query: string,
  mediaFilter: MediaFilter,
  scopeChapterId: string | 'all',
): Sloka[] {
  const sortedChapters = getSortedChapters(chapters);
  const chapterIndexMap = new Map(sortedChapters.map((c, i) => [c.id, i]));
  const chapterOrderNumbers = new Map<string, Map<string, number>>();
  for (const ch of sortedChapters) {
    const chSlokas = getChapterSlokas(slokas, ch.id);
    chapterOrderNumbers.set(
      ch.id,
      new Map(chSlokas.map((s, idx) => [s.id, idx])),
    );
  }

  const trimmed = query.trim().toLowerCase();

  return slokas
    .filter((s) => {
      if (scopeChapterId !== 'all' && s.chapterId !== scopeChapterId) {
        return false;
      }
      if (mediaFilter === 'with-audio') {
        if (!hasMediaSlot(s.media, 'slokaAudio') && !hasMediaSlot(s.media, 'pravachanaAudio')) {
          return false;
        }
      } else if (mediaFilter === 'with-video') {
        if (!hasMediaSlot(s.media, 'video')) return false;
      } else if (mediaFilter === 'with-image') {
        if (!hasMediaSlot(s.media, 'image')) return false;
      } else if (mediaFilter === 'with-any') {
        if (!hasAnyMedia(s.media)) return false;
      }

      if (!trimmed) return true;

      const chIdx = chapterIndexMap.get(s.chapterId) ?? 0;
      const sIdx = chapterOrderNumbers.get(s.chapterId)?.get(s.id) ?? 0;
      const numLabel = formatSlokaNumber(chIdx, sIdx);
      const tableText = s.tables
        .map((t) => `${t.title} ${t.headers.join(' ')} ${t.rows.flat().join(' ')}`)
        .join(' ');

      const haystack = [
        numLabel,
        s.title,
        s.telugu,
        s.devanagari,
        s.transliteration,
        s.meaning,
        s.notes,
        tableText,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(trimmed);
    })
    .sort((a, b) => {
      const ca = chapterIndexMap.get(a.chapterId) ?? 0;
      const cb = chapterIndexMap.get(b.chapterId) ?? 0;
      if (ca !== cb) return ca - cb;
      return a.order - b.order;
    });
}

export function createPresetTable(preset: TablePresetType): ReferenceTable {
  const id = generateSafeId('tbl');
  switch (preset) {
    case 'pada-artha':
      return {
        id,
        title: 'Pada-Artha (Word-by-Word Meaning)',
        headers: ['Word (Padam)', 'Meaning (Artham)', 'Spiritual / Practical Insight'],
        rows: [
          ['', '', ''],
          ['', '', ''],
        ],
        collapsed: false,
      };
    case 'nyasa':
      return {
        id,
        title: 'Nyasa Placement Guide',
        headers: ['Body Part (Sthanam)', 'Mantra', 'Mudra / Touch'],
        rows: [
          ['Heart (Hridayam)', '', 'Right palm over heart'],
          ['Crown (Shiras)', '', 'Fingertips at crown'],
        ],
        collapsed: false,
      };
    case 'checklist':
      return {
        id,
        title: 'Ritual Checklist',
        headers: ['Step / Item', 'Purpose', 'Notes'],
        rows: [
          ['Achamanam & Pranayama', 'Inner purification', '3 rounds'],
          ['Deepam & Kalasham', 'Invoke sacred presence', 'Face East or North'],
        ],
        collapsed: false,
      };
    default:
      return {
        id,
        title: 'Reference Table',
        headers: ['Column 1', 'Column 2', 'Column 3'],
        rows: [['', '', '']],
        collapsed: false,
      };
  }
}

export function addTableRow(table: ReferenceTable): ReferenceTable {
  return {
    ...table,
    rows: [...table.rows, table.headers.map(() => '')],
  };
}

export function deleteTableRow(table: ReferenceTable, rowIndex: number): ReferenceTable {
  if (table.rows.length <= 1) return table;
  return {
    ...table,
    rows: table.rows.filter((_, i) => i !== rowIndex),
  };
}

export function addTableColumn(table: ReferenceTable, header = 'New Column'): ReferenceTable {
  if (table.headers.length >= 8) return table;
  return {
    ...table,
    headers: [...table.headers, header],
    rows: table.rows.map((r) => [...r, '']),
  };
}

export function deleteTableColumn(table: ReferenceTable, colIndex: number): ReferenceTable {
  if (table.headers.length <= 1) return table;
  return {
    ...table,
    headers: table.headers.filter((_, i) => i !== colIndex),
    rows: table.rows.map((r) => r.filter((_, i) => i !== colIndex)),
  };
}

export function renameTableHeader(
  table: ReferenceTable,
  colIndex: number,
  newName: string,
): ReferenceTable {
  return {
    ...table,
    headers: table.headers.map((h, i) => (i === colIndex ? newName.slice(0, 80) : h)),
  };
}

export function updateTableCell(
  table: ReferenceTable,
  rowIndex: number,
  colIndex: number,
  value: string,
): ReferenceTable {
  return {
    ...table,
    rows: table.rows.map((row, ri) =>
      ri === rowIndex ? row.map((cell, ci) => (ci === colIndex ? value.slice(0, 600) : cell)) : row,
    ),
  };
}

export function stripLocalOnlyMedia(playbook: PlaybookData): PlaybookData {
  return {
    ...playbook,
    slokas: playbook.slokas.map((s) => ({
      ...s,
      media: {
        slokaAudioUrl: s.media.slokaAudioUrl || '',
        slokaAudioName: s.media.slokaAudioUrl ? s.media.slokaAudioName || '' : '',
        pravachanaAudioUrl: s.media.pravachanaAudioUrl || '',
        pravachanaAudioName: s.media.pravachanaAudioUrl ? s.media.pravachanaAudioName || '' : '',
        imageUrl: s.media.imageUrl || '',
        imageName: s.media.imageUrl ? s.media.imageName || '' : '',
        videoUrl: s.media.videoUrl || '',
        videoName: s.media.videoUrl ? s.media.videoName || '' : '',
      },
    })),
  };
}

export function encodePlaybookToHash(playbook: PlaybookData): string {
  const clean = stripLocalOnlyMedia(playbook);
  return LZString.compressToEncodedURIComponent(JSON.stringify(clean));
}

export function decodePlaybookFromHash(encoded: string): PlaybookData | null {
  try {
    const raw = LZString.decompressFromEncodedURIComponent(encoded);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return validateImportedPlaybook(parsed);
  } catch {
    return null;
  }
}

export function validateImportedPlaybook(input: unknown): PlaybookData | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  if (typeof obj.title !== 'string' || !obj.title.trim()) return null;
  if (!Array.isArray(obj.chapters) || !Array.isArray(obj.slokas)) return null;

  const chapters: Chapter[] = obj.chapters.slice(0, LIMITS.maxChapters).map((c, idx) => {
    const ch = (c ?? {}) as Record<string, unknown>;
    const id =
      typeof ch.id === 'string' && ID_PATTERN.test(ch.id)
        ? ch.id.slice(0, LIMITS.id)
        : generateSafeId(`ch${idx + 1}`);
    const tables: ReferenceTable[] = Array.isArray(ch.tables)
      ? ch.tables.slice(0, LIMITS.maxTables).map(sanitizeTable)
      : [];
    return {
      id,
      title: typeof ch.title === 'string' && ch.title.trim() ? ch.title.slice(0, LIMITS.chapterTitle) : `Chapter ${idx + 1}`,
      description: typeof ch.description === 'string' ? ch.description.slice(0, LIMITS.chapterDescription) : '',
      order: typeof ch.order === 'number' ? ch.order : idx,
      tables,
    };
  });

  const validChapterIds = new Set(chapters.map((c) => c.id));
  const fallbackChapterId = chapters[0]?.id ?? '';

  const slokas: Sloka[] = obj.slokas
    .slice(0, LIMITS.maxSlokas)
    .map((s, idx) => {
      const sk = (s ?? {}) as Record<string, unknown>;
      const id =
        typeof sk.id === 'string' && ID_PATTERN.test(sk.id)
          ? sk.id.slice(0, LIMITS.id)
          : generateSafeId(`sl${idx + 1}`);
      const rawMedia = (sk.media ?? {}) as Record<string, unknown>;
      const chapterId =
        typeof sk.chapterId === 'string' && validChapterIds.has(sk.chapterId)
          ? sk.chapterId
          : fallbackChapterId;
      return {
        id,
        chapterId,
        title: typeof sk.title === 'string' && sk.title.trim() ? sk.title.slice(0, LIMITS.slokaTitle) : `Sloka ${idx + 1}`,
        order: typeof sk.order === 'number' ? sk.order : idx,
        telugu: typeof sk.telugu === 'string' ? sk.telugu.slice(0, LIMITS.scriptText) : '',
        devanagari: typeof sk.devanagari === 'string' ? sk.devanagari.slice(0, LIMITS.scriptText) : '',
        transliteration: typeof sk.transliteration === 'string' ? sk.transliteration.slice(0, LIMITS.scriptText) : '',
        meaning: typeof sk.meaning === 'string' ? sk.meaning.slice(0, LIMITS.meaningText) : '',
        notes: typeof sk.notes === 'string' ? sk.notes.slice(0, LIMITS.notesText) : '',
        media: {
          slokaAudioUrl: safeUrl(rawMedia.slokaAudioUrl),
          slokaAudioName: safeStr(rawMedia.slokaAudioName),
          slokaAudioLocalId: safeStr(rawMedia.slokaAudioLocalId) || undefined,
          pravachanaAudioUrl: safeUrl(rawMedia.pravachanaAudioUrl),
          pravachanaAudioName: safeStr(rawMedia.pravachanaAudioName),
          pravachanaAudioLocalId: safeStr(rawMedia.pravachanaAudioLocalId) || undefined,
          imageUrl: safeUrl(rawMedia.imageUrl),
          imageName: safeStr(rawMedia.imageName),
          imageLocalId: safeStr(rawMedia.imageLocalId) || undefined,
          videoUrl: safeUrl(rawMedia.videoUrl),
          videoName: safeStr(rawMedia.videoName),
          videoLocalId: safeStr(rawMedia.videoLocalId) || undefined,
        },
        tables: Array.isArray(sk.tables)
          ? sk.tables.slice(0, LIMITS.maxTables).map(sanitizeTable)
          : [],
      };
    })
    .filter((s) => Boolean(s.chapterId));

  return {
    id:
      typeof obj.id === 'string' && ID_PATTERN.test(obj.id)
        ? obj.id.slice(0, LIMITS.id)
        : generateSafeId('pb'),
    title: obj.title.trim().slice(0, LIMITS.playbookTitle),
    subtitle: typeof obj.subtitle === 'string' ? obj.subtitle.slice(0, LIMITS.playbookSubtitle) : '',
    version: typeof obj.version === 'number' && obj.version >= 1 ? Math.floor(obj.version) : 1,
    chapters: normalizeChapterOrders(chapters),
    slokas,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

function safeStr(val: unknown): string {
  return typeof val === 'string' ? val.slice(0, 300) : '';
}

function safeUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim().slice(0, LIMITS.url);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/src/assets/')
  ) {
    return trimmed;
  }
  return '';
}

function sanitizeTable(raw: unknown, idx: number): ReferenceTable {
  const t = (raw ?? {}) as Record<string, unknown>;
  const headers =
    Array.isArray(t.headers) && t.headers.length > 0
      ? t.headers.slice(0, 8).map((h, i) => (typeof h === 'string' ? h.slice(0, 80) : `Column ${i + 1}`))
      : ['Column 1', 'Column 2'];
  const rows = Array.isArray(t.rows)
    ? t.rows.slice(0, 50).map((r) => {
        const arr = Array.isArray(r) ? r : [];
        return headers.map((_, ci) => (typeof arr[ci] === 'string' ? arr[ci].slice(0, 600) : ''));
      })
    : [headers.map(() => '')];
  return {
    id:
      typeof t.id === 'string' && ID_PATTERN.test(t.id)
        ? t.id.slice(0, LIMITS.id)
        : generateSafeId(`tbl${idx + 1}`),
    title: typeof t.title === 'string' && t.title.trim() ? t.title.slice(0, 120) : 'Reference Table',
    headers,
    rows,
    collapsed: Boolean(t.collapsed),
  };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function isValidMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isYoutubeUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.slice(1).split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (parsed.pathname.startsWith('/embed/')) return url.trim();
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeForFirestore(value: unknown): unknown {
  if (value === undefined) return '';
  if (Array.isArray(value)) return value.map(sanitizeForFirestore);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out;
  }
  return value;
}
