import type { DifficultyMode, GameSettings, LevelProgress, SaveState } from './types';

const STORAGE_KEY = 'puzzle_adventure_3d_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  musicEnabled: true,
  difficulty: 'medium',
  autoRotateCamera: true,
};

export const DEFAULT_SAVE: SaveState = {
  unlockedLevel: 1,
  progress: {},
  settings: { ...DEFAULT_SETTINGS },
};

export function loadSaveState(): SaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, settings: { ...DEFAULT_SETTINGS }, progress: {} };
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const unlockedLevel =
      typeof parsed.unlockedLevel === 'number' && parsed.unlockedLevel >= 1 && parsed.unlockedLevel <= 60
        ? Math.floor(parsed.unlockedLevel)
        : 1;

    const settings: GameSettings = {
      soundEnabled:
        typeof parsed.settings?.soundEnabled === 'boolean'
          ? parsed.settings.soundEnabled
          : DEFAULT_SETTINGS.soundEnabled,
      musicEnabled:
        typeof parsed.settings?.musicEnabled === 'boolean'
          ? parsed.settings.musicEnabled
          : DEFAULT_SETTINGS.musicEnabled,
      difficulty: isValidDifficulty(parsed.settings?.difficulty)
        ? parsed.settings.difficulty
        : DEFAULT_SETTINGS.difficulty,
      autoRotateCamera:
        typeof parsed.settings?.autoRotateCamera === 'boolean'
          ? parsed.settings.autoRotateCamera
          : DEFAULT_SETTINGS.autoRotateCamera,
    };

    const progress: Record<number, LevelProgress> = {};
    if (parsed.progress && typeof parsed.progress === 'object') {
      for (const [k, v] of Object.entries(parsed.progress)) {
        const id = Number(k);
        if (Number.isInteger(id) && id >= 1 && id <= 60 && v && typeof v === 'object') {
          progress[id] = {
            completed: Boolean(v.completed),
            stars: typeof v.stars === 'number' ? Math.max(0, Math.min(3, Math.round(v.stars))) : 0,
            bestScore: typeof v.bestScore === 'number' ? Math.max(0, Math.round(v.bestScore)) : 0,
            bestTimeSec: typeof v.bestTimeSec === 'number' ? Math.max(0, Math.round(v.bestTimeSec)) : 0,
          };
        }
      }
    }

    return { unlockedLevel, progress, settings };
  } catch {
    return { ...DEFAULT_SAVE, settings: { ...DEFAULT_SETTINGS }, progress: {} };
  }
}

function isValidDifficulty(val: unknown): val is DifficultyMode {
  return val === 'easy' || val === 'medium' || val === 'hard';
}

export function persistSaveState(state: SaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function clearSaveState(): SaveState {
  const fresh: SaveState = {
    unlockedLevel: 1,
    progress: {},
    settings: { ...DEFAULT_SETTINGS },
  };
  persistSaveState(fresh);
  return fresh;
}

export function getTotalStars(state: SaveState): number {
  return Object.values(state.progress).reduce((sum, p) => sum + (p.stars || 0), 0);
}

export function getTotalScore(state: SaveState): number {
  return Object.values(state.progress).reduce((sum, p) => sum + (p.bestScore || 0), 0);
}

export function getCompletedCount(state: SaveState): number {
  return Object.values(state.progress).filter((p) => p.completed).length;
}
