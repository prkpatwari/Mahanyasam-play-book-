import React, { useState } from 'react';
import {
  Film,
  Image as ImageIcon,
  Link2,
  Mic,
  Music,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { MediaSlotKey, SlokaMedia } from '../types/playbook';
import { isValidMediaUrl } from '../utils/playbookLogic';

interface UploadHubDrawerProps {
  slokaNumber: string;
  media: SlokaMedia;
  resolvedUrls: Partial<Record<MediaSlotKey, string>>;
  onUploadFile: (slot: MediaSlotKey, file: File) => Promise<void>;
  onSaveUrl: (slot: MediaSlotKey, url: string, label?: string) => void;
  onRemoveSlot: (slot: MediaSlotKey) => void;
  onPreviewSlot: (slot: MediaSlotKey) => void;
  onClose: () => void;
}

interface SlotConfig {
  key: MediaSlotKey;
  title: string;
  hint: string;
  accept: string;
  icon: React.ComponentType<{ className?: string }>;
  urlField: keyof SlokaMedia;
  nameField: keyof SlokaMedia;
  localField: keyof SlokaMedia;
}

const SLOTS: SlotConfig[] = [
  {
    key: 'slokaAudio',
    title: 'Sloka Audio',
    hint: 'MP3, WAV, M4A upload or direct URL',
    accept: 'audio/mpeg,audio/wav,audio/mp4,audio/x-m4a,audio/*',
    icon: Music,
    urlField: 'slokaAudioUrl',
    nameField: 'slokaAudioName',
    localField: 'slokaAudioLocalId',
  },
  {
    key: 'pravachanaAudio',
    title: 'Pravachana Audio',
    hint: 'Discourse MP3, WAV, M4A or URL',
    accept: 'audio/mpeg,audio/wav,audio/mp4,audio/x-m4a,audio/*',
    icon: Mic,
    urlField: 'pravachanaAudioUrl',
    nameField: 'pravachanaAudioName',
    localField: 'pravachanaAudioLocalId',
  },
  {
    key: 'image',
    title: 'Sloka Image',
    hint: 'PNG, JPG, WebP diagram or URL',
    accept: 'image/png,image/jpeg,image/webp,image/*',
    icon: ImageIcon,
    urlField: 'imageUrl',
    nameField: 'imageName',
    localField: 'imageLocalId',
  },
  {
    key: 'video',
    title: 'Flow Video',
    hint: 'MP4, WebM upload or direct / YouTube URL',
    accept: 'video/mp4,video/webm,video/*',
    icon: Film,
    urlField: 'videoUrl',
    nameField: 'videoName',
    localField: 'videoLocalId',
  },
];

export function UploadHubDrawer({
  slokaNumber,
  media,
  resolvedUrls,
  onUploadFile,
  onSaveUrl,
  onRemoveSlot,
  onPreviewSlot,
  onClose,
}: UploadHubDrawerProps) {
  const [urlDrafts, setUrlDrafts] = useState<Partial<Record<MediaSlotKey, string>>>({});
  const [errors, setErrors] = useState<Partial<Record<MediaSlotKey, string>>>({});
  const [busySlot, setBusySlot] = useState<MediaSlotKey | null>(null);

  const handleFileChange = async (slot: MediaSlotKey, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrors((prev) => ({ ...prev, [slot]: undefined }));
    setBusySlot(slot);
    try {
      await onUploadFile(slot, file);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [slot]: err instanceof Error ? err.message : 'Unable to save file locally.',
      }));
    } finally {
      setBusySlot(null);
    }
  };

  const handleUrlApply = (slot: MediaSlotKey) => {
    const value = (urlDrafts[slot] ?? '').trim();
    if (!value) {
      setErrors((prev) => ({ ...prev, [slot]: 'Enter a valid http(s) URL first.' }));
      return;
    }
    if (!isValidMediaUrl(value)) {
      setErrors((prev) => ({ ...prev, [slot]: 'URL must start with https:// or http://.' }));
      return;
    }
    setErrors((prev) => ({ ...prev, [slot]: undefined }));
    onSaveUrl(slot, value);
    setUrlDrafts((prev) => ({ ...prev, [slot]: '' }));
  };

  return (
    <div
      role="region"
      aria-label={`Upload hub for Sloka ${slokaNumber}`}
      className="mt-4 pt-4 border-t border-[var(--hairline-strong)] bg-[var(--bg-subtle)]/55 rounded-xl p-4 no-print"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h4 className="text-sm font-semibold text-[var(--ink-primary)]">
            Media & Attachment Hub · Sloka {slokaNumber}
          </h4>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            Uploaded files stay privately in this browser (IndexedDB); pasted URLs sync with cloud & shared links.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close upload hub"
          className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] transition-colors sacred-focus shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {SLOTS.map((slot) => {
          const Icon = slot.icon;
          const externalUrl = media[slot.urlField] as string | undefined;
          const localId = media[slot.localField] as string | undefined;
          const fileName = media[slot.nameField] as string | undefined;
          const activeUrl = resolvedUrls[slot.key];
          const hasItem = Boolean(externalUrl || localId);
          const errorMsg = errors[slot.key];

          return (
            <div
              key={slot.key}
              className="rounded-lg bg-[var(--bg-surface)] border border-[var(--hairline)] p-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      hasItem
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--ink-primary)]">
                      {slot.title}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)] truncate">
                      {hasItem ? fileName || externalUrl || 'Local file attached' : slot.hint}
                    </div>
                  </div>
                </div>

                {hasItem && (
                  <div className="flex items-center gap-1 shrink-0">
                    {activeUrl && (
                      <button
                        type="button"
                        onClick={() => onPreviewSlot(slot.key)}
                        className="px-2 py-1 rounded text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors sacred-focus"
                      >
                        Preview
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveSlot(slot.key)}
                      title={`Remove ${slot.title}`}
                      aria-label={`Remove ${slot.title}`}
                      className="p-1.5 rounded text-[var(--ink-muted)] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors sacred-focus"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {slot.key === 'image' && activeUrl && (
                <img
                  src={activeUrl}
                  alt={fileName || 'Attached sloka diagram preview'}
                  referrerPolicy="no-referrer"
                  className="w-full h-16 object-contain rounded-md border border-[var(--hairline)] bg-[var(--bg-subtle)]"
                />
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--hairline-strong)] text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer transition-colors min-h-[36px] whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  {busySlot === slot.key ? 'Saving…' : hasItem ? 'Replace File' : 'Upload File'}
                  <input
                    type="file"
                    accept={slot.accept}
                    onChange={(e) => void handleFileChange(slot.key, e)}
                    className="sr-only"
                  />
                </label>

                <div className="flex items-center gap-1 flex-1 min-w-[160px]">
                  <input
                    type="url"
                    value={urlDrafts[slot.key] ?? ''}
                    onChange={(e) =>
                      setUrlDrafts((prev) => ({ ...prev, [slot.key]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleUrlApply(slot.key);
                      }
                    }}
                    placeholder="Paste https:// link…"
                    aria-label={`${slot.title} URL`}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)] min-h-[36px]"
                  />
                  <button
                    type="button"
                    onClick={() => handleUrlApply(slot.key)}
                    title="Attach URL"
                    aria-label={`Attach ${slot.title} URL`}
                    className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--accent)] hover:text-white text-[var(--ink-secondary)] text-xs font-medium transition-colors sacred-focus min-h-[36px]"
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs text-red-700 dark:text-red-400" role="alert">
                  {errorMsg}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
