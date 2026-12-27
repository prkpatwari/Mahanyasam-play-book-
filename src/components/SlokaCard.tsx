import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Edit3,
  Film,
  Image as ImageIcon,
  Mic,
  Pause,
  Play,
  Repeat,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  MediaSlotKey,
  PauseGap,
  PlaybackSpeed,
  ReferenceTable,
  RepeatCount,
  ScriptLayoutMode,
  ScriptTab,
  Sloka,
  TablePresetType,
} from '../types/playbook';
import {
  createPresetTable,
  formatTime,
  hasMediaSlot,
} from '../utils/playbookLogic';
import { getMediaObjectUrl } from '../lib/mediaStore';
import { AddTableMenu, ReferenceTableBlock } from './ReferenceTableBlock';
import { UploadHubDrawer } from './UploadHubDrawer';

const REPEAT_OPTIONS: { value: RepeatCount; label: string }[] = [
  { value: 1, label: '1x' },
  { value: 3, label: '3x' },
  { value: 5, label: '5x' },
  { value: 11, label: '11x' },
  { value: 108, label: '108x' },
  { value: 'infinite', label: '∞' },
];

const GAP_OPTIONS: PauseGap[] = [0, 2, 5];
const SPEED_OPTIONS: PlaybackSpeed[] = [0.75, 1, 1.25, 1.5];

export interface ActiveAudioInfo {
  slokaId: string;
  slot: 'slokaAudio' | 'pravachanaAudio';
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  currentRep: number;
  gapRemaining: number;
}

interface SlokaCardProps {
  sloka: Sloka;
  slokaNumber: string;
  chapterTitle?: string;
  showChapterContext?: boolean;
  isFirst: boolean;
  isLast: boolean;
  isEditMode: boolean;
  scriptLayout: ScriptLayoutMode;
  repeatCount: RepeatCount;
  pauseGap: PauseGap;
  playbackSpeed: PlaybackSpeed;
  activeAudio: ActiveAudioInfo | null;
  mediaVersion: number;
  onUpdateSloka: (slokaId: string, patch: Partial<Sloka>) => void;
  onMove: (direction: 'up' | 'down') => void;
  onOpenTransfer: () => void;
  onRequestDelete: () => void;
  onToggleAudio: (slot: 'slokaAudio' | 'pravachanaAudio', url: string) => void;
  onSeekAudio: (time: number) => void;
  onChangeRepeat: (count: RepeatCount) => void;
  onChangeGap: (gap: PauseGap) => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onOpenImage: (url: string, caption: string) => void;
  onOpenVideo: (url: string, title: string) => void;
  onUploadFile: (slot: MediaSlotKey, file: File) => Promise<void>;
  onSaveMediaUrl: (slot: MediaSlotKey, url: string, label?: string) => void;
  onRemoveMediaSlot: (slot: MediaSlotKey) => void;
}

export function SlokaCard({
  sloka,
  slokaNumber,
  chapterTitle,
  showChapterContext,
  isFirst,
  isLast,
  isEditMode,
  scriptLayout,
  repeatCount,
  pauseGap,
  playbackSpeed,
  activeAudio,
  mediaVersion,
  onUpdateSloka,
  onMove,
  onOpenTransfer,
  onRequestDelete,
  onToggleAudio,
  onSeekAudio,
  onChangeRepeat,
  onChangeGap,
  onChangeSpeed,
  onOpenImage,
  onOpenVideo,
  onUploadFile,
  onSaveMediaUrl,
  onRemoveMediaSlot,
}: SlokaCardProps) {
  const [editing, setEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<ScriptTab>('telugu');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [repeatMenuOpen, setRepeatMenuOpen] = useState(false);
  const [resolvedUrls, setResolvedUrls] = useState<Partial<Record<MediaSlotKey, string>>>({});
  const [imgFailed, setImgFailed] = useState(false);

  const [draft, setDraft] = useState({
    title: sloka.title,
    telugu: sloka.telugu,
    devanagari: sloka.devanagari,
    transliteration: sloka.transliteration,
    meaning: sloka.meaning,
    notes: sloka.notes,
  });

  useEffect(() => {
    setDraft({
      title: sloka.title,
      telugu: sloka.telugu,
      devanagari: sloka.devanagari,
      transliteration: sloka.transliteration,
      meaning: sloka.meaning,
      notes: sloka.notes,
    });
  }, [sloka.title, sloka.telugu, sloka.devanagari, sloka.transliteration, sloka.meaning, sloka.notes]);

  // Resolve local IndexedDB object URLs or external URLs
  useEffect(() => {
    let active = true;
    async function resolveAll() {
      const next: Partial<Record<MediaSlotKey, string>> = {};
      const entries: { key: MediaSlotKey; localId?: string; extUrl?: string }[] = [
        { key: 'slokaAudio', localId: sloka.media.slokaAudioLocalId, extUrl: sloka.media.slokaAudioUrl },
        { key: 'pravachanaAudio', localId: sloka.media.pravachanaAudioLocalId, extUrl: sloka.media.pravachanaAudioUrl },
        { key: 'image', localId: sloka.media.imageLocalId, extUrl: sloka.media.imageUrl },
        { key: 'video', localId: sloka.media.videoLocalId, extUrl: sloka.media.videoUrl },
      ];
      for (const entry of entries) {
        if (entry.localId) {
          const objUrl = await getMediaObjectUrl(entry.localId);
          if (objUrl) {
            next[entry.key] = objUrl;
            continue;
          }
        }
        if (entry.extUrl?.trim()) {
          next[entry.key] = entry.extUrl.trim();
        }
      }
      if (active) {
        setResolvedUrls(next);
        setImgFailed(false);
      }
    }
    void resolveAll();
    return () => {
      active = false;
    };
  }, [sloka.media, mediaVersion]);

  const hasSlokaAudio = hasMediaSlot(sloka.media, 'slokaAudio');
  const hasPravachana = hasMediaSlot(sloka.media, 'pravachanaAudio');
  const hasImage = hasMediaSlot(sloka.media, 'image');
  const hasVideo = hasMediaSlot(sloka.media, 'video');

  const isThisSlokaAudioActive =
    activeAudio?.slokaId === sloka.id && activeAudio.slot === 'slokaAudio';
  const isThisPravachanaActive =
    activeAudio?.slokaId === sloka.id && activeAudio.slot === 'pravachanaAudio';

  const isHighlighted = isThisSlokaAudioActive || isThisPravachanaActive;

  const handleSaveEdit = () => {
    const cleanTitle = draft.title.trim() || `Sloka ${slokaNumber}`;
    onUpdateSloka(sloka.id, {
      title: cleanTitle,
      telugu: draft.telugu,
      devanagari: draft.devanagari,
      transliteration: draft.transliteration,
      meaning: draft.meaning,
      notes: draft.notes,
    });
    setEditing(false);
  };

  const handleAddTable = (preset: TablePresetType) => {
    if (sloka.tables.length >= 10) return;
    onUpdateSloka(sloka.id, {
      tables: [...sloka.tables, createPresetTable(preset)],
    });
  };

  const handleUpdateTable = (tableId: string, updated: ReferenceTable) => {
    onUpdateSloka(sloka.id, {
      tables: sloka.tables.map((t) => (t.id === tableId ? updated : t)),
    });
  };

  const handleDeleteTable = (tableId: string) => {
    onUpdateSloka(sloka.id, {
      tables: sloka.tables.filter((t) => t.id !== tableId),
    });
  };

  const handlePreviewSlot = (slot: MediaSlotKey) => {
    const url = resolvedUrls[slot];
    if (!url) return;
    if (slot === 'image') {
      onOpenImage(url, sloka.media.imageName || sloka.title);
    } else if (slot === 'video') {
      onOpenVideo(url, sloka.media.videoName || sloka.title);
    } else {
      onToggleAudio(slot, url);
    }
  };

  return (
    <article
      id={`sloka-${sloka.id}`}
      data-testid={`sloka-card-${sloka.id}`}
      className={`sloka-print-card sacred-surface rounded-2xl p-5 sm:p-6 transition-colors ${
        isHighlighted ? 'ring-1 ring-[var(--accent)] border-[var(--accent)]' : ''
      }`}
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--hairline)]">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <span
            aria-label={`Sloka number ${slokaNumber}`}
            className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-mono-tabular text-xs font-semibold shrink-0 mt-0.5"
          >
            {slokaNumber}
          </span>
          <div className="min-w-0 flex-1">
            {showChapterContext && chapterTitle && (
              <div className="text-xs text-[var(--ink-muted)] mb-0.5">{chapterTitle}</div>
            )}
            {editing ? (
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="Sloka title or first line placeholder"
                aria-label="Sloka title"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--hairline-strong)] focus:border-[var(--accent)] text-base font-medium text-[var(--ink-primary)] focus:outline-none"
              />
            ) : (
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] leading-snug text-balance">
                {sloka.title}
              </h3>
            )}
          </div>
        </div>

        {/* File Management Icon Bar */}
        {isEditMode && (
          <div className="flex items-center gap-1 shrink-0 no-print" role="group" aria-label={`Manage Sloka ${slokaNumber}`}>
            {editing ? (
              <>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors sacred-focus min-h-[38px]"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft({
                      title: sloka.title,
                      telugu: sloka.telugu,
                      devanagari: sloka.devanagari,
                      transliteration: sloka.transliteration,
                      meaning: sloka.meaning,
                      notes: sloka.notes,
                    });
                    setEditing(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--hairline)] text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] transition-colors sacred-focus min-h-[38px]"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onMove('up')}
                  disabled={isFirst}
                  title="Move Up"
                  aria-label={`Move Sloka ${slokaNumber} up`}
                  className="p-2 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30 transition-colors sacred-focus min-h-[38px] min-w-[38px] flex items-center justify-center"
                >
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onMove('down')}
                  disabled={isLast}
                  title="Move Down"
                  aria-label={`Move Sloka ${slokaNumber} down`}
                  className="p-2 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30 transition-colors sacred-focus min-h-[38px] min-w-[38px] flex items-center justify-center"
                >
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenTransfer}
                  title="Transfer to Chapter"
                  aria-label={`Transfer Sloka ${slokaNumber} to another chapter`}
                  className="p-2 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-subtle)] transition-colors sacred-focus min-h-[38px] min-w-[38px] flex items-center justify-center"
                >
                  <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  title="Edit Text"
                  aria-label={`Edit text of Sloka ${slokaNumber}`}
                  className="p-2 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-subtle)] transition-colors sacred-focus min-h-[38px] min-w-[38px] flex items-center justify-center"
                >
                  <Edit3 className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onRequestDelete}
                  title="Delete Sloka"
                  aria-label={`Delete Sloka ${slokaNumber}`}
                  className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors sacred-focus min-h-[38px] min-w-[38px] flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Sloka Text Display / Edit Area */}
      <div className="py-5">
        {editing ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Telugu Script
              </span>
              <textarea
                rows={5}
                value={draft.telugu}
                onChange={(e) => setDraft((d) => ({ ...d, telugu: e.target.value }))}
                placeholder="తెలుగు శ్లోకం ఇక్కడ నమోదు చేయండి…"
                className="w-full p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--hairline-strong)] focus:border-[var(--accent)] font-telugu text-base leading-relaxed text-[var(--ink-primary)] focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Sanskrit (Devanagari)
              </span>
              <textarea
                rows={5}
                value={draft.devanagari}
                onChange={(e) => setDraft((d) => ({ ...d, devanagari: e.target.value }))}
                placeholder="देवनागरी श्लोक यहाँ लिखें…"
                className="w-full p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--hairline-strong)] focus:border-[var(--accent)] font-devanagari text-base leading-relaxed text-[var(--ink-primary)] focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                English Transliteration
              </span>
              <textarea
                rows={4}
                value={draft.transliteration}
                onChange={(e) => setDraft((d) => ({ ...d, transliteration: e.target.value }))}
                placeholder="IAST or readable English transliteration…"
                className="w-full p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--hairline-strong)] focus:border-[var(--accent)] text-sm leading-relaxed text-[var(--ink-primary)] focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Word-by-Word Meaning / Summary
              </span>
              <textarea
                rows={4}
                value={draft.meaning}
                onChange={(e) => setDraft((d) => ({ ...d, meaning: e.target.value }))}
                placeholder="Enter meaning or contemplation…"
                className="w-full p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--hairline-strong)] focus:border-[var(--accent)] text-sm leading-relaxed text-[var(--ink-primary)] focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5 md:col-span-2">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Chanting / Practice Notes
              </span>
              <textarea
                rows={2}
                value={draft.notes}
                onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
                placeholder="Swara reminders, breath pauses, or mudra cues…"
                className="w-full p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--hairline-strong)] focus:border-[var(--accent)] text-sm leading-relaxed text-[var(--ink-primary)] focus:outline-none"
              />
            </label>
          </div>
        ) : scriptLayout === 'tabbed' ? (
          <div>
            <div
              role="tablist"
              aria-label={`Script view for Sloka ${slokaNumber}`}
              className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] w-fit mb-4 no-print"
            >
              {(
                [
                  { id: 'telugu', label: 'Telugu' },
                  { id: 'devanagari', label: 'Devanagari' },
                  { id: 'transliteration', label: 'Transliteration' },
                  { id: 'meaning', label: 'Meaning & Notes' },
                ] as { id: ScriptTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap sacred-focus ${
                    activeTab === tab.id
                      ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'telugu' && (
              <div className="font-telugu text-lg sm:text-xl leading-[2.05] text-[var(--ink-primary)] whitespace-pre-wrap max-w-3xl">
                {sloka.telugu || 'No Telugu text added yet.'}
              </div>
            )}
            {activeTab === 'devanagari' && (
              <div className="font-devanagari text-lg sm:text-xl leading-[2.05] text-[var(--ink-primary)] whitespace-pre-wrap max-w-3xl">
                {sloka.devanagari || 'No Devanagari text added yet.'}
              </div>
            )}
            {activeTab === 'transliteration' && (
              <div className="text-base sm:text-lg leading-loose text-[var(--ink-secondary)] whitespace-pre-wrap max-w-3xl">
                {sloka.transliteration || 'No transliteration added yet.'}
              </div>
            )}
            {activeTab === 'meaning' && (
              <div className="space-y-3 max-w-3xl">
                <p className="text-[15px] leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap">
                  {sloka.meaning || 'No meaning added yet.'}
                </p>
                {sloka.notes && (
                  <p className="text-sm leading-relaxed text-[var(--ink-muted)] border-t border-[var(--hairline)] pt-3">
                    <span className="font-medium text-[var(--ink-secondary)]">Notes: </span>
                    {sloka.notes}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="text-xs font-medium tracking-wide text-[var(--ink-muted)] mb-2">
                  Telugu
                </div>
                <div className="font-telugu text-lg sm:text-[19px] leading-[2.0] text-[var(--ink-primary)] whitespace-pre-wrap">
                  {sloka.telugu || '—'}
                </div>
              </div>
              <div className="md:border-l md:border-[var(--hairline)] md:pl-6">
                <div className="text-xs font-medium tracking-wide text-[var(--ink-muted)] mb-2">
                  Sanskrit (Devanagari)
                </div>
                <div className="font-devanagari text-lg sm:text-[19px] leading-[2.0] text-[var(--ink-primary)] whitespace-pre-wrap">
                  {sloka.devanagari || '—'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[var(--hairline)]">
              <div>
                <div className="text-xs font-medium tracking-wide text-[var(--ink-muted)] mb-1.5">
                  Transliteration
                </div>
                <div className="text-[15px] leading-relaxed text-[var(--ink-secondary)] whitespace-pre-wrap">
                  {sloka.transliteration || '—'}
                </div>
              </div>
              <div className="md:border-l md:border-[var(--hairline)] md:pl-6 space-y-2.5">
                <div>
                  <div className="text-xs font-medium tracking-wide text-[var(--ink-muted)] mb-1.5">
                    Meaning & Contemplation
                  </div>
                  <p className="text-[15px] leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap">
                    {sloka.meaning || '—'}
                  </p>
                </div>
                {sloka.notes && (
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)] pt-2 border-t border-[var(--hairline)]">
                    <span className="font-medium text-[var(--ink-secondary)]">Notes: </span>
                    {sloka.notes}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Inline Sloka Diagram Thumbnail if attached */}
        {!editing && hasImage && resolvedUrls.image && !imgFailed && (
          <div className="mt-5 pt-4 border-t border-[var(--hairline)] flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              type="button"
              onClick={() => onOpenImage(resolvedUrls.image!, sloka.media.imageName || sloka.title)}
              aria-label={`View full size image for Sloka ${slokaNumber}`}
              className="group relative w-full sm:w-44 h-32 rounded-xl overflow-hidden border border-[var(--hairline)] bg-[var(--bg-subtle)] shrink-0 sacred-focus"
            >
              <img
                src={resolvedUrls.image}
                alt={sloka.media.imageName || `Visual diagram for ${sloka.title}`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-[var(--ink-muted)]">Attached Diagram</div>
              <div className="text-sm font-medium text-[var(--ink-primary)] mt-0.5 truncate">
                {sloka.media.imageName || 'Sloka Visual Reference'}
              </div>
              <button
                type="button"
                onClick={() => onOpenImage(resolvedUrls.image!, sloka.media.imageName || sloka.title)}
                className="mt-2 text-xs font-medium text-[var(--accent)] hover:underline sacred-focus no-print"
              >
                Open zoomable viewer
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Unified Media & Action Icon Bar */}
      <div className="pt-4 border-t border-[var(--hairline)] no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Sloka Audio */}
            <button
              type="button"
              title={hasSlokaAudio ? (isThisSlokaAudioActive && activeAudio.isPlaying ? 'Pause Sloka Audio' : 'Play Sloka Audio') : 'No Sloka Audio uploaded yet'}
              aria-label={`Sloka Audio for ${slokaNumber}`}
              onClick={() => {
                if (hasSlokaAudio && resolvedUrls.slokaAudio) {
                  onToggleAudio('slokaAudio', resolvedUrls.slokaAudio);
                } else if (isEditMode) {
                  setUploadOpen(true);
                }
              }}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors sacred-focus min-h-[44px] whitespace-nowrap ${
                hasSlokaAudio
                  ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                  : 'border border-[var(--hairline)] text-[var(--ink-muted)] opacity-75 hover:opacity-100 hover:border-[var(--hairline-strong)]'
              }`}
            >
              {isThisSlokaAudioActive && activeAudio.isPlaying ? (
                <Pause className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Sloka Audio</span>
            </button>

            {/* 2. Practice Repeater */}
            <div className="relative">
              <button
                type="button"
                title="Practice Repeater settings"
                aria-expanded={repeatMenuOpen}
                aria-label={`Practice Repeater for Sloka ${slokaNumber}`}
                onClick={() => setRepeatMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors sacred-focus min-h-[44px] whitespace-nowrap ${
                  repeatCount !== 1 || pauseGap > 0
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/40'
                    : 'border border-[var(--hairline)] text-[var(--ink-secondary)] hover:border-[var(--hairline-strong)]'
                }`}
              >
                <Repeat className="w-4 h-4" aria-hidden="true" />
                <span className="font-mono-tabular">
                  {repeatCount === 'infinite' ? '∞' : `${repeatCount}x`}
                  {pauseGap > 0 ? ` · ${pauseGap}s` : ''}
                </span>
              </button>

              {repeatMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setRepeatMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    role="dialog"
                    aria-label="Practice Repeater Options"
                    className="absolute left-0 bottom-full mb-2 w-72 z-30 rounded-xl bg-[var(--bg-surface)] border border-[var(--hairline-strong)] shadow-xl p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--ink-primary)]">
                        Practice Repeater
                      </span>
                      <button
                        type="button"
                        onClick={() => setRepeatMenuOpen(false)}
                        aria-label="Close repeater options"
                        className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div>
                      <div className="text-xs text-[var(--ink-muted)] mb-1.5">Repeat count</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {REPEAT_OPTIONS.map((opt) => (
                          <button
                            key={String(opt.value)}
                            type="button"
                            onClick={() => onChangeRepeat(opt.value)}
                            className={`py-2 rounded-lg text-xs font-mono-tabular font-medium transition-colors sacred-focus ${
                              repeatCount === opt.value
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-[var(--ink-muted)] mb-1.5">
                        Pause gap between chants
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {GAP_OPTIONS.map((gap) => (
                          <button
                            key={gap}
                            type="button"
                            onClick={() => onChangeGap(gap)}
                            className={`py-2 rounded-lg text-xs font-mono-tabular font-medium transition-colors sacred-focus ${
                              pauseGap === gap
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {gap}s
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-[var(--ink-muted)] mb-1.5">Playback speed</div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {SPEED_OPTIONS.map((spd) => (
                          <button
                            key={spd}
                            type="button"
                            onClick={() => onChangeSpeed(spd)}
                            className={`py-1.5 rounded-lg text-xs font-mono-tabular font-medium transition-colors sacred-focus ${
                              playbackSpeed === spd
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {spd}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 3. Image Viewer */}
            <button
              type="button"
              title={hasImage ? 'View Sloka Image' : 'No Sloka Image uploaded yet'}
              aria-label={`View image for Sloka ${slokaNumber}`}
              onClick={() => {
                if (hasImage && resolvedUrls.image) {
                  onOpenImage(resolvedUrls.image, sloka.media.imageName || sloka.title);
                } else if (isEditMode) {
                  setUploadOpen(true);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors sacred-focus min-h-[44px] whitespace-nowrap ${
                hasImage
                  ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                  : 'border border-[var(--hairline)] text-[var(--ink-muted)] opacity-75 hover:opacity-100 hover:border-[var(--hairline-strong)]'
              }`}
            >
              <ImageIcon className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Image</span>
            </button>

            {/* 4. Pravachana Audio */}
            <button
              type="button"
              title={hasPravachana ? 'Listen to Pravachana discourse' : 'No Pravachana Audio uploaded yet'}
              aria-label={`Pravachana Audio for Sloka ${slokaNumber}`}
              onClick={() => {
                if (hasPravachana && resolvedUrls.pravachanaAudio) {
                  onToggleAudio('pravachanaAudio', resolvedUrls.pravachanaAudio);
                } else if (isEditMode) {
                  setUploadOpen(true);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors sacred-focus min-h-[44px] whitespace-nowrap ${
                hasPravachana
                  ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                  : 'border border-[var(--hairline)] text-[var(--ink-muted)] opacity-75 hover:opacity-100 hover:border-[var(--hairline-strong)]'
              }`}
            >
              {isThisPravachanaActive && activeAudio.isPlaying ? (
                <Pause className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Mic className="w-4 h-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Pravachana</span>
            </button>

            {/* 5. Flow Video Player */}
            <button
              type="button"
              title={hasVideo ? 'Watch Flow Video' : 'No Video uploaded yet'}
              aria-label={`Flow Video for Sloka ${slokaNumber}`}
              onClick={() => {
                if (hasVideo && resolvedUrls.video) {
                  onOpenVideo(resolvedUrls.video, sloka.media.videoName || sloka.title);
                } else if (isEditMode) {
                  setUploadOpen(true);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors sacred-focus min-h-[44px] whitespace-nowrap ${
                hasVideo
                  ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white'
                  : 'border border-[var(--hairline)] text-[var(--ink-muted)] opacity-75 hover:opacity-100 hover:border-[var(--hairline-strong)]'
              }`}
            >
              <Film className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Video</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isEditMode && (
              <>
                <button
                  type="button"
                  title="Upload or attach media files"
                  aria-expanded={uploadOpen}
                  aria-label={`Upload media for Sloka ${slokaNumber}`}
                  onClick={() => setUploadOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors sacred-focus min-h-[44px] whitespace-nowrap ${
                    uploadOpen
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-surface)]'
                      : 'border border-[var(--hairline-strong)] text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                  }`}
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Upload</span>
                </button>
                <AddTableMenu onAdd={handleAddTable} label="Add Table" />
              </>
            )}
          </div>
        </div>

        {/* Inline Mini Audio Progress Bar (Sloka Audio or Pravachana) */}
        {(isThisSlokaAudioActive || isThisPravachanaActive) && activeAudio && (
          <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[var(--accent)] whitespace-nowrap">
              {isThisPravachanaActive ? 'Pravachana' : 'Sloka Audio'}
            </span>
            {activeAudio.gapRemaining > 0 ? (
              <span className="text-xs font-mono-tabular text-[var(--ink-secondary)]">
                Pause gap: {activeAudio.gapRemaining}s before repeat…
              </span>
            ) : (
              <>
                <span className="text-xs font-mono-tabular text-[var(--ink-muted)]">
                  {formatTime(activeAudio.currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={activeAudio.duration || 1}
                  step={0.1}
                  value={activeAudio.currentTime}
                  onChange={(e) => onSeekAudio(Number(e.target.value))}
                  aria-label="Audio progress"
                  className="sacred-slider flex-1 min-w-[100px] h-1.5"
                />
                <span className="text-xs font-mono-tabular text-[var(--ink-muted)]">
                  {formatTime(activeAudio.duration)}
                </span>
              </>
            )}
            {isThisSlokaAudioActive && (
              <span className="text-xs font-mono-tabular text-[var(--ink-secondary)] whitespace-nowrap">
                Rep {activeAudio.currentRep}
                {repeatCount === 'infinite' ? '/∞' : `/${repeatCount}`}
              </span>
            )}
            <select
              value={playbackSpeed}
              onChange={(e) => onChangeSpeed(Number(e.target.value) as PlaybackSpeed)}
              aria-label="Playback speed"
              className="bg-[var(--bg-surface)] border border-[var(--hairline)] rounded-md px-2 py-1 text-xs font-mono-tabular text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              {SPEED_OPTIONS.map((spd) => (
                <option key={spd} value={spd}>
                  {spd}x
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Inline Upload Hub Drawer */}
        {uploadOpen && isEditMode && (
          <UploadHubDrawer
            slokaNumber={slokaNumber}
            media={sloka.media}
            resolvedUrls={resolvedUrls}
            onUploadFile={onUploadFile}
            onSaveUrl={onSaveMediaUrl}
            onRemoveSlot={onRemoveMediaSlot}
            onPreviewSlot={handlePreviewSlot}
            onClose={() => setUploadOpen(false)}
          />
        )}
      </div>

      {/* Structured Reference Tables (Pada-Artha, Nyasa, Checklists) */}
      {sloka.tables.length > 0 && (
        <div className="mt-2">
          {sloka.tables.map((table) => (
            <ReferenceTableBlock
              key={table.id}
              table={table}
              isEditMode={isEditMode}
              onChange={(updated) => handleUpdateTable(table.id, updated)}
              onDelete={() => handleDeleteTable(table.id)}
            />
          ))}
        </div>
      )}
    </article>
  );
}
