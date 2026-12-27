import React from 'react';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react';
import type { PlaybackSpeed } from '../types/playbook';
import { formatTime } from '../utils/playbookLogic';

interface ChapterPlayerBarProps {
  chapterTitle: string;
  activeSlokaLabel: string;
  playableCount: number;
  isPlaying: boolean;
  isChapterMode: boolean;
  autoScroll: boolean;
  currentTime: number;
  duration: number;
  playbackSpeed: PlaybackSpeed;
  onToggleChapterPlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleAutoScroll: () => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
}

export function ChapterPlayerBar({
  chapterTitle,
  activeSlokaLabel,
  playableCount,
  isPlaying,
  isChapterMode,
  autoScroll,
  currentTime,
  duration,
  playbackSpeed,
  onToggleChapterPlay,
  onPrev,
  onNext,
  onSeek,
  onToggleAutoScroll,
  onChangeSpeed,
}: ChapterPlayerBarProps) {
  return (
    <div
      role="region"
      aria-label="Continuous chapter audio player"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--hairline-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-md no-print"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
        {/* Left: Track info */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1 max-w-sm">
          <button
            type="button"
            onClick={onToggleChapterPlay}
            aria-label={isPlaying ? 'Pause chapter playback' : 'Play full chapter'}
            className="w-10 h-10 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center shrink-0 transition-colors sacred-focus"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
            )}
          </button>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-medium text-[var(--ink-primary)] truncate">
              {activeSlokaLabel || `Full Chapter: ${chapterTitle}`}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] truncate font-mono-tabular">
              {playableCount > 0
                ? `${playableCount} audio track${playableCount === 1 ? '' : 's'}${isChapterMode ? ' · Playing' : ''}`
                : 'Add audio to play sequentially'}
            </div>
          </div>
        </div>

        {/* Center: Transport + scrubber */}
        <div className="hidden md:flex items-center gap-3 flex-1 max-w-md">
          <button
            type="button"
            onClick={onPrev}
            disabled={playableCount <= 1}
            aria-label="Previous sloka track"
            className="p-2 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-35 sacred-focus"
          >
            <SkipBack className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="text-xs font-mono-tabular text-[var(--ink-muted)] w-9 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={currentTime}
            disabled={playableCount === 0}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Chapter track progress"
            className="sacred-slider flex-1 h-1.5"
          />
          <span className="text-xs font-mono-tabular text-[var(--ink-muted)] w-9">
            {formatTime(duration)}
          </span>
          <button
            type="button"
            onClick={onNext}
            disabled={playableCount <= 1}
            aria-label="Next sloka track"
            className="p-2 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-35 sacred-focus"
          >
            <SkipForward className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Right: Auto-scroll & speed */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoScroll}
            aria-pressed={autoScroll}
            title="Auto-scroll to active slokam"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors sacred-focus min-h-[38px] whitespace-nowrap ${
              autoScroll
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border border-[var(--hairline)] text-[var(--ink-secondary)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Auto-scroll</span>
          </button>

          <select
            value={playbackSpeed}
            onChange={(e) => onChangeSpeed(Number(e.target.value) as PlaybackSpeed)}
            aria-label="Global playback speed"
            className="bg-[var(--bg-canvas)] border border-[var(--hairline)] rounded-lg px-2 py-1.5 text-xs font-mono-tabular text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] min-h-[38px]"
          >
            <option value={0.75}>0.75x</option>
            <option value={1}>1x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
          </select>
        </div>
      </div>
    </div>
  );
}
