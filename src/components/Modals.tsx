import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Link2,
  Printer,
  RotateCcw,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Chapter, CloudUser, PlaybookData } from '../types/playbook';
import { encodePlaybookToHash, isYoutubeUrl } from '../utils/playbookLogic';

interface TransferModalProps {
  slokaNumber: string;
  slokaTitle: string;
  currentChapterId: string;
  chapters: Chapter[];
  onTransfer: (targetChapterId: string) => void;
  onClose: () => void;
}

export function TransferModal({
  slokaNumber,
  slokaTitle,
  currentChapterId,
  chapters,
  onTransfer,
  onClose,
}: TransferModalProps) {
  const otherChapters = chapters.filter((c) => c.id !== currentChapterId);
  const [targetId, setTargetId] = useState(otherChapters[0]?.id ?? '');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Transfer Sloka to Chapter"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--hairline-strong)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
              Transfer Sloka {slokaNumber}
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] mt-1 line-clamp-2">
              {slokaTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transfer dialog"
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {otherChapters.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)] py-4">
            Create another chapter tab first to transfer this slokam.
          </p>
        ) : (
          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Destination Chapter (all attached media & tables move together)
              </span>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--hairline-strong)] text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] min-h-[44px]"
              >
                {chapters.map((ch, idx) => (
                  <option key={ch.id} value={ch.id} disabled={ch.id === currentChapterId}>
                    {idx + 1}. {ch.title} {ch.id === currentChapterId ? '(current)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[var(--hairline)] text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!targetId}
                onClick={() => {
                  if (targetId) onTransfer(targetId);
                  onClose();
                }}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium disabled:opacity-50 min-h-[42px]"
              >
                Move Sloka
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[var(--bg-surface)] border border-[var(--hairline-strong)] p-6 shadow-2xl">
        <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)] mb-2">
          {title}
        </h2>
        <p className="text-sm text-[var(--ink-secondary)] leading-relaxed mb-6">
          {description}
        </p>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[var(--hairline)] text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] min-h-[42px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-medium min-h-[42px]"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface LightboxSlide {
  url: string;
  caption: string;
}

interface ImageLightboxProps {
  slides: LightboxSlide[];
  initialIndex: number;
  onClose: () => void;
}

export function ImageLightbox({ slides, initialIndex, onClose }: ImageLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const touchStartX = useRef<number | null>(null);

  const current = slides[index] ?? slides[0];
  if (!current) return null;

  const goPrev = () => {
    setZoom(1);
    setIndex((i) => (i - 1 + slides.length) % slides.length);
  };
  const goNext = () => {
    setZoom(1);
    setIndex((i) => (i + 1) % slides.length);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sloka image viewer"
      className="fixed inset-0 z-50 flex flex-col bg-black/90 text-white"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || slides.length <= 1) return;
        const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        if (delta > 50) goPrev();
        if (delta < -50) goNext();
        touchStartX.current = null;
      }}
    >
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 border-b border-white/10">
        <div className="min-w-0">
          <div className="text-sm font-medium truncate">{current.caption}</div>
          {slides.length > 1 && (
            <div className="text-xs text-white/60 font-mono-tabular">
              {index + 1} / {slides.length}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
            aria-label="Zoom out"
            className="p-2 rounded-lg hover:bg-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="text-xs font-mono-tabular w-11 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
            aria-label="Zoom in"
            className="p-2 rounded-lg hover:bg-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Reset zoom"
            className="p-2 rounded-lg hover:bg-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image viewer"
            className="p-2 rounded-lg hover:bg-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center ml-1"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8">
        {slides.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous image"
            className="absolute left-3 sm:left-6 z-10 p-3 rounded-full bg-black/60 hover:bg-black/80 text-white"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        <img
          src={current.url}
          alt={current.caption}
          referrerPolicy="no-referrer"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          className="max-h-[78vh] max-w-full rounded-lg object-contain transition-transform duration-200"
        />

        {slides.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next image"
            className="absolute right-3 sm:right-6 z-10 p-3 rounded-full bg-black/60 hover:bg-black/80 text-white"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

interface VideoPlayerModalProps {
  url: string;
  title: string;
  onClose: () => void;
}

export function VideoPlayerModal({ url, title, onClose }: VideoPlayerModalProps) {
  const youtubeEmbed = isYoutubeUrl(url);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Video player: ${title}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-[var(--bg-surface)] border border-[var(--hairline-strong)] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--hairline)]">
          <h2 className="text-sm sm:text-base font-semibold text-[var(--ink-primary)] truncate">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video player"
            className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="bg-black aspect-video w-full">
          {youtubeEmbed ? (
            <iframe
              src={youtubeEmbed}
              title={title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video src={url} controls playsInline className="w-full h-full object-contain">
              Your browser does not support HTML5 video playback.
            </video>
          )}
        </div>
      </div>
    </div>
  );
}

interface SharePlaybookModalProps {
  playbook: PlaybookData;
  user: CloudUser | null;
  onSignIn: () => Promise<void>;
  onPublishCloudShare: () => Promise<string>;
  onImportJson: (rawJson: string) => boolean;
  onPrint: () => void;
  onClose: () => void;
}

export function SharePlaybookModal({
  playbook,
  user,
  onSignIn,
  onPublishCloudShare,
  onImportJson,
  onPrint,
  onClose,
}: SharePlaybookModalProps) {
  const [cloudShareUrl, setCloudShareUrl] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const buildHashShareUrl = (): string => {
    const encoded = encodePlaybookToHash(playbook);
    return `${window.location.origin}${window.location.pathname}?mode=view#pb=${encoded}`;
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setErrorMessage('Clipboard access was denied. Select and copy the link manually.');
    }
  };

  const handleCloudPublish = async () => {
    setErrorMessage('');
    setStatusMessage('');
    setPublishing(true);
    try {
      const shareId = await onPublishCloudShare();
      const url = `${window.location.origin}${window.location.pathname}?share=${shareId}&mode=view`;
      setCloudShareUrl(url);
      setStatusMessage('Read-only cloud link published.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to publish cloud link.');
    } finally {
      setPublishing(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(playbook, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${playbook.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Backup downloaded as JSON.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result ?? ''));
      if (ok) {
        setStatusMessage('Playbook backup imported successfully.');
        setErrorMessage('');
      } else {
        setErrorMessage('Invalid playbook JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const instantUrl = buildHashShareUrl();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share and backup playbook"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-[var(--bg-surface)] border border-[var(--hairline-strong)] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
              Share Playbook
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] mt-1">
              Share a read-only copy for parayanam or back up your entire book structure.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Cloud Share (Firestore) */}
        <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--hairline)] p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
            <Cloud className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Short Cloud Read-Only Link</span>
          </div>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            Saves a clean read-only snapshot to Firebase Firestore so recipients can open a short link on any device with no sign-in needed.
          </p>

          {!user ? (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors min-h-[40px]"
            >
              Sign in with Google to Publish
            </button>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handleCloudPublish()}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium disabled:opacity-60 min-h-[40px]"
              >
                {publishing ? 'Publishing Snapshot…' : 'Generate Cloud Share Link'}
              </button>

              {cloudShareUrl && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={cloudShareUrl}
                    aria-label="Cloud share link"
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--hairline)] text-xs font-mono-tabular text-[var(--ink-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy(cloudShareUrl, 'cloud')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--hairline-strong)] text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] min-h-[38px]"
                  >
                    {copiedKey === 'cloud' ? (
                      <Check className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {copiedKey === 'cloud' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Instant URL State Share */}
        <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--hairline)] p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
            <Link2 className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Instant Self-Contained Link</span>
          </div>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            Embeds chapters, sloka texts, meanings, tables, and media URLs directly in the link.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={instantUrl}
              aria-label="Instant URL share link"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--hairline)] text-xs font-mono-tabular text-[var(--ink-primary)]"
            />
            <button
              type="button"
              onClick={() => void handleCopy(instantUrl, 'hash')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--hairline-strong)] text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] min-h-[38px]"
            >
              {copiedKey === 'hash' ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {copiedKey === 'hash' ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        {/* Backup / Print Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[44px]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export JSON
          </button>

          <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer min-h-[44px]">
            <Upload className="w-4 h-4" aria-hidden="true" />
            Import JSON
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              onClose();
              setTimeout(onPrint, 120);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[44px]"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Print / PDF
          </button>
        </div>

        {statusMessage && (
          <p className="text-xs text-[var(--accent)] font-medium" role="status">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p className="text-xs text-red-700 dark:text-red-400" role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
}
