import { Grid, Music, Play, Settings, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import { CATEGORIES, CATEGORY_ORDER } from '../game/levels';
import type { DifficultyMode, GameSettings, PuzzleCategory } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeScreenProps {
  unlockedLevel: number;
  completedCount: number;
  totalStars: number;
  totalScore: number;
  settings: GameSettings;
  onPlayNext: () => void;
  onOpenLevels: (initialCat?: PuzzleCategory | 'all') => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onChangeDifficulty: (d: DifficultyMode) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  unlockedLevel,
  completedCount,
  totalStars,
  totalScore,
  settings,
  onPlayNext,
  onOpenLevels,
  onOpenSettings,
  onToggleSound,
  onToggleMusic,
  onChangeDifficulty,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Perimeter Bar: Stats & Quick Audio/Settings */}
      <div className="flex items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-4 rounded-2xl bg-white/92 px-4 py-2.5 shadow-lg border-2 border-sky-100 text-sky-950">
          <div className="flex items-center gap-1.5">
            <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
            <span className="font-display font-bold text-base tabular-nums">
              {totalStars} / 180
            </span>
          </div>
          <span className="text-sky-200 font-bold" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-emerald-500" />
            <span className="font-display font-bold text-base tabular-nums">
              {totalScore}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={settings.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="w-11 h-11 rounded-2xl bg-white/92 text-sky-900 shadow-lg border-2 border-sky-100 flex items-center justify-center hover:bg-white active:scale-95 transition"
          >
            {settings.soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={settings.musicEnabled ? 'Mute music' : 'Enable music'}
            className={`w-11 h-11 rounded-2xl shadow-lg border-2 flex items-center justify-center active:scale-95 transition ${
              settings.musicEnabled
                ? 'bg-white/92 text-violet-600 border-sky-100 hover:bg-white'
                : 'bg-white/80 text-slate-400 border-slate-200'
            }`}
          >
            <Music className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="w-11 h-11 rounded-2xl bg-white/92 text-sky-900 shadow-lg border-2 border-sky-100 flex items-center justify-center hover:bg-white active:scale-95 transition"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center-Left / Top Hero Title Lockup leaving 3D island clearly visible */}
      <div className="flex flex-col items-center text-center my-auto py-2">
        <div className="pointer-events-none animate-float-slow max-w-lg w-full px-2">
          <svg
            viewBox="0 0 640 165"
            className="w-full h-auto drop-shadow-[0_10px_18px_rgba(12,74,110,0.45)]"
            aria-label="Puzzle Adventure 3D"
          >
            <defs>
              <linearGradient id="titleFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#F97316" />
              </linearGradient>
            </defs>
            <text
              x="320"
              y="74"
              textAnchor="middle"
              fontFamily="Fredoka, ui-rounded, sans-serif"
              fontWeight="700"
              fontSize="66"
              fill="#0C4A6E"
              stroke="#FFFFFF"
              strokeWidth="14"
              strokeLinejoin="round"
            >
              PUZZLE ADVENTURE
            </text>
            <text
              x="320"
              y="74"
              textAnchor="middle"
              fontFamily="Fredoka, ui-rounded, sans-serif"
              fontWeight="700"
              fontSize="66"
              fill="url(#titleFill)"
            >
              PUZZLE ADVENTURE
            </text>
            <rect
              x="248"
              y="96"
              width="144"
              height="48"
              rx="18"
              fill="#10B981"
              stroke="#FFFFFF"
              strokeWidth="5"
            />
            <text
              x="320"
              y="129"
              textAnchor="middle"
              fontFamily="Fredoka, ui-rounded, sans-serif"
              fontWeight="700"
              fontSize="30"
              fill="#FFFFFF"
            >
              3D WORLD
            </text>
          </svg>
        </div>

        {/* Spacer so the 3D floating island centerpiece shines in the middle */}
        <div className="h-14 sm:h-24" />
      </div>

      {/* Bottom Action Console */}
      <div className="flex flex-col items-center gap-3">
        {/* Category Quick Ribbon */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 max-w-2xl">
          {CATEGORY_ORDER.map((catId) => {
            const meta = CATEGORIES[catId];
            return (
              <button
                key={catId}
                type="button"
                onClick={() => onOpenLevels(catId)}
                className="px-3 py-1.5 rounded-xl bg-white/92 hover:bg-white text-xs sm:text-sm font-bold text-slate-800 shadow border border-sky-100 flex items-center gap-1.5 active:scale-95 transition whitespace-nowrap"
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

        {/* Main CTA Row + Difficulty Selector */}
        <div className="pointer-events-auto w-full max-w-xl rounded-3xl bg-white/95 p-3.5 sm:p-4 shadow-2xl border-4 border-sky-200 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={onPlayNext}
              className="flex-1 flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-500 py-3.5 px-6 text-lg sm:text-xl font-bold text-white border-b-4 border-emerald-700 shadow-md hover:brightness-105 active:translate-y-0.5 transition whitespace-nowrap"
            >
              <Play className="w-6 h-6 fill-current" />
              {completedCount > 0 ? `Play Level ${unlockedLevel}` : 'Start Adventure'}
            </button>

            <button
              type="button"
              onClick={() => onOpenLevels('all')}
              className="flex items-center justify-center gap-2 rounded-2xl bg-sky-500 py-3.5 px-5 text-base font-bold text-white border-b-4 border-sky-700 shadow-md hover:bg-sky-400 active:translate-y-0.5 transition whitespace-nowrap"
            >
              <Grid className="w-5 h-5" />
              60 Levels
            </button>

            <PWAInstallButton />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500 mr-1">Mode:</span>
              {(['easy', 'medium', 'hard'] as DifficultyMode[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChangeDifficulty(d)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold capitalize transition ${
                    settings.difficulty === d
                      ? 'bg-amber-400 text-amber-950 border-b-2 border-amber-600'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <div className="text-xs font-semibold text-slate-500">
              Tap 3D pieces to solve · Drag sky to orbit
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
