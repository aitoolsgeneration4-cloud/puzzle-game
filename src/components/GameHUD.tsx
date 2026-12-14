import {
  Clock,
  Compass,
  Eye,
  Lightbulb,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useState } from 'react';
import { CATEGORIES } from '../game/levels';
import type { DifficultyMode, LevelConfig, PuzzleRuntimeStatus } from '../game/types';

interface GameHUDProps {
  level: LevelConfig;
  difficulty: DifficultyMode;
  elapsedSec: number;
  status: PuzzleRuntimeStatus;
  soundEnabled: boolean;
  jigsawPreviewUrl: string | null;
  onHint: () => void;
  onRestart: () => void;
  onPause: () => void;
  onResetCamera: () => void;
  onToggleSound: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  level,
  difficulty,
  elapsedSec,
  status,
  soundEnabled,
  jigsawPreviewUrl,
  onHint,
  onRestart,
  onPause,
  onResetCamera,
  onToggleSound,
}) => {
  const [showPreview, setShowPreview] = useState(false);
  const cat = CATEGORIES[level.category];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Compact Perimeter HUD */}
      <div className="flex items-start justify-between gap-2">
        {/* Level Title & Category */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl bg-white/95 px-3.5 py-2 shadow-lg border-2 border-sky-100">
          <span
            className="w-9 h-9 rounded-xl font-display font-bold text-white flex items-center justify-center text-base shrink-0"
            style={{ backgroundColor: cat.color }}
          >
            {level.id}
          </span>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-base text-sky-950 truncate max-w-[140px] sm:max-w-[240px]">
              {level.title}
            </div>
            <div className="text-[11px] font-semibold text-slate-500 capitalize">
              {cat.shortName} · {difficulty} · {status.progressText}
            </div>
          </div>
        </div>

        {/* Timer & Moves */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-white/95 px-3.5 py-2 shadow-lg border-2 border-sky-100 text-sky-950">
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-sky-500" />
            <span className="font-display font-bold text-base tabular-nums">
              {formatTimer(elapsedSec)}
            </span>
          </div>
          <span className="text-slate-300" aria-hidden="true">|</span>
          <div className="text-xs font-bold text-slate-600 tabular-nums">
            {status.moves} moves
          </div>
        </div>

        {/* Pause & Sound */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="w-11 h-11 rounded-2xl bg-white/95 text-sky-900 shadow-lg border-2 border-sky-100 flex items-center justify-center hover:bg-white active:scale-95 transition"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="w-11 h-11 rounded-2xl bg-white/95 text-sky-900 shadow-lg border-2 border-sky-100 flex items-center justify-center hover:bg-white active:scale-95 transition"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Optional Jigsaw Reference Picture Card */}
      {jigsawPreviewUrl && showPreview && (
        <div className="pointer-events-auto self-end mr-1 w-36 sm:w-44 rounded-2xl bg-white p-2 shadow-2xl border-2 border-violet-300 animate-pop-in">
          <img
            src={jigsawPreviewUrl}
            alt="Puzzle reference picture"
            className="w-full aspect-square rounded-xl object-cover"
          />
          <div className="text-[11px] font-bold text-center text-violet-800 mt-1">
            Target Picture
          </div>
        </div>
      )}

      {/* Bottom Compact Action Dock */}
      <div className="flex flex-col items-center gap-2">
        <div className="pointer-events-none rounded-xl bg-sky-950/80 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white shadow">
          {status.instruction}
        </div>

        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-white/95 p-2 shadow-xl border-2 border-sky-100">
          <button
            type="button"
            onClick={onHint}
            disabled={status.hintsLeft <= 0}
            className={`h-11 px-4 rounded-xl font-bold text-sm flex items-center gap-1.5 transition whitespace-nowrap ${
              status.hintsLeft > 0
                ? 'bg-amber-400 text-amber-950 border-b-4 border-amber-600 hover:bg-amber-300 active:translate-y-0.5'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
            Hint ({status.hintsLeft})
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="h-11 px-4 rounded-xl bg-sky-100 text-sky-900 font-bold text-sm flex items-center gap-1.5 hover:bg-sky-200 active:scale-95 transition whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Restart
          </button>

          <button
            type="button"
            onClick={onResetCamera}
            aria-label="Center camera"
            className="h-11 px-3 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm flex items-center gap-1.5 hover:bg-slate-200 active:scale-95 transition whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            <span className="hidden sm:inline">Center</span>
          </button>

          {jigsawPreviewUrl && (
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className={`h-11 px-3.5 rounded-xl font-bold text-sm flex items-center gap-1.5 transition whitespace-nowrap ${
                showPreview
                  ? 'bg-violet-500 text-white'
                  : 'bg-violet-100 text-violet-900 hover:bg-violet-200'
              }`}
            >
              <Eye className="w-4 h-4" />
              Preview
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
