export type PuzzleCategory =
  | 'jigsaw'
  | 'number'
  | 'shape'
  | 'animal'
  | 'brain'
  | 'kids';

export type DifficultyMode = 'easy' | 'medium' | 'hard';

export type ScreenMode = 'home' | 'levels' | 'playing' | 'settings';

export type ShapeKind =
  | 'star'
  | 'heart'
  | 'hexagon'
  | 'diamond'
  | 'crescent'
  | 'crown'
  | 'clover'
  | 'bolt'
  | 'shield';

export type AnimalKind =
  | 'lion'
  | 'panda'
  | 'fox'
  | 'owl'
  | 'penguin'
  | 'frog'
  | 'bunny'
  | 'elephant'
  | 'whale'
  | 'monkey'
  | 'koala'
  | 'tiger';

export type KidsToyKind =
  | 'apple'
  | 'rocket'
  | 'duck'
  | 'rainbow'
  | 'cake'
  | 'balloon'
  | 'sun'
  | 'flower'
  | 'gem';

export type JigsawTheme =
  | 'lighthouse'
  | 'rocket'
  | 'castle'
  | 'reef'
  | 'train'
  | 'cottage'
  | 'balloons'
  | 'waterfall'
  | 'island'
  | 'cosmos';

export interface LevelConfig {
  id: number; // 1..60
  title: string;
  category: PuzzleCategory;
  chapter: number; // 1..6
  subtitle: string;
  baseParSec: number;
  seed: number;
  // Category-specific parameters
  gridCols: number;
  gridRows: number;
  jigsawTheme?: JigsawTheme;
  numberTarget?: 'asc' | 'desc';
  shapeSet?: ShapeKind[];
  animalMode?: 'memory' | 'totem';
  animalSet?: AnimalKind[];
  brainPattern?: 'plus' | 'cross' | 'line';
  brainToggles?: number;
  kidsMode?: 'match' | 'sequence';
  kidsSet?: KidsToyKind[];
  accentColor: string;
}

export interface LevelProgress {
  completed: boolean;
  stars: number; // 0..3
  bestScore: number;
  bestTimeSec: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  difficulty: DifficultyMode;
  autoRotateCamera: boolean;
}

export interface SaveState {
  unlockedLevel: number; // 1..60
  progress: Record<number, LevelProgress>;
  settings: GameSettings;
}

export interface PuzzleRuntimeStatus {
  moves: number;
  progressText: string;
  progressRatio: number; // 0..1
  instruction: string;
  hintsLeft: number;
}

export interface VictoryResult {
  level: LevelConfig;
  timeSec: number;
  moves: number;
  stars: number;
  score: number;
  isNewBest: boolean;
  unlockedNextLevel: number | null;
}

export interface CategoryMeta {
  id: PuzzleCategory;
  name: string;
  shortName: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  description: string;
}
