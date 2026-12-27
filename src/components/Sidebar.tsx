import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Edit2,
  PanelLeftClose,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Chapter, Sloka } from '../types/playbook';

interface SidebarProps {
  chapters: Chapter[];
  slokas: Sloka[];
  activeChapterId: string;
  isEditMode: boolean;
  isOpenDesktop: boolean;
  isOpenMobile: boolean;
  onSelectChapter: (chapterId: string) => void;
  onAddChapter: (title: string) => void;
  onRenameChapter: (chapterId: string, newTitle: string) => void;
  onMoveChapter: (chapterId: string, direction: 'up' | 'down') => void;
  onDeleteChapter: (chapterId: string) => void;
  onCloseDesktop: () => void;
  onCloseMobile: () => void;
}

export function Sidebar({
  chapters,
  slokas,
  activeChapterId,
  isEditMode,
  isOpenDesktop,
  isOpenMobile,
  onSelectChapter,
  onAddChapter,
  onRenameChapter,
  onMoveChapter,
  onDeleteChapter,
  onCloseDesktop,
  onCloseMobile,
}: SidebarProps) {
  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onAddChapter(trimmed);
    setNewTitle('');
    setAdding(false);
  };

  const commitRename = (chapterId: string) => {
    const trimmed = editDraft.trim();
    if (trimmed) {
      onRenameChapter(chapterId, trimmed);
    }
    setEditingId(null);
  };

  const renderContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-[var(--bg-elevated)] border-r border-[var(--hairline)]">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--hairline)]">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-wider uppercase text-[var(--ink-secondary)] whitespace-nowrap">
            Chapters
          </span>
          <span className="text-xs font-mono-tabular text-[var(--ink-muted)]">
            {chapters.length}
          </span>
        </div>
        <button
          type="button"
          onClick={isMobile ? onCloseMobile : onCloseDesktop}
          aria-label="Collapse chapters sidebar"
          className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors sacred-focus min-h-[38px] min-w-[38px] flex items-center justify-center"
        >
          {isMobile ? (
            <X className="w-4 h-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <nav
        aria-label="Mahanyasam chapters"
        className="flex-1 overflow-y-auto px-3 py-3 space-y-1"
      >
        {chapters.map((chapter, idx) => {
          const isActive = chapter.id === activeChapterId;
          const count = slokas.filter((s) => s.chapterId === chapter.id).length;
          const isEditing = editingId === chapter.id;

          return (
            <div
              key={chapter.id}
              className={`group rounded-lg transition-colors ${
                isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {isEditing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitRename(chapter.id);
                  }}
                  className="flex items-center gap-1 p-2"
                >
                  <input
                    type="text"
                    value={editDraft}
                    autoFocus
                    aria-label="Rename chapter"
                    onChange={(e) => setEditDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    className="flex-1 min-w-0 px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--accent)] text-sm text-[var(--ink-primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Save chapter name"
                    className="p-1.5 rounded bg-[var(--accent)] text-white"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectChapter(chapter.id);
                      if (isMobile) onCloseMobile();
                    }}
                    className="flex-1 min-w-0 text-left px-3 py-2.5 flex items-baseline gap-2.5 min-h-[44px] sacred-focus rounded-lg"
                  >
                    <span className="text-xs font-mono-tabular text-[var(--ink-muted)] shrink-0">
                      {idx + 1}.
                    </span>
                    <span
                      className={`text-sm truncate flex-1 ${
                        isActive ? 'font-semibold text-[var(--ink-primary)]' : 'font-medium'
                      }`}
                    >
                      {chapter.title}
                    </span>
                    <span className="text-xs font-mono-tabular text-[var(--ink-muted)] shrink-0">
                      {count}
                    </span>
                  </button>
                </div>
              )}

              {isEditMode && !isEditing && (
                <div
                  className={`flex items-center justify-end gap-0.5 px-2 pb-1.5 ${
                    isActive ? 'opacity-100' : 'opacity-80 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100'
                  } transition-opacity`}
                >
                  <button
                    type="button"
                    onClick={() => onMoveChapter(chapter.id, 'up')}
                    disabled={idx === 0}
                    title="Move chapter up"
                    aria-label={`Move chapter ${chapter.title} up`}
                    className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30 sacred-focus"
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveChapter(chapter.id, 'down')}
                    disabled={idx === chapters.length - 1}
                    title="Move chapter down"
                    aria-label={`Move chapter ${chapter.title} down`}
                    className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30 sacred-focus"
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(chapter.id);
                      setEditDraft(chapter.title);
                    }}
                    title="Rename chapter"
                    aria-label={`Rename chapter ${chapter.title}`}
                    className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--accent)] sacred-focus"
                  >
                    <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  {chapters.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteChapter(chapter.id)}
                      title="Delete chapter"
                      aria-label={`Delete chapter ${chapter.title}`}
                      className="p-1 rounded text-[var(--ink-muted)] hover:text-red-700 dark:hover:text-red-400 sacred-focus"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {isEditMode && (
        <div className="p-3 border-t border-[var(--hairline)]">
          {adding ? (
            <form onSubmit={handleCreate} className="space-y-2">
              <input
                type="text"
                autoFocus
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Panchamritam"
                aria-label="New chapter name"
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--hairline-strong)] focus:border-[var(--accent)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none min-h-[40px]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors sacred-focus min-h-[38px]"
                >
                  Add Chapter
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdding(false);
                    setNewTitle('');
                  }}
                  className="py-2 px-3 rounded-lg border border-[var(--hairline)] text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] transition-colors sacred-focus min-h-[38px]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-[var(--hairline-strong)] hover:border-[var(--accent)] text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors sacred-focus min-h-[44px]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Chapter / Tab
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-[65px] h-[calc(100dvh-65px)] transition-[width] duration-200 overflow-hidden no-print ${
          isOpenDesktop ? 'w-72' : 'w-0'
        }`}
      >
        {isOpenDesktop && <div className="w-72 h-full">{renderContent(false)}</div>}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="absolute inset-0 bg-black/45 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="absolute inset-y-0 left-0 w-[82vw] max-w-xs h-full shadow-2xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
