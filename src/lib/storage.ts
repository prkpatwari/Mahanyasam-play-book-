import type { PlaybookData, ScriptLayoutMode } from '../types/playbook';
import { createSeedPlaybook } from '../data/seedPlaybook';
import { validateImportedPlaybook } from '../utils/playbookLogic';

const PLAYBOOK_KEY = 'mahanyasam_playbook_v1';
const PREFS_KEY = 'mahanyasam_prefs_v1';

export interface ReaderPreferences {
  darkMode: boolean;
  scriptLayout: ScriptLayoutMode;
  autoScroll: boolean;
  activeChapterId?: string;
}

export function loadLocalPlaybook(): PlaybookData {
  try {
    const raw = localStorage.getItem(PLAYBOOK_KEY);
    if (!raw) return createSeedPlaybook();
    const parsed = JSON.parse(raw);
    const validated = validateImportedPlaybook(parsed);
    if (validated && validated.chapters.length > 0) {
      return validated;
    }
  } catch {
    // Fall back to default seeded playbook
  }
  return createSeedPlaybook();
}

export function saveLocalPlaybook(playbook: PlaybookData): void {
  try {
    localStorage.setItem(PLAYBOOK_KEY, JSON.stringify(playbook));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadReaderPrefs(): ReaderPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return { darkMode: false, scriptLayout: 'side-by-side', autoScroll: true };
    }
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    return {
      darkMode: Boolean(parsed.darkMode),
      scriptLayout: parsed.scriptLayout === 'tabbed' ? 'tabbed' : 'side-by-side',
      autoScroll: parsed.autoScroll !== false,
      activeChapterId: typeof parsed.activeChapterId === 'string' ? parsed.activeChapterId : undefined,
    };
  } catch {
    return { darkMode: false, scriptLayout: 'side-by-side', autoScroll: true };
  }
}

export function saveReaderPrefs(prefs: ReaderPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
