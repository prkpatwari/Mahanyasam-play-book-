import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Columns2,
  Copy,
  Edit3,
  Eye,
  LogOut,
  Menu,
  Moon,
  PanelLeftOpen,
  Play,
  Plus,
  Search,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import type {
  Chapter,
  CloudUser,
  MediaFilter,
  MediaSlotKey,
  PauseGap,
  PlaybackSpeed,
  PlaybookData,
  ReferenceTable,
  RepeatCount,
  ScriptLayoutMode,
  Sloka,
  TablePresetType,
} from './types/playbook';
import {
  createPresetTable,
  decodePlaybookFromHash,
  filterSlokas,
  formatSlokaNumber,
  generateSafeId,
  getChapterSlokas,
  getSortedChapters,
  hasMediaSlot,
  moveChapter,
  moveSloka,
  normalizeChapterOrders,
  normalizeSlokaOrders,
  transferSlokaToChapter,
  validateImportedPlaybook,
} from './utils/playbookLogic';
import { HERO_BANNER_IMAGE } from './data/seedPlaybook';
import { loadLocalPlaybook, loadReaderPrefs, saveLocalPlaybook, saveReaderPrefs } from './lib/storage';
import { deleteMediaFile, getMediaObjectUrl, saveMediaFile } from './lib/mediaStore';
import {
  fetchSharedSnapshot,
  loadLatestCloudPlaybook,
  publishSharedSnapshot,
  savePlaybookToCloud,
  signInWithGoogle,
  signOutCloud,
  subscribeAuth,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { SlokaCard, type ActiveAudioInfo } from './components/SlokaCard';
import { AddTableMenu, ReferenceTableBlock } from './components/ReferenceTableBlock';
import {
  ConfirmDialog,
  ImageLightbox,
  SharePlaybookModal,
  TransferModal,
  VideoPlayerModal,
  type LightboxSlide,
} from './components/Modals';
import { ChapterPlayerBar } from './components/ChapterPlayerBar';

function PlaybookWorkspace() {
  const initialPrefs = useMemo(() => loadReaderPrefs(), []);
  const [playbook, setPlaybook] = useState<PlaybookData>(() => loadLocalPlaybook());
  const [activeChapterId, setActiveChapterId] = useState<string>(() => {
    const initialPb = loadLocalPlaybook();
    const sorted = getSortedChapters(initialPb.chapters);
    if (initialPrefs.activeChapterId && sorted.some((c) => c.id === initialPrefs.activeChapterId)) {
      return initialPrefs.activeChapterId;
    }
    return sorted[0]?.id ?? '';
  });

  // Modes & Preferences
  const [darkMode, setDarkMode] = useState<boolean>(initialPrefs.darkMode);
  const [scriptLayout, setScriptLayout] = useState<ScriptLayoutMode>(initialPrefs.scriptLayout);
  const [autoScroll, setAutoScroll] = useState<boolean>(initialPrefs.autoScroll);
  const [isViewMode, setIsViewMode] = useState<boolean>(false);
  const [isSharedPreview, setIsSharedPreview] = useState<boolean>(false);
  const [loadingShared, setLoadingShared] = useState<boolean>(false);
  const [sidebarDesktopOpen, setSidebarDesktopOpen] = useState<boolean>(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState<boolean>(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');

  // Audio & Repeater State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const gapTimerRef = useRef<number | null>(null);
  const [repeatCount, setRepeatCount] = useState<RepeatCount>(1);
  const [pauseGap, setPauseGap] = useState<PauseGap>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [activeAudio, setActiveAudio] = useState<ActiveAudioInfo | null>(null);
  const [isChapterPlayMode, setIsChapterPlayMode] = useState<boolean>(false);
  const [mediaVersion, setMediaVersion] = useState<number>(0);

  // Modals & Notices
  const [transferSlokaId, setTransferSlokaId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [lightboxState, setLightboxState] = useState<{ slides: LightboxSlide[]; index: number } | null>(null);
  const [videoState, setVideoState] = useState<{ url: string; title: string } | null>(null);
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string>('');
  const [editingChapterDesc, setEditingChapterDesc] = useState<boolean>(false);

  // Cloud Sync State
  const [user, setUser] = useState<CloudUser | null>(null);
  const [cloudBusy, setCloudBusy] = useState<boolean>(false);
  const [cloudStatus, setCloudStatus] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  // Sync Dark / Sandhya Reading Mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Persist reader preferences
  useEffect(() => {
    saveReaderPrefs({ darkMode, scriptLayout, autoScroll, activeChapterId });
  }, [darkMode, scriptLayout, autoScroll, activeChapterId]);

  // Persist playbook locally (only when not viewing someone else's shared snapshot)
  useEffect(() => {
    if (!isSharedPreview) {
      saveLocalPlaybook(playbook);
    }
  }, [playbook, isSharedPreview]);

  // Subscribe to Firebase Auth
  useEffect(() => {
    return subscribeAuth((nextUser) => {
      setUser(nextUser);
    });
  }, []);

  // Check URL for shared read-only links (?share=<id> or #pb=<encoded>)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get('share');
    const modeParam = params.get('mode');
    const hash = window.location.hash;

    if (modeParam === 'view') {
      setIsViewMode(true);
    }

    if (shareId) {
      setLoadingShared(true);
      void fetchSharedSnapshot(shareId)
        .then((remote) => {
          if (remote) {
            setPlaybook(remote);
            setActiveChapterId(getSortedChapters(remote.chapters)[0]?.id ?? '');
            setIsSharedPreview(true);
            setIsViewMode(true);
          } else {
            showToast('Shared playbook link was not found.');
          }
        })
        .catch(() => {
          showToast('Unable to load shared playbook right now.');
        })
        .finally(() => setLoadingShared(false));
      return;
    }

    if (hash.startsWith('#pb=')) {
      const encoded = hash.slice(4);
      const decoded = decodePlaybookFromHash(encoded);
      if (decoded) {
        setPlaybook(decoded);
        setActiveChapterId(getSortedChapters(decoded.chapters)[0]?.id ?? '');
        setIsSharedPreview(true);
        setIsViewMode(true);
      } else {
        showToast('Shared link could not be decoded.');
      }
    }
  }, [showToast]);

  // Global Escape handler for modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTransferSlokaId(null);
        setConfirmState(null);
        setLightboxState(null);
        setVideoState(null);
        setShareOpen(false);
        setSidebarMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const sortedChapters = useMemo(() => getSortedChapters(playbook.chapters), [playbook.chapters]);
  const activeChapter = useMemo(
    () => sortedChapters.find((c) => c.id === activeChapterId) ?? sortedChapters[0],
    [sortedChapters, activeChapterId],
  );
  const activeChapterIndex = Math.max(
    0,
    sortedChapters.findIndex((c) => c.id === activeChapter?.id),
  );

  const chapterIndexById = useMemo(
    () => new Map(sortedChapters.map((c, i) => [c.id, i])),
    [sortedChapters],
  );

  const slokaOrderById = useMemo(() => {
    const map = new Map<string, number>();
    for (const ch of sortedChapters) {
      getChapterSlokas(playbook.slokas, ch.id).forEach((s, idx) => {
        map.set(s.id, idx);
      });
    }
    return map;
  }, [sortedChapters, playbook.slokas]);

  const isGlobalFiltering = Boolean(searchQuery.trim() || mediaFilter !== 'all');

  const displayedSlokas = useMemo(() => {
    if (isGlobalFiltering) {
      return filterSlokas(playbook.slokas, sortedChapters, searchQuery, mediaFilter, 'all');
    }
    if (!activeChapter) return [];
    return getChapterSlokas(playbook.slokas, activeChapter.id);
  }, [isGlobalFiltering, playbook.slokas, sortedChapters, searchQuery, mediaFilter, activeChapter]);

  const playableChapterSlokas = useMemo(() => {
    if (!activeChapter) return [];
    return getChapterSlokas(playbook.slokas, activeChapter.id).filter((s) =>
      hasMediaSlot(s.media, 'slokaAudio'),
    );
  }, [activeChapter, playbook.slokas]);

  // Clear pending pause gap timer helper
  const clearGapTimer = useCallback(() => {
    if (gapTimerRef.current !== null) {
      window.clearInterval(gapTimerRef.current);
      gapTimerRef.current = null;
    }
  }, []);

  // Resolve playable URL for a sloka audio slot
  const resolveAudioUrl = useCallback(
    async (sloka: Sloka, slot: 'slokaAudio' | 'pravachanaAudio'): Promise<string | null> => {
      const localId =
        slot === 'slokaAudio' ? sloka.media.slokaAudioLocalId : sloka.media.pravachanaAudioLocalId;
      const extUrl =
        slot === 'slokaAudio' ? sloka.media.slokaAudioUrl : sloka.media.pravachanaAudioUrl;
      if (localId) {
        const localUrl = await getMediaObjectUrl(localId);
        if (localUrl) return localUrl;
      }
      return extUrl?.trim() || null;
    },
    [],
  );

  // Apply playback speed to audio element whenever changed
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  // Auto-scroll to currently playing slokam
  useEffect(() => {
    if (!autoScroll || !activeAudio?.slokaId || !activeAudio.isPlaying) return;
    const el = document.getElementById(`sloka-${activeAudio.slokaId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [autoScroll, activeAudio?.slokaId, activeAudio?.isPlaying]);

  const startSlokaTrack = useCallback(
    (slokaId: string, slot: 'slokaAudio' | 'pravachanaAudio', url: string, rep = 1) => {
      const audio = audioRef.current;
      if (!audio) return;
      clearGapTimer();
      audio.src = url;
      audio.playbackRate = playbackSpeed;
      setActiveAudio({
        slokaId,
        slot,
        isPlaying: true,
        currentTime: 0,
        duration: 0,
        currentRep: rep,
        gapRemaining: 0,
      });
      void audio.play().catch(() => {
        showToast('Could not play this audio source. Verify the file or URL.');
        setActiveAudio((prev) => (prev ? { ...prev, isPlaying: false } : null));
      });
    },
    [clearGapTimer, playbackSpeed, showToast],
  );

  const handleToggleAudio = useCallback(
    (slokaId: string, slot: 'slokaAudio' | 'pravachanaAudio', url: string) => {
      const audio = audioRef.current;
      if (!audio) return;
      if (activeAudio?.slokaId === slokaId && activeAudio.slot === slot) {
        clearGapTimer();
        if (activeAudio.isPlaying) {
          audio.pause();
          setActiveAudio((prev) => (prev ? { ...prev, isPlaying: false, gapRemaining: 0 } : null));
        } else {
          audio.playbackRate = playbackSpeed;
          void audio.play().catch(() => undefined);
          setActiveAudio((prev) => (prev ? { ...prev, isPlaying: true, gapRemaining: 0 } : null));
        }
        return;
      }
      setIsChapterPlayMode(false);
      startSlokaTrack(slokaId, slot, url, 1);
    },
    [activeAudio, clearGapTimer, playbackSpeed, startSlokaTrack],
  );

  const playChapterIndex = useCallback(
    async (index: number) => {
      const list = playableChapterSlokas;
      if (list.length === 0) {
        showToast('Attach Sloka Audio to at least one verse in this chapter.');
        return;
      }
      const wrapped = ((index % list.length) + list.length) % list.length;
      const target = list[wrapped];
      const url = await resolveAudioUrl(target, 'slokaAudio');
      if (!url) {
        showToast(`No accessible audio found for "${target.title}".`);
        return;
      }
      setIsChapterPlayMode(true);
      startSlokaTrack(target.id, 'slokaAudio', url, 1);
    },
    [playableChapterSlokas, resolveAudioUrl, showToast, startSlokaTrack],
  );

  const handleToggleChapterPlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (activeAudio?.slot === 'slokaAudio' && activeAudio.isPlaying) {
      clearGapTimer();
      audio.pause();
      setActiveAudio((prev) => (prev ? { ...prev, isPlaying: false, gapRemaining: 0 } : null));
      return;
    }
    if (activeAudio?.slot === 'slokaAudio' && !activeAudio.isPlaying && isChapterPlayMode) {
      void audio.play().catch(() => undefined);
      setActiveAudio((prev) => (prev ? { ...prev, isPlaying: true } : null));
      return;
    }
    void playChapterIndex(0);
  }, [activeAudio, clearGapTimer, isChapterPlayMode, playChapterIndex]);

  const handleChapterPrev = useCallback(() => {
    const currentIdx = playableChapterSlokas.findIndex((s) => s.id === activeAudio?.slokaId);
    void playChapterIndex(currentIdx <= 0 ? playableChapterSlokas.length - 1 : currentIdx - 1);
  }, [activeAudio?.slokaId, playableChapterSlokas, playChapterIndex]);

  const handleChapterNext = useCallback(() => {
    const currentIdx = playableChapterSlokas.findIndex((s) => s.id === activeAudio?.slokaId);
    void playChapterIndex(currentIdx === -1 ? 0 : currentIdx + 1);
  }, [activeAudio?.slokaId, playableChapterSlokas, playChapterIndex]);

  const handleSeekAudio = useCallback((time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setActiveAudio((prev) => (prev ? { ...prev, currentTime: time } : null));
    }
  }, []);

  // Refs so audio event listeners always read fresh repeat / gap / chapter state
  const repeatStateRef = useRef({
    repeatCount,
    pauseGap,
    isChapterPlayMode,
    activeAudio,
    playableChapterSlokas,
  });
  repeatStateRef.current = {
    repeatCount,
    pauseGap,
    isChapterPlayMode,
    activeAudio,
    playableChapterSlokas,
  };

  const handleAudioEnded = useCallback(() => {
    const {
      repeatCount: repTarget,
      pauseGap: gapSec,
      isChapterPlayMode: chMode,
      activeAudio: current,
      playableChapterSlokas: playlist,
    } = repeatStateRef.current;

    if (!current) return;

    const triggerNextOrRepeat = () => {
      const audio = audioRef.current;
      if (!audio) return;
      const shouldRepeat =
        current.slot === 'slokaAudio' &&
        (repTarget === 'infinite' || current.currentRep < repTarget);

      if (shouldRepeat) {
        setActiveAudio((prev) =>
          prev
            ? { ...prev, currentRep: prev.currentRep + 1, currentTime: 0, gapRemaining: 0, isPlaying: true }
            : null,
        );
        audio.currentTime = 0;
        audio.playbackRate = playbackSpeed;
        void audio.play().catch(() => undefined);
        return;
      }

      if (chMode && current.slot === 'slokaAudio') {
        const idx = playlist.findIndex((s) => s.id === current.slokaId);
        if (idx !== -1 && idx + 1 < playlist.length) {
          void playChapterIndex(idx + 1);
          return;
        }
      }

      setActiveAudio((prev) =>
        prev ? { ...prev, isPlaying: false, currentTime: 0, gapRemaining: 0 } : null,
      );
      setIsChapterPlayMode(false);
    };

    const willAdvance =
      current.slot === 'slokaAudio' &&
      (repTarget === 'infinite' ||
        current.currentRep < repTarget ||
        (chMode && playlist.findIndex((s) => s.id === current.slokaId) + 1 < playlist.length));

    if (willAdvance && gapSec > 0) {
      let remaining = gapSec;
      setActiveAudio((prev) => (prev ? { ...prev, gapRemaining: remaining } : null));
      clearGapTimer();
      gapTimerRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          clearGapTimer();
          triggerNextOrRepeat();
        } else {
          setActiveAudio((prev) => (prev ? { ...prev, gapRemaining: remaining } : null));
        }
      }, 1000);
    } else {
      triggerNextOrRepeat();
    }
  }, [clearGapTimer, playChapterIndex, playbackSpeed]);

  useEffect(() => {
    return () => clearGapTimer();
  }, [clearGapTimer]);

  // --- Mutations ---
  const mutatePlaybook = useCallback((updater: (prev: PlaybookData) => PlaybookData) => {
    setPlaybook((prev) => ({
      ...updater(prev),
      version: prev.version + 1,
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const handleAddChapter = (title: string) => {
    const newChapter: Chapter = {
      id: generateSafeId('ch'),
      title: title.slice(0, 160),
      description: 'Add a brief overview or contemplation note for this chapter.',
      order: playbook.chapters.length,
      tables: [],
    };
    mutatePlaybook((prev) => ({
      ...prev,
      chapters: normalizeChapterOrders([...prev.chapters, newChapter]),
    }));
    setActiveChapterId(newChapter.id);
    setSearchQuery('');
    setMediaFilter('all');
    showToast(`Added chapter "${newChapter.title}".`);
  };

  const handleRenameChapter = (chapterId: string, newTitle: string) => {
    mutatePlaybook((prev) => ({
      ...prev,
      chapters: prev.chapters.map((c) =>
        c.id === chapterId ? { ...c, title: newTitle.slice(0, 160) } : c,
      ),
    }));
  };

  const handleUpdateChapterDesc = (chapterId: string, description: string) => {
    mutatePlaybook((prev) => ({
      ...prev,
      chapters: prev.chapters.map((c) =>
        c.id === chapterId ? { ...c, description: description.slice(0, 500) } : c,
      ),
    }));
  };

  const handleMoveChapter = (chapterId: string, direction: 'up' | 'down') => {
    mutatePlaybook((prev) => ({
      ...prev,
      chapters: moveChapter(prev.chapters, chapterId, direction),
    }));
  };

  const handleDeleteChapter = (chapterId: string) => {
    const target = playbook.chapters.find((c) => c.id === chapterId);
    if (!target || playbook.chapters.length <= 1) return;
    setConfirmState({
      title: 'Delete Chapter?',
      description: `This removes "${target.title}" and all sloka cards inside it. You can export a JSON backup first if needed.`,
      confirmLabel: 'Delete Chapter',
      onConfirm: () => {
        const remaining = normalizeChapterOrders(
          playbook.chapters.filter((c) => c.id !== chapterId),
        );
        mutatePlaybook((prev) => ({
          ...prev,
          chapters: remaining,
          slokas: prev.slokas.filter((s) => s.chapterId !== chapterId),
        }));
        if (activeChapterId === chapterId) {
          setActiveChapterId(remaining[0]?.id ?? '');
        }
        showToast(`Deleted "${target.title}".`);
      },
    });
  };

  const handleAddChapterTable = (preset: TablePresetType) => {
    if (!activeChapter || activeChapter.tables.length >= 10) return;
    const tbl = createPresetTable(preset);
    mutatePlaybook((prev) => ({
      ...prev,
      chapters: prev.chapters.map((c) =>
        c.id === activeChapter.id ? { ...c, tables: [...c.tables, tbl] } : c,
      ),
    }));
  };

  const handleUpdateChapterTable = (tableId: string, updated: ReferenceTable) => {
    if (!activeChapter) return;
    mutatePlaybook((prev) => ({
      ...prev,
      chapters: prev.chapters.map((c) =>
        c.id === activeChapter.id
          ? { ...c, tables: c.tables.map((t) => (t.id === tableId ? updated : t)) }
          : c,
      ),
    }));
  };

  const handleDeleteChapterTable = (tableId: string) => {
    if (!activeChapter) return;
    mutatePlaybook((prev) => ({
      ...prev,
      chapters: prev.chapters.map((c) =>
        c.id === activeChapter.id
          ? { ...c, tables: c.tables.filter((t) => t.id !== tableId) }
          : c,
      ),
    }));
  };

  const handleAddSloka = () => {
    if (!activeChapter) return;
    const currentCount = getChapterSlokas(playbook.slokas, activeChapter.id).length;
    const newSloka: Sloka = {
      id: generateSafeId('sl'),
      chapterId: activeChapter.id,
      title: `Sloka Placeholder ${activeChapterIndex + 1}.${currentCount + 1}`,
      order: currentCount,
      telugu: '',
      devanagari: '',
      transliteration: '',
      meaning: '',
      notes: '',
      media: {},
      tables: [],
    };
    mutatePlaybook((prev) => ({
      ...prev,
      slokas: [...prev.slokas, newSloka],
    }));
    showToast(`Added Sloka ${activeChapterIndex + 1}.${currentCount + 1}.`);
    setTimeout(() => {
      document.getElementById(`sloka-${newSloka.id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 100);
  };

  const handleUpdateSloka = (slokaId: string, patch: Partial<Sloka>) => {
    mutatePlaybook((prev) => ({
      ...prev,
      slokas: prev.slokas.map((s) => (s.id === slokaId ? { ...s, ...patch } : s)),
    }));
  };

  const handleMoveSloka = (chapterId: string, slokaId: string, direction: 'up' | 'down') => {
    mutatePlaybook((prev) => ({
      ...prev,
      slokas: moveSloka(prev.slokas, chapterId, slokaId, direction),
    }));
  };

  const handleTransferSloka = (slokaId: string, targetChapterId: string) => {
    const dest = playbook.chapters.find((c) => c.id === targetChapterId);
    mutatePlaybook((prev) => ({
      ...prev,
      slokas: transferSlokaToChapter(prev.slokas, slokaId, targetChapterId),
    }));
    setActiveChapterId(targetChapterId);
    showToast(`Moved slokam to "${dest?.title ?? 'target chapter'}".`);
  };

  const handleDeleteSloka = (sloka: Sloka, numLabel: string) => {
    setConfirmState({
      title: `Delete Sloka ${numLabel}?`,
      description: `This removes "${sloka.title}" along with its text, notes, and reference tables.`,
      confirmLabel: 'Delete Sloka',
      onConfirm: () => {
        mutatePlaybook((prev) => ({
          ...prev,
          slokas: normalizeSlokaOrders(
            prev.slokas.filter((s) => s.id !== sloka.id),
            sloka.chapterId,
          ),
        }));
        if (activeAudio?.slokaId === sloka.id) {
          audioRef.current?.pause();
          clearGapTimer();
          setActiveAudio(null);
        }
        showToast(`Deleted Sloka ${numLabel}.`);
      },
    });
  };

  // --- Media Uploads (IndexedDB + External URLs) ---
  const handleUploadMediaFile = async (slokaId: string, slot: MediaSlotKey, file: File) => {
    const localId = generateSafeId(`media_${slot}`);
    await saveMediaFile(localId, file);
    mutatePlaybook((prev) => ({
      ...prev,
      slokas: prev.slokas.map((s) => {
        if (s.id !== slokaId) return s;
        const m = { ...s.media };
        if (slot === 'slokaAudio') {
          m.slokaAudioLocalId = localId;
          m.slokaAudioName = file.name;
        } else if (slot === 'pravachanaAudio') {
          m.pravachanaAudioLocalId = localId;
          m.pravachanaAudioName = file.name;
        } else if (slot === 'image') {
          m.imageLocalId = localId;
          m.imageName = file.name;
        } else if (slot === 'video') {
          m.videoLocalId = localId;
          m.videoName = file.name;
        }
        return { ...s, media: m };
      }),
    }));
    setMediaVersion((v) => v + 1);
    showToast(`Attached "${file.name}".`);
  };

  const handleSaveMediaUrl = (slokaId: string, slot: MediaSlotKey, url: string) => {
    const clean = url.trim();
    const label = clean.split('/').pop()?.split('?')[0]?.slice(0, 60) || 'Linked media';
    mutatePlaybook((prev) => ({
      ...prev,
      slokas: prev.slokas.map((s) => {
        if (s.id !== slokaId) return s;
        const m = { ...s.media };
        if (slot === 'slokaAudio') {
          m.slokaAudioUrl = clean;
          m.slokaAudioName = label;
          delete m.slokaAudioLocalId;
        } else if (slot === 'pravachanaAudio') {
          m.pravachanaAudioUrl = clean;
          m.pravachanaAudioName = label;
          delete m.pravachanaAudioLocalId;
        } else if (slot === 'image') {
          m.imageUrl = clean;
          m.imageName = label;
          delete m.imageLocalId;
        } else if (slot === 'video') {
          m.videoUrl = clean;
          m.videoName = label;
          delete m.videoLocalId;
        }
        return { ...s, media: m };
      }),
    }));
    setMediaVersion((v) => v + 1);
    showToast('Media link attached.');
  };

  const handleRemoveMediaSlot = (slokaId: string, slot: MediaSlotKey) => {
    const target = playbook.slokas.find((s) => s.id === slokaId);
    const localId = target
      ? slot === 'slokaAudio'
        ? target.media.slokaAudioLocalId
        : slot === 'pravachanaAudio'
          ? target.media.pravachanaAudioLocalId
          : slot === 'image'
            ? target.media.imageLocalId
            : target.media.videoLocalId
      : undefined;
    if (localId) void deleteMediaFile(localId);

    mutatePlaybook((prev) => ({
      ...prev,
      slokas: prev.slokas.map((s) => {
        if (s.id !== slokaId) return s;
        const m = { ...s.media };
        if (slot === 'slokaAudio') {
          delete m.slokaAudioLocalId;
          delete m.slokaAudioUrl;
          delete m.slokaAudioName;
        } else if (slot === 'pravachanaAudio') {
          delete m.pravachanaAudioLocalId;
          delete m.pravachanaAudioUrl;
          delete m.pravachanaAudioName;
        } else if (slot === 'image') {
          delete m.imageLocalId;
          delete m.imageUrl;
          delete m.imageName;
        } else if (slot === 'video') {
          delete m.videoLocalId;
          delete m.videoUrl;
          delete m.videoName;
        }
        return { ...s, media: m };
      }),
    }));
    setMediaVersion((v) => v + 1);
  };

  // --- Image Lightbox (collects all images across playbook for swipe/next/prev) ---
  const handleOpenImage = async (clickedUrl: string, caption: string) => {
    const slides: LightboxSlide[] = [];
    for (const sl of playbook.slokas) {
      let url: string | null = null;
      if (sl.media.imageLocalId) {
        url = await getMediaObjectUrl(sl.media.imageLocalId);
      }
      if (!url && sl.media.imageUrl?.trim()) {
        url = sl.media.imageUrl.trim();
      }
      if (url) {
        slides.push({ url, caption: sl.media.imageName || sl.title });
      }
    }
    const idx = Math.max(0, slides.findIndex((s) => s.url === clickedUrl));
    setLightboxState({
      slides: slides.length > 0 ? slides : [{ url: clickedUrl, caption }],
      index: idx,
    });
  };

  // --- Cloud Auth & Sync ---
  const handleSignIn = async () => {
    try {
      setCloudBusy(true);
      const signedInUser = await signInWithGoogle();
      setUser(signedInUser);
      setCloudStatus('Signed in');
      showToast(`Signed in as ${signedInUser.displayName || signedInUser.email}.`);
    } catch {
      showToast('Google sign-in was cancelled or unavailable.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSaveCloud = async () => {
    if (!user) {
      await handleSignIn();
      return;
    }
    setCloudBusy(true);
    try {
      await savePlaybookToCloud(playbook);
      setCloudStatus('Synced');
      showToast('Playbook saved to Firebase cloud.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cloud save failed.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleLoadCloud = async () => {
    if (!user) return;
    setCloudBusy(true);
    try {
      const remote = await loadLatestCloudPlaybook();
      if (remote) {
        setPlaybook(remote);
        setActiveChapterId(getSortedChapters(remote.chapters)[0]?.id ?? '');
        setIsSharedPreview(false);
        setCloudStatus('Loaded');
        showToast('Loaded your cloud playbook.');
      } else {
        showToast('No saved cloud playbook found yet.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load cloud playbook.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDuplicateToEdit = () => {
    const copy: PlaybookData = {
      ...playbook,
      id: generateSafeId('pb'),
      updatedAt: new Date().toISOString(),
    };
    setPlaybook(copy);
    setIsSharedPreview(false);
    setIsViewMode(false);
    window.history.replaceState({}, '', window.location.pathname);
    showToast('Duplicated shared playbook into your editable workspace.');
  };

  const handleImportJson = (rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson);
      const valid = validateImportedPlaybook(parsed);
      if (!valid) return false;
      setPlaybook(valid);
      setActiveChapterId(valid.chapters[0]?.id ?? '');
      setIsSharedPreview(false);
      showToast('Imported playbook backup.');
      return true;
    } catch {
      return false;
    }
  };

  const activeSlokaForBar = activeAudio
    ? playbook.slokas.find((s) => s.id === activeAudio.slokaId)
    : undefined;
  const activeSlokaBarLabel = activeSlokaForBar
    ? `${formatSlokaNumber(
        chapterIndexById.get(activeSlokaForBar.chapterId) ?? 0,
        slokaOrderById.get(activeSlokaForBar.id) ?? 0,
      )} · ${activeSlokaForBar.title}`
    : '';

  const transferSloka = transferSlokaId
    ? playbook.slokas.find((s) => s.id === transferSlokaId)
    : null;
  const isEditMode = !isViewMode;

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      {/* Hidden shared HTML5 audio element */}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setActiveAudio((prev) =>
            prev ? { ...prev, currentTime: el.currentTime, duration: el.duration || 0 } : null,
          );
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          setActiveAudio((prev) =>
            prev ? { ...prev, duration: el.duration || 0 } : null,
          );
        }}
        onEnded={handleAudioEnded}
        className="hidden"
      />

      {/* Top Navigation Bar (clean 3-zone contract, compact mobile height) */}
      <header className="sticky top-0 z-40 h-14 lg:h-[65px] border-b border-[var(--hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md no-print">
        <div className="h-full px-3 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand wordmark + sidebar toggle */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarMobileOpen(true)}
              aria-label="Open chapters drawer"
              className="lg:hidden p-2 -ml-1 rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] min-h-[40px] min-w-[40px] flex items-center justify-center sacred-focus"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            {!sidebarDesktopOpen && (
              <button
                type="button"
                onClick={() => setSidebarDesktopOpen(true)}
                aria-label="Expand chapters sidebar"
                className="hidden lg:flex p-2 -ml-1 rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] min-h-[38px] min-w-[38px] items-center justify-center sacred-focus"
              >
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <a
              href="#top"
              className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0"
            >
              Mahanyasam
            </a>
          </div>

          {/* Zone 2: Minimal chapter quick navigation (desktop) */}
          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm text-[var(--ink-secondary)] min-w-0 overflow-hidden"
          >
            {sortedChapters.slice(0, 4).map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setActiveChapterId(ch.id);
                  setSearchQuery('');
                  setMediaFilter('all');
                }}
                className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                  activeChapter?.id === ch.id && !isGlobalFiltering
                    ? 'text-[var(--ink-primary)] font-medium border-[var(--accent)]'
                    : 'border-transparent hover:text-[var(--ink-primary)]'
                }`}
              >
                {ch.title}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 sacred-focus min-h-[38px]"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span>Share Playbook</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Body Layout */}
      <div id="top" className="flex flex-1 min-h-0">
        <Sidebar
          chapters={sortedChapters}
          slokas={playbook.slokas}
          activeChapterId={activeChapter?.id ?? ''}
          isEditMode={isEditMode}
          isOpenDesktop={sidebarDesktopOpen}
          isOpenMobile={sidebarMobileOpen}
          onSelectChapter={(id) => {
            setActiveChapterId(id);
            setSearchQuery('');
            setMediaFilter('all');
          }}
          onAddChapter={handleAddChapter}
          onRenameChapter={handleRenameChapter}
          onMoveChapter={handleMoveChapter}
          onDeleteChapter={handleDeleteChapter}
          onCloseDesktop={() => setSidebarDesktopOpen(false)}
          onCloseMobile={() => setSidebarMobileOpen(false)}
        />

        <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-10 py-6 pb-28 max-w-5xl mx-auto w-full">
          {/* Shared Read-Only Banner */}
          {isSharedPreview && (
            <div className="mb-5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 no-print">
              <div className="text-sm text-[var(--ink-primary)]">
                Viewing a <strong className="font-semibold">read-only shared playbook</strong>. You can switch chapters, chant with the repeater, and inspect all tables safely.
              </div>
              <button
                type="button"
                onClick={handleDuplicateToEdit}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors whitespace-nowrap min-h-[38px]"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Duplicate to Edit
              </button>
            </div>
          )}

          {/* Workspace Toolbar (Mode, Theme, Script Layout, Search, Cloud Sync) */}
          <div className="flex flex-col gap-3 pb-5 mb-6 border-b border-[var(--hairline)] no-print">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Search input */}
              <div className="relative flex-1 min-w-[210px] max-w-md">
                <Search
                  className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search sloka #, Telugu, English, meaning…"
                  aria-label="Search across all chapters"
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--hairline)] focus:border-[var(--accent)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none min-h-[40px]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Controls Cluster */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {/* Media Filter */}
                <select
                  value={mediaFilter}
                  onChange={(e) => setMediaFilter(e.target.value as MediaFilter)}
                  aria-label="Filter slokas by media"
                  className="px-2 sm:px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--hairline)] text-xs font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] min-h-[40px]"
                >
                  <option value="all">All</option>
                  <option value="with-audio">Audio</option>
                  <option value="with-video">Video</option>
                  <option value="with-image">Images</option>
                  <option value="with-any">Any Media</option>
                </select>

                {/* Script Layout Toggle */}
                <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-subtle)]" role="group" aria-label="Script display layout">
                  <button
                    type="button"
                    onClick={() => setScriptLayout('side-by-side')}
                    aria-pressed={scriptLayout === 'side-by-side'}
                    aria-label="Side-by-Side layout"
                    className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      scriptLayout === 'side-by-side'
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Side-by-Side</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScriptLayout('tabbed')}
                    aria-pressed={scriptLayout === 'tabbed'}
                    className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      scriptLayout === 'tabbed'
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    Tabbed
                  </button>
                </div>

                {/* View / Edit Mode Toggle */}
                <button
                  type="button"
                  onClick={() => setIsViewMode((v) => !v)}
                  aria-pressed={isViewMode}
                  title={isViewMode ? 'Switch to Edit Mode' : 'Switch to Read-Only View Mode'}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-[var(--hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] transition-colors min-h-[40px] whitespace-nowrap sacred-focus"
                >
                  {isViewMode ? (
                    <>
                      <Eye className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                      <span>View</span>
                      <span className="hidden sm:inline">Mode</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                      <span>Edit</span>
                      <span className="hidden sm:inline">Mode</span>
                    </>
                  )}
                </button>

                {/* Sandhya / Dark Reading Mode Toggle */}
                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  aria-label={darkMode ? 'Switch to Light Parchment Mode' : 'Switch to Dark Sandhya Reading Mode'}
                  title={darkMode ? 'Light Parchment Mode' : 'Dark / Sandhya Reading Mode'}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-[var(--hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] transition-colors min-h-[40px] whitespace-nowrap sacred-focus"
                >
                  {darkMode ? (
                    <>
                      <Sun className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                      <span className="hidden sm:inline">Parchment</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
                      <span className="hidden sm:inline">Sandhya</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Subtle Cloud Sync Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
              <div className="flex items-center gap-2 flex-wrap">
                <span>{playbook.title}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {sortedChapters.length} chapters
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {playbook.slokas.length} slokas
                </span>
                {cloudStatus && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[var(--accent)]">{cloudStatus}</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {user ? (
                  <>
                    <button
                      type="button"
                      disabled={cloudBusy || isSharedPreview}
                      onClick={() => void handleSaveCloud()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--accent)] font-medium transition-colors disabled:opacity-50"
                    >
                      <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                      {cloudBusy ? 'Syncing…' : 'Save to Cloud'}
                    </button>
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void handleLoadCloud()}
                      className="px-2.5 py-1 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                    >
                      Load Cloud
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutCloud()}
                      title={`Signed in as ${user.email ?? user.displayName}`}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Sign out</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={() => void handleSignIn()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--accent)] font-medium transition-colors"
                  >
                    <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sign in to Cloud Sync</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {loadingShared ? (
            <div className="py-20 text-center text-sm text-[var(--ink-muted)]">
              Loading shared playbook…
            </div>
          ) : (
            <>
              {/* Editorial Chapter Banner */}
              {!isGlobalFiltering && activeChapter && (
                <section className="relative rounded-2xl border border-[var(--hairline-strong)] mb-6 bg-[#241B15]">
                  <div className="relative sm:absolute sm:inset-0 overflow-hidden rounded-2xl">
                    <img
                      src={HERO_BANNER_IMAGE}
                      alt="Brass deepam oil lamp with bilva leaves and rudraksha beads on handmade parchment"
                      referrerPolicy="no-referrer"
                      className="w-full h-48 sm:h-full object-cover object-right opacity-90"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-r from-[#17110D]/95 via-[#17110D]/80 to-[#17110D]/15"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="relative z-10 flex flex-col justify-end min-h-[12rem] sm:min-h-[14rem] p-5 sm:p-8 text-[#FAF7F2]">
                    <div className="text-xs font-mono-tabular tracking-wider uppercase text-[#E2C27A] mb-1.5">
                      Chapter {activeChapterIndex + 1} · {displayedSlokas.length} sloka
                      {displayedSlokas.length === 1 ? '' : 's'}
                    </div>
                    <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-balance max-w-md">
                      {activeChapter.title}
                    </h1>
                    {editingChapterDesc && isEditMode ? (
                      <div className="mt-2 flex items-center gap-2 max-w-md no-print">
                        <input
                          type="text"
                          autoFocus
                          value={activeChapter.description}
                          aria-label="Chapter description"
                          onChange={(e) =>
                            handleUpdateChapterDesc(activeChapter.id, e.target.value)
                          }
                          onBlur={() => setEditingChapterDesc(false)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === 'Escape') {
                              setEditingChapterDesc(false);
                            }
                          }}
                          className="flex-1 px-2.5 py-1 rounded bg-black/40 border border-[#D4AF37]/60 text-sm text-[#FAF7F2] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <p
                        onClick={() => isEditMode && setEditingChapterDesc(true)}
                        title={isEditMode ? 'Click to edit chapter note' : undefined}
                        className={`text-sm text-[#EAE0D2] mt-1.5 max-w-md leading-relaxed ${
                          isEditMode ? 'cursor-text hover:underline decoration-dotted' : ''
                        }`}
                      >
                        {activeChapter.description || 'Click to add a brief chapter note.'}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5 mt-4 no-print">
                      <button
                        type="button"
                        onClick={handleToggleChapterPlay}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C25E28] hover:bg-[#A64D1E] text-white text-xs font-medium transition-colors min-h-[38px]"
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        Play Chapter
                      </button>
                      {isEditMode && (
                        <>
                          <button
                            type="button"
                            onClick={handleAddSloka}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/12 hover:bg-white/20 text-[#FAF7F2] text-xs font-medium border border-white/20 transition-colors min-h-[38px]"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            Add Sloka
                          </button>
                          <div className="[&_button]:text-[#FAF7F2] [&_button]:border-white/25 [&_button]:bg-black/20 [&_button:hover]:bg-white/15 [&_button:hover]:text-white [&_div[role=menu]_button]:text-[var(--ink-primary)] [&_div[role=menu]_button]:bg-transparent [&_div[role=menu]_button:hover]:bg-[var(--bg-subtle)]">
                            <AddTableMenu
                              onAdd={handleAddChapterTable}
                              label="Chapter Table"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {/* Chapter-Level Reference Tables */}
              {!isGlobalFiltering && activeChapter && activeChapter.tables.length > 0 && (
                <div className="sacred-surface rounded-2xl p-5 mb-6">
                  <div className="text-xs font-medium text-[var(--ink-muted)] mb-1">
                    Chapter Reference Tables
                  </div>
                  {activeChapter.tables.map((table) => (
                    <ReferenceTableBlock
                      key={table.id}
                      table={table}
                      isEditMode={isEditMode}
                      onChange={(updated) => handleUpdateChapterTable(table.id, updated)}
                      onDelete={() => handleDeleteChapterTable(table.id)}
                    />
                  ))}
                </div>
              )}

              {/* Search Results Heading */}
              {isGlobalFiltering && (
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]">
                    Search Results{' '}
                    <span className="font-mono-tabular text-base text-[var(--ink-muted)] font-normal">
                      ({displayedSlokas.length})
                    </span>
                  </h1>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setMediaFilter('all');
                    }}
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Clear filters
                  </button>
                </div>
              )}

              {/* Ordered Sloka Cards List */}
              {displayedSlokas.length === 0 ? (
                <div className="sacred-surface rounded-2xl p-10 text-center">
                  <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)] mb-2">
                    {isGlobalFiltering ? 'No matching slokas found' : 'No slokas in this chapter yet'}
                  </h2>
                  <p className="text-sm text-[var(--ink-secondary)] max-w-md mx-auto mb-5 leading-relaxed">
                    {isGlobalFiltering
                      ? 'Try searching a different Telugu or English word, sloka number, or adjust the media filter.'
                      : 'Add your first numbered sloka placeholder to begin organizing scripts, audio chants, diagrams, and Pada-Artha tables.'}
                  </p>
                  {isEditMode && !isGlobalFiltering && (
                    <button
                      type="button"
                      onClick={handleAddSloka}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium transition-colors min-h-[42px]"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      Add First Sloka
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {displayedSlokas.map((sloka) => {
                    const chIdx = chapterIndexById.get(sloka.chapterId) ?? 0;
                    const sIdx = slokaOrderById.get(sloka.id) ?? 0;
                    const chapterSiblings = getChapterSlokas(playbook.slokas, sloka.chapterId);
                    const chTitle = sortedChapters[chIdx]?.title;
                    const numLabel = formatSlokaNumber(chIdx, sIdx);

                    return (
                      <SlokaCard
                        key={sloka.id}
                        sloka={sloka}
                        slokaNumber={numLabel}
                        chapterTitle={chTitle}
                        showChapterContext={isGlobalFiltering}
                        isFirst={sIdx === 0}
                        isLast={sIdx === chapterSiblings.length - 1}
                        isEditMode={isEditMode}
                        scriptLayout={scriptLayout}
                        repeatCount={repeatCount}
                        pauseGap={pauseGap}
                        playbackSpeed={playbackSpeed}
                        activeAudio={activeAudio}
                        mediaVersion={mediaVersion}
                        onUpdateSloka={handleUpdateSloka}
                        onMove={(dir) => handleMoveSloka(sloka.chapterId, sloka.id, dir)}
                        onOpenTransfer={() => setTransferSlokaId(sloka.id)}
                        onRequestDelete={() => handleDeleteSloka(sloka, numLabel)}
                        onToggleAudio={(slot, url) => handleToggleAudio(sloka.id, slot, url)}
                        onSeekAudio={handleSeekAudio}
                        onChangeRepeat={setRepeatCount}
                        onChangeGap={setPauseGap}
                        onChangeSpeed={setPlaybackSpeed}
                        onOpenImage={(url, caption) => void handleOpenImage(url, caption)}
                        onOpenVideo={(url, title) => setVideoState({ url, title })}
                        onUploadFile={(slot, file) => handleUploadMediaFile(sloka.id, slot, file)}
                        onSaveMediaUrl={(slot, url) => handleSaveMediaUrl(sloka.id, slot, url)}
                        onRemoveMediaSlot={(slot) => handleRemoveMediaSlot(sloka.id, slot)}
                      />
                    );
                  })}

                  {isEditMode && !isGlobalFiltering && (
                    <div className="pt-2 flex justify-center no-print">
                      <button
                        type="button"
                        onClick={handleAddSloka}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-dashed border-[var(--hairline-strong)] hover:border-[var(--accent)] text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors min-h-[44px]"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        Add Sloka to {activeChapter?.title}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Continuous "Full Chapter Play" Sticky Bottom Bar */}
      <ChapterPlayerBar
        chapterTitle={activeChapter?.title ?? 'Mahanyasam'}
        activeSlokaLabel={activeSlokaBarLabel}
        playableCount={playableChapterSlokas.length}
        isPlaying={Boolean(activeAudio?.slot === 'slokaAudio' && activeAudio.isPlaying)}
        isChapterMode={isChapterPlayMode}
        autoScroll={autoScroll}
        currentTime={activeAudio?.slot === 'slokaAudio' ? activeAudio.currentTime : 0}
        duration={activeAudio?.slot === 'slokaAudio' ? activeAudio.duration : 0}
        playbackSpeed={playbackSpeed}
        onToggleChapterPlay={handleToggleChapterPlay}
        onPrev={handleChapterPrev}
        onNext={handleChapterNext}
        onSeek={handleSeekAudio}
        onToggleAutoScroll={() => setAutoScroll((v) => !v)}
        onChangeSpeed={setPlaybackSpeed}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[var(--ink-primary)] text-[var(--bg-surface)] text-xs font-medium shadow-lg whitespace-nowrap no-print"
        >
          {toast}
        </div>
      )}

      {/* Modals */}
      {transferSloka && (
        <TransferModal
          slokaNumber={formatSlokaNumber(
            chapterIndexById.get(transferSloka.chapterId) ?? 0,
            slokaOrderById.get(transferSloka.id) ?? 0,
          )}
          slokaTitle={transferSloka.title}
          currentChapterId={transferSloka.chapterId}
          chapters={sortedChapters}
          onTransfer={(targetId) => handleTransferSloka(transferSloka.id, targetId)}
          onClose={() => setTransferSlokaId(null)}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          onConfirm={confirmState.onConfirm}
          onClose={() => setConfirmState(null)}
        />
      )}

      {lightboxState && (
        <ImageLightbox
          slides={lightboxState.slides}
          initialIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
        />
      )}

      {videoState && (
        <VideoPlayerModal
          url={videoState.url}
          title={videoState.title}
          onClose={() => setVideoState(null)}
        />
      )}

      {shareOpen && (
        <SharePlaybookModal
          playbook={playbook}
          user={user}
          onSignIn={handleSignIn}
          onPublishCloudShare={() => publishSharedSnapshot(playbook)}
          onImportJson={handleImportJson}
          onPrint={() => window.print()}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlaybookWorkspace />
    </ErrorBoundary>
  );
}
