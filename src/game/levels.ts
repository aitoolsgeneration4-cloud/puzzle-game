import type {
  AnimalKind,
  CategoryMeta,
  JigsawTheme,
  KidsToyKind,
  LevelConfig,
  PuzzleCategory,
  ShapeKind,
} from './types';

export const CATEGORIES: Record<PuzzleCategory, CategoryMeta> = {
  kids: {
    id: 'kids',
    name: 'Kids Puzzle',
    shortName: 'Kids',
    color: '#F43F5E',
    bgClass: 'bg-rose-500',
    textClass: 'text-rose-600',
    borderClass: 'border-rose-300',
    description: 'Cheerful toy pairs & color-pattern builders.',
  },
  shape: {
    id: 'shape',
    name: 'Shape Matching',
    shortName: 'Shapes',
    color: '#F59E0B',
    bgClass: 'bg-amber-500',
    textClass: 'text-amber-600',
    borderClass: 'border-amber-300',
    description: 'Fit 3D sculpted blocks into matching stone sockets.',
  },
  animal: {
    id: 'animal',
    name: 'Animal Puzzle',
    shortName: 'Animals',
    color: '#10B981',
    bgClass: 'bg-emerald-500',
    textClass: 'text-emerald-600',
    borderClass: 'border-emerald-300',
    description: 'Flip 3D critter totems & match adorable animal pairs.',
  },
  number: {
    id: 'number',
    name: 'Number Puzzle',
    shortName: 'Numbers',
    color: '#0EA5E9',
    bgClass: 'bg-sky-500',
    textClass: 'text-sky-600',
    borderClass: 'border-sky-300',
    description: 'Slide 3D wooden tiles into perfect numerical order.',
  },
  jigsaw: {
    id: 'jigsaw',
    name: 'Picture Jigsaw',
    shortName: 'Jigsaw',
    color: '#8B5CF6',
    bgClass: 'bg-violet-500',
    textClass: 'text-violet-600',
    borderClass: 'border-violet-300',
    description: 'Swap 3D illustrated tiles to restore scenic worlds.',
  },
  brain: {
    id: 'brain',
    name: 'Brain Teaser',
    shortName: 'Brain',
    color: '#EC4899',
    bgClass: 'bg-pink-500',
    textClass: 'text-pink-600',
    borderClass: 'border-pink-300',
    description: 'Ignite every crystal altar using logic & chain flips.',
  },
};

export const CATEGORY_ORDER: PuzzleCategory[] = [
  'kids',
  'shape',
  'animal',
  'number',
  'jigsaw',
  'brain',
];

const JIGSAW_THEMES: { theme: JigsawTheme; title: string }[] = [
  { theme: 'lighthouse', title: 'Sunny Lighthouse' },
  { theme: 'rocket', title: 'Cosmic Rocket' },
  { theme: 'castle', title: 'Cloudtop Castle' },
  { theme: 'reef', title: 'Coral Lagoon' },
  { theme: 'train', title: 'Alpine Express' },
  { theme: 'cottage', title: 'Mushroom Meadow' },
  { theme: 'balloons', title: 'Sky Fiesta' },
  { theme: 'waterfall', title: 'Emerald Falls' },
  { theme: 'island', title: 'Treasure Cove' },
  { theme: 'cosmos', title: 'Nebula Voyage' },
];

const ALL_SHAPES: ShapeKind[] = [
  'star',
  'heart',
  'hexagon',
  'diamond',
  'crescent',
  'crown',
  'clover',
  'bolt',
  'shield',
];

const ALL_ANIMALS: AnimalKind[] = [
  'lion',
  'panda',
  'fox',
  'owl',
  'penguin',
  'frog',
  'bunny',
  'elephant',
  'whale',
  'monkey',
  'koala',
  'tiger',
];

const ALL_KIDS_TOYS: KidsToyKind[] = [
  'apple',
  'rocket',
  'duck',
  'rainbow',
  'cake',
  'balloon',
  'sun',
  'flower',
  'gem',
];

const KIDS_TITLES = [
  'Toybox Warmup',
  'Rainbow Orchard',
  'Sunny Playdate',
  'Duckling Pond',
  'Party Cupcakes',
  'Garden Parade',
  'Starlight Express',
  'Candy Carnival',
  'Gemstone Picnic',
  'Grand Toy Castle',
];

const SHAPE_TITLES = [
  'Star Altar',
  'Heart Stone',
  'Crystal Prism',
  'Royal Crest',
  'Moonlit Arch',
  'Clover Grove',
  'Storm Forge',
  'Guardian Seal',
  'Temple Keystone',
  'Master Geometry',
];

const ANIMAL_TITLES = [
  'Woodland Friends',
  'Savanna Cubs',
  'Arctic Trio',
  'Bamboo Grove',
  'Forest Canopy',
  'Ocean Splash',
  'Jungle Choir',
  'Moonlit Owls',
  'Safari Gathering',
  'Kingdom Totem',
];

const NUMBER_TITLES = [
  'Tiny Trio Slide',
  'Pebble Step',
  'Eightfold Path',
  'River Stones',
  'Clockwork Eight',
  'Reverse Tide',
  'Marble Courtyard',
  'Royal Fifteen',
  'Summit Sequence',
  'Grandmaster Vault',
];

const BRAIN_TITLES = [
  'Spark Triad',
  'Beacon Cross',
  'Twin Runes',
  'Prism Matrix',
  'Sunlit Temple',
  'Arcane Grid',
  'Starlight Lock',
  'Labyrinth Core',
  'Oracle Lattice',
  'Celestial Crown',
];

function rotateSlice<T>(arr: T[], offset: number, count: number): T[] {
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    out.push(arr[(offset + i) % arr.length]);
  }
  return out;
}

function buildLevels(): LevelConfig[] {
  const levels: LevelConfig[] = [];

  // 10 rounds of 6 categories = 60 levels total.
  // Round r (0..9) gradually increases difficulty across all 6 categories.
  for (let round = 0; round < 10; round++) {
    for (let cIdx = 0; cIdx < CATEGORY_ORDER.length; cIdx++) {
      const id = round * 6 + cIdx + 1; // 1..60
      const category = CATEGORY_ORDER[cIdx];
      const chapter = Math.min(6, Math.floor((id - 1) / 10) + 1);
      const seed = id * 7919 + round * 104729 + cIdx * 313;

      if (category === 'kids') {
        const mode = round % 2 === 0 ? 'match' : 'sequence';
        const pairCount = mode === 'match' ? Math.min(8, 3 + Math.floor(round / 2)) : Math.min(7, 4 + Math.floor(round / 3));
        const cols = mode === 'match' ? (pairCount <= 4 ? pairCount : 4) : pairCount;
        const rows = mode === 'match' ? 2 : 1;
        levels.push({
          id,
          title: KIDS_TITLES[round],
          category,
          chapter,
          subtitle: mode === 'match' ? `Match ${pairCount} cheerful toy pairs` : `Complete the ${pairCount}-toy pattern`,
          baseParSec: 35 + round * 6,
          seed,
          gridCols: cols,
          gridRows: rows,
          kidsMode: mode,
          kidsSet: rotateSlice(ALL_KIDS_TOYS, round * 2, Math.min(ALL_KIDS_TOYS.length, pairCount)),
          accentColor: CATEGORIES.kids.color,
        });
      } else if (category === 'shape') {
        const count = Math.min(9, 3 + Math.floor(round * 0.68));
        const cols = count <= 3 ? 3 : count <= 6 ? 3 : 3;
        const rows = Math.ceil(count / cols);
        levels.push({
          id,
          title: SHAPE_TITLES[round],
          category,
          chapter,
          subtitle: `Fit ${count} 3D shapes into matching slots`,
          baseParSec: 40 + round * 7,
          seed,
          gridCols: cols,
          gridRows: rows,
          shapeSet: rotateSlice(ALL_SHAPES, round, count),
          accentColor: CATEGORIES.shape.color,
        });
      } else if (category === 'animal') {
        const mode = round % 2 === 0 ? 'totem' : 'memory';
        const pairs = mode === 'totem' ? Math.min(6, 3 + Math.floor(round / 3)) : Math.min(8, 3 + Math.floor(round / 2));
        const cols = mode === 'totem' ? pairs : pairs <= 4 ? pairs : 4;
        const rows = mode === 'totem' ? 2 : Math.ceil((pairs * 2) / cols);
        levels.push({
          id,
          title: ANIMAL_TITLES[round],
          category,
          chapter,
          subtitle:
            mode === 'memory'
              ? `Flip & pair ${pairs} hidden animals`
              : `Unite ${pairs} animal totems`,
          baseParSec: 45 + round * 8,
          seed,
          gridCols: cols,
          gridRows: rows,
          animalMode: mode,
          animalSet: rotateSlice(ALL_ANIMALS, round * 2, pairs),
          accentColor: CATEGORIES.animal.color,
        });
      } else if (category === 'number') {
        const size = round < 2 ? 2 : round < 7 ? 3 : 4;
        const target = round === 5 || round === 8 ? 'desc' : 'asc';
        levels.push({
          id,
          title: NUMBER_TITLES[round],
          category,
          chapter,
          subtitle: `${size}×${size} slide puzzle (${target === 'asc' ? '1→' + (size * size - 1) : (size * size - 1) + '→1'})`,
          baseParSec: size === 2 ? 25 : size === 3 ? 65 + round * 5 : 130 + round * 8,
          seed,
          gridCols: size,
          gridRows: size,
          numberTarget: target,
          accentColor: CATEGORIES.number.color,
        });
      } else if (category === 'jigsaw') {
        const cols = round < 2 ? 2 : round < 7 ? 3 : 4;
        const rows = round === 1 ? 3 : round < 7 ? 3 : round === 9 ? 4 : 3;
        const themeObj = JIGSAW_THEMES[round];
        levels.push({
          id,
          title: themeObj.title,
          category,
          chapter,
          subtitle: `Restore the ${cols}×${rows} illustrated scene`,
          baseParSec: 45 + cols * rows * 5,
          seed,
          gridCols: cols,
          gridRows: rows,
          jigsawTheme: themeObj.theme,
          accentColor: CATEGORIES.jigsaw.color,
        });
      } else {
        // brain
        const cols = round < 4 ? 3 : round < 8 ? 4 : 5;
        const rows = round === 3 ? 4 : cols;
        const pattern: 'plus' | 'cross' | 'line' =
          round % 3 === 0 ? 'plus' : round % 3 === 1 ? 'cross' : 'plus';
        const toggles = Math.min(8, 2 + Math.floor(round * 0.7));
        levels.push({
          id,
          title: BRAIN_TITLES[round],
          category,
          chapter,
          subtitle: `Light all ${cols}×${rows} crystals (${pattern === 'cross' ? 'diagonal' : 'plus'} flip)`,
          baseParSec: 45 + round * 9,
          seed,
          gridCols: cols,
          gridRows: rows,
          brainPattern: pattern,
          brainToggles: toggles,
          accentColor: CATEGORIES.brain.color,
        });
      }
    }
  }

  return levels;
}

export const LEVELS: LevelConfig[] = buildLevels();

export function getLevelById(id: number): LevelConfig {
  return LEVELS.find((l) => l.id === id) || LEVELS[0];
}
