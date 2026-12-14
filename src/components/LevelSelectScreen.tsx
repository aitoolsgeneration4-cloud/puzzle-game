import { ArrowLeft, Lock, Play, Star } from 'lucide-react';
import React from 'react';
import { CATEGORIES, CATEGORY_ORDER, LEVELS } from '../game/levels';
import type { DifficultyMode, LevelConfig, PuzzleCategory, SaveState } from '../game/types';

interface LevelSelectScreenProps {
  saveState: SaveState;
  selectedCategory: PuzzleCategory | 'all';
  onSelectCategory: (cat: PuzzleCategory | 'all') => void;
  onSelectLevel: (level: LevelConfig) => void;
  onChangeDifficulty: (d: DifficultyMode) => void;
  onBack: () => void;
}

export const LevelSelectScreen: React.FC<LevelSelectScreenProps> = ({
  saveState,
  selectedCategory,
  onSelectCategory,
  onSelectLevel,
  onChangeDifficulty,
  onBack,
}) => {
  const filteredLevels =
    selectedCategory === 'all'
      ? LEVELS
      : LEVELS.filter((l) => l.category === selectedCategory);

  return (
    <div className="fixed inset-0 z-30 bg-sky-950/92 flex flex-col">
      {/* Header */}
      <header className="shrink-0 bg-white border-b-4 border-sky-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="h-11 px-3.5 rounded-2xl bg-sky-100 text-sky-900 font-bold text-sm flex items-center gap-1.5 hover:bg-sky-200 active:scale-95 transition whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Home
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-sky-950">
              Adventure Levels
            </h1>
            <p className="text-xs text-slate-500">
              Unlocked {saveState.unlockedLevel} of 60 · Complete each level to unlock the next
            </p>
          </div>
        </div>

        {/* Difficulty Mode Toggle */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl">
          {(['easy', 'medium', 'hard'] as DifficultyMode[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onChangeDifficulty(d)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold capitalize transition ${
                saveState.settings.difficulty === d
                  ? 'bg-amber-400 text-amber-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </header>

      {/* Category Filter Tabs */}
      <div className="shrink-0 bg-sky-900/60 border-b border-sky-800 px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
            selectedCategory === 'all'
              ? 'bg-white text-sky-950 shadow'
              : 'bg-sky-800/70 text-sky-100 hover:bg-sky-700'
          }`}
        >
          All 60 Levels
        </button>
        {CATEGORY_ORDER.map((catId) => {
          const meta = CATEGORIES[catId];
          const active = selectedCategory === catId;
          return (
            <button
              key={catId}
              type="button"
              onClick={() => onSelectCategory(catId)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap flex items-center gap-2 transition ${
                active
                  ? 'bg-white text-sky-950 shadow'
                  : 'bg-sky-800/70 text-sky-100 hover:bg-sky-700'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: meta.color }}
              />
              {meta.name}
            </button>
          );
        })}
      </div>

      {/* Responsive 60-Level Grid */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {filteredLevels.map((lvl) => {
            const unlocked = lvl.id <= saveState.unlockedLevel;
            const prog = saveState.progress[lvl.id];
            const stars = prog?.stars || 0;
            const cat = CATEGORIES[lvl.category];

            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                onClick={() => unlocked && onSelectLevel(lvl)}
                className={`group relative text-left rounded-3xl p-4 transition flex flex-col justify-between min-h-[146px] ${
                  unlocked
                    ? 'bg-white hover:-translate-y-0.5 shadow-lg border-b-4 border-sky-200 active:translate-y-0'
                    : 'bg-slate-800/75 text-slate-400 border border-slate-700 cursor-not-allowed opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="inline-flex items-center justify-center w-10 h-10 rounded-2xl font-display text-lg font-bold text-white shadow-sm"
                    style={{ backgroundColor: unlocked ? cat.color : '#475569' }}
                  >
                    {lvl.id}
                  </span>

                  {!unlocked ? (
                    <Lock className="w-5 h-5 text-slate-400 mt-1" />
                  ) : prog?.completed ? (
                    <div className="flex items-center gap-0.5 mt-1">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            s <= stars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-200 fill-slate-100'
                          }`}
                        />
                      ))}
                    </div>
                  ) : (
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600">
                      <Play className="w-4 h-4 fill-current" />
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  <div
                    className={`text-[11px] font-bold ${
                      unlocked ? 'text-slate-500' : 'text-slate-500'
                    }`}
                  >
                    {cat.name}
                  </div>
                  <div
                    className={`font-display text-base font-bold leading-tight mt-0.5 ${
                      unlocked ? 'text-sky-950' : 'text-slate-300'
                    }`}
                  >
                    {lvl.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                    {prog?.completed ? `Best: ${prog.bestScore} pts` : lvl.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
