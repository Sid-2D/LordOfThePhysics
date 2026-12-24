export interface LevelRecord {
  completed: boolean;
  stars: number; // 1..3
  bestTimeSec: number | null;
}

export interface SaveState {
  levels: Record<string, LevelRecord>;
  muted: boolean;
  debugOverlay: boolean;
}

const STORAGE_KEY = 'lotp_v2_save_state';

function defaultState(): SaveState {
  return {
    levels: {},
    muted: false,
    debugOverlay: false,
  };
}

class ProgressStoreImpl {
  private state: SaveState;

  constructor() {
    this.state = this.load();
  }

  private load(): SaveState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return defaultState();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw) as Partial<SaveState>;
      return {
        levels: parsed.levels ?? {},
        muted: Boolean(parsed.muted),
        debugOverlay: Boolean(parsed.debugOverlay),
      };
    } catch {
      return defaultState();
    }
  }

  private save(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota / privacy mode errors.
    }
  }

  getRecord(levelId: string): LevelRecord {
    return (
      this.state.levels[levelId] ?? {
        completed: false,
        stars: 0,
        bestTimeSec: null,
      }
    );
  }

  recordWin(levelId: string, timeSec: number, parTime: number, resets: number): LevelRecord {
    const prev = this.getRecord(levelId);
    let stars = 1;
    if (timeSec <= parTime * 1.45 && resets <= 2) stars = 2;
    if (timeSec <= parTime && resets === 0) stars = 3;

    const updated: LevelRecord = {
      completed: true,
      stars: Math.max(prev.stars, stars),
      bestTimeSec: prev.bestTimeSec === null ? timeSec : Math.min(prev.bestTimeSec, timeSec),
    };
    this.state.levels[levelId] = updated;
    this.save();
    return updated;
  }

  getTotalStars(): number {
    return Object.values(this.state.levels).reduce((acc, rec) => acc + (rec.stars || 0), 0);
  }

  getCompletedCount(): number {
    return Object.values(this.state.levels).filter((rec) => rec.completed).length;
  }

  isMuted(): boolean {
    return this.state.muted;
  }

  setMuted(muted: boolean): void {
    this.state.muted = muted;
    this.save();
  }

  isDebugOverlay(): boolean {
    return this.state.debugOverlay;
  }

  setDebugOverlay(enabled: boolean): void {
    this.state.debugOverlay = enabled;
    this.save();
  }
}

export const ProgressStore = new ProgressStoreImpl();
