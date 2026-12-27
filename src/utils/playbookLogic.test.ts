import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addTableColumn,
  addTableRow,
  createPresetTable,
  decodePlaybookFromHash,
  deleteTableColumn,
  deleteTableRow,
  encodePlaybookToHash,
  filterSlokas,
  formatSlokaNumber,
  formatTime,
  isYoutubeUrl,
  moveChapter,
  moveSloka,
  renameTableHeader,
  transferSlokaToChapter,
  validateImportedPlaybook,
} from './playbookLogic';
import type { Chapter, PlaybookData, Sloka } from '../types/playbook';

const chapters: Chapter[] = [
  { id: 'ch_1', title: 'Dhyanam & Sankalpam', description: '', order: 0, tables: [] },
  { id: 'ch_2', title: 'Nyasah', description: '', order: 1, tables: [] },
];

const slokas: Sloka[] = [
  {
    id: 'sl_1',
    chapterId: 'ch_1',
    title: 'Opening Invocation',
    order: 0,
    telugu: 'ఓం శ్రీ గణేశాయ నమః',
    devanagari: 'ॐ श्री गणेशाय नमः',
    transliteration: 'Om Sri Ganeshaya Namah',
    meaning: 'Salutations to Lord Ganesha',
    notes: '',
    media: { imageUrl: '/src/assets/images/test.jpg' },
    tables: [],
  },
  {
    id: 'sl_2',
    chapterId: 'ch_1',
    title: 'Sankalpam Verse',
    order: 1,
    telugu: 'హరిః ఓం',
    devanagari: 'हरिः ॐ',
    transliteration: 'Harih Om',
    meaning: 'Sacred vow',
    notes: '',
    media: { slokaAudioUrl: 'https://example.com/chant.mp3' },
    tables: [],
  },
  {
    id: 'sl_3',
    chapterId: 'ch_2',
    title: 'Anga Nyasah',
    order: 0,
    telugu: 'హృదయాయ నమః',
    devanagari: 'हृदयाय नमः',
    transliteration: 'Hridayaya Namah',
    meaning: 'Salutations to the heart center',
    notes: '',
    media: { videoUrl: 'https://example.com/nyasa.mp4' },
    tables: [],
  },
];

test('formatSlokaNumber uses 1-based chapter and sloka indices', () => {
  assert.equal(formatSlokaNumber(0, 0), '1.1');
  assert.equal(formatSlokaNumber(0, 2), '1.3');
  assert.equal(formatSlokaNumber(1, 0), '2.1');
});

test('moveSloka reorders within chapter and updates order values', () => {
  const moved = moveSloka(slokas, 'ch_1', 'sl_2', 'up');
  assert.equal(moved.find((s) => s.id === 'sl_2')?.order, 0);
  assert.equal(moved.find((s) => s.id === 'sl_1')?.order, 1);
  // Boundary no-op
  const unchanged = moveSloka(moved, 'ch_1', 'sl_2', 'up');
  assert.equal(unchanged.find((s) => s.id === 'sl_2')?.order, 0);
});

test('moveChapter swaps adjacent chapters cleanly', () => {
  const moved = moveChapter(chapters, 'ch_2', 'up');
  assert.equal(moved[0].id, 'ch_2');
  assert.equal(moved[0].order, 0);
  assert.equal(moved[1].id, 'ch_1');
  assert.equal(moved[1].order, 1);
});

test('transferSlokaToChapter moves sloka with all media and re-indexes source chapter', () => {
  const transferred = transferSlokaToChapter(slokas, 'sl_1', 'ch_2');
  const moved = transferred.find((s) => s.id === 'sl_1');
  assert.equal(moved?.chapterId, 'ch_2');
  assert.equal(moved?.order, 1);
  assert.equal(moved?.media.imageUrl, '/src/assets/images/test.jpg');
  // Remaining sloka in ch_1 is re-indexed to 0
  assert.equal(transferred.find((s) => s.id === 'sl_2')?.order, 0);
});

test('filterSlokas matches by sloka number, Telugu text, and media presence', () => {
  assert.equal(filterSlokas(slokas, chapters, '1.2', 'all', 'all')[0]?.id, 'sl_2');
  assert.equal(filterSlokas(slokas, chapters, 'గణేశాయ', 'all', 'all')[0]?.id, 'sl_1');
  assert.equal(filterSlokas(slokas, chapters, '', 'with-audio', 'all').length, 1);
  assert.equal(filterSlokas(slokas, chapters, '', 'with-video', 'all')[0]?.id, 'sl_3');
});

test('table manipulation adds/deletes rows & columns and renames headers safely', () => {
  let tbl = createPresetTable('pada-artha');
  const initialRows = tbl.rows.length;
  tbl = addTableRow(tbl);
  assert.equal(tbl.rows.length, initialRows + 1);
  tbl = deleteTableRow(tbl, 0);
  assert.equal(tbl.rows.length, initialRows);
  tbl = addTableColumn(tbl, 'Reference');
  assert.equal(tbl.headers.length, 4);
  tbl = renameTableHeader(tbl, 3, 'Source');
  assert.equal(tbl.headers[3], 'Source');
  tbl = deleteTableColumn(tbl, 3);
  assert.equal(tbl.headers.length, 3);
});

test('URL hash encode/decode round-trip preserves structure and strips local-only IDs', () => {
  const pb: PlaybookData = {
    id: 'pb_demo',
    title: 'Mahanyasam Playbook',
    subtitle: 'Daily Parayanam',
    version: 1,
    chapters,
    slokas: slokas.map((s) => ({
      ...s,
      media: { ...s.media, slokaAudioLocalId: 'local_123' },
    })),
    updatedAt: '2026-12-26T00:00:00.000Z',
  };
  const encoded = encodePlaybookToHash(pb);
  const decoded = decodePlaybookFromHash(encoded);
  assert.ok(decoded);
  assert.equal(decoded.title, pb.title);
  assert.equal(decoded.chapters.length, 2);
  assert.equal(decoded.slokas[0].media.slokaAudioLocalId, undefined);
});

test('validateImportedPlaybook rejects malformed payloads and sanitizes urls', () => {
  assert.equal(validateImportedPlaybook(null), null);
  assert.equal(validateImportedPlaybook({ title: '' }), null);
  const valid = validateImportedPlaybook({
    title: 'Valid Book',
    chapters: [{ id: 'ch_a', title: 'Ch A', order: 0 }],
    slokas: [
      {
        id: 'sl_a',
        chapterId: 'ch_a',
        title: 'Verse 1',
        media: { videoUrl: 'javascript:alert(1)' },
      },
    ],
  });
  assert.ok(valid);
  assert.equal(valid.slokas[0].media.videoUrl, '');
});

test('formatTime and isYoutubeUrl return clean values', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(125), '2:05');
  assert.equal(
    isYoutubeUrl('https://youtu.be/dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
  );
  assert.equal(isYoutubeUrl('https://example.com/file.mp4'), null);
});
