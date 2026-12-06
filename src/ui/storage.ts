import type { LandmarkId, LessonId, VehicleId } from '../i18n/types';
import { VEHICLE_ORDER } from '../sim/vehicles';

export type ThemeMode = 'light' | 'dark';

export interface UserProgressRecord {
  bestScores: Partial<Record<LessonId, number>>;
  clearedLessons: LessonId[];
  discoveredLandmarks: LandmarkId[];
  lastVehicle: VehicleId;
}

const VALID_LESSONS: ReadonlySet<string> = new Set<LessonId>([
  'engine-start',
  's-curve',
  'crank',
  'hill-crossing',
  'parking',
  'free-roam'
]);

const VALID_GRADED_LESSONS: ReadonlySet<string> = new Set<LessonId>([
  'engine-start',
  's-curve',
  'crank',
  'hill-crossing',
  'parking'
]);

const VALID_LANDMARKS: ReadonlySet<string> = new Set<LandmarkId>([
  'school',
  'start-bays',
  's-curve',
  'crank',
  'hill',
  'railroad',
  'parking-bay',
  'parallel-bay',
  'signal-cross',
  'stop-cross',
  'paddock'
]);

const THEME_KEY = 'neon-ds-theme';
const PROGRESS_PREFIX = 'neon-ds-progress-';

export function getInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function applyTheme(theme: ThemeMode): void {
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#0f172a' : '#f8fafc');
  }
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadProgress(userId: string): UserProgressRecord {
  const fallback: UserProgressRecord = {
    bestScores: {},
    clearedLessons: [],
    discoveredLandmarks: [],
    lastVehicle: 'prius'
  };
  try {
    const raw = window.localStorage.getItem(`${PROGRESS_PREFIX}${userId}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;

    const bestScores: Partial<Record<LessonId, number>> = {};
    if (parsed.bestScores && typeof parsed.bestScores === 'object' && !Array.isArray(parsed.bestScores)) {
      for (const [k, v] of Object.entries(parsed.bestScores as Record<string, unknown>)) {
        if (VALID_LESSONS.has(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100) {
          bestScores[k as LessonId] = Math.round(v);
        }
      }
    }

    const clearedSet = new Set<LessonId>();
    if (Array.isArray(parsed.clearedLessons)) {
      for (const item of parsed.clearedLessons) {
        if (typeof item === 'string' && VALID_GRADED_LESSONS.has(item)) {
          clearedSet.add(item as LessonId);
        }
      }
    }

    const landmarkSet = new Set<LandmarkId>();
    if (Array.isArray(parsed.discoveredLandmarks)) {
      for (const item of parsed.discoveredLandmarks) {
        if (typeof item === 'string' && VALID_LANDMARKS.has(item)) {
          landmarkSet.add(item as LandmarkId);
        }
      }
    }

    const lastVehicle: VehicleId =
      typeof parsed.lastVehicle === 'string' && VEHICLE_ORDER.includes(parsed.lastVehicle as VehicleId)
        ? (parsed.lastVehicle as VehicleId)
        : 'prius';

    return {
      bestScores,
      clearedLessons: Array.from(clearedSet),
      discoveredLandmarks: Array.from(landmarkSet),
      lastVehicle
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(userId: string, progress: UserProgressRecord): void {
  try {
    window.localStorage.setItem(`${PROGRESS_PREFIX}${userId}`, JSON.stringify(progress));
  } catch {
    // ignore
  }
}
