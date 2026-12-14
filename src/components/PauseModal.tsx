import { Grid, Home, Play, RotateCcw, Settings } from 'lucide-react';
import React from 'react';
import type { LevelConfig } from '../game/types';

interface PauseModalProps {
  level: LevelConfig;
  onResume: () => void;
  onRestart: () => void;
  onLevelSelect: () => void;
  onSettings: () => void;
  onHome: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  level,
  onResume,
  onRestart,
  onLevelSelect,
  onSettings,
  onHome,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl border-4 border-sky-200 animate-pop-in">
        <div className="text-xs font-bold text-sky-600">Game Paused</div>
        <h2 className="font-display text-2xl font-bold text-sky-950 mt-1">
          Level {level.id}: {level.title}
        </h2>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-base font-bold text-white border-b-4 border-emerald-700 hover:bg-emerald-400 active:translate-y-0.5 transition"
          >
            <Play className="w-5 h-5 fill-current" />
            Resume Puzzle
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3 text-base font-bold text-amber-950 border-b-4 border-amber-600 hover:bg-amber-300 active:translate-y-0.5 transition"
          >
            <RotateCcw className="w-5 h-5" />
            Restart Level
          </button>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={onLevelSelect}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-sky-50 py-3 text-xs font-bold text-sky-900 border border-sky-200 hover:bg-sky-100 transition"
            >
              <Grid className="w-5 h-5 text-sky-600" />
              Levels
            </button>
            <button
              type="button"
              onClick={onSettings}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-sky-50 py-3 text-xs font-bold text-sky-900 border border-sky-200 hover:bg-sky-100 transition"
            >
              <Settings className="w-5 h-5 text-sky-600" />
              Settings
            </button>
            <button
              type="button"
              onClick={onHome}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-sky-50 py-3 text-xs font-bold text-sky-900 border border-sky-200 hover:bg-sky-100 transition"
            >
              <Home className="w-5 h-5 text-sky-600" />
              Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
