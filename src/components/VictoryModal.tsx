import { ArrowRight, Grid, RotateCcw, Star, Trophy } from 'lucide-react';
import React from 'react';
import type { VictoryResult } from '../game/types';

interface VictoryModalProps {
  result: VictoryResult;
  onNextLevel: () => void;
  onReplay: () => void;
  onLevelSelect: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  result,
  onNextLevel,
  onReplay,
  onLevelSelect,
}) => {
  const hasNext = result.level.id < 60;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-7 text-center shadow-2xl border-4 border-amber-300 animate-pop-in">
        <div className="mx-auto -mt-12 mb-2 w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center shadow-lg border-4 border-white">
          <Trophy className="w-10 h-10 text-white" />
        </div>

        <div className="text-xs font-bold text-amber-600 tracking-wide">
          Level {result.level.id} Complete
        </div>
        <h2 className="font-display text-3xl font-bold text-sky-950 mt-0.5">
          {result.level.title}
        </h2>

        {/* 3-Star Showcase */}
        <div className="mt-5 flex items-center justify-center gap-3">
          {[1, 2, 3].map((idx) => {
            const earned = idx <= result.stars;
            return (
              <div
                key={idx}
                className={`transition-transform duration-300 ${
                  idx === 2 ? '-translate-y-2 scale-110' : ''
                }`}
              >
                <Star
                  className={`w-12 h-12 ${
                    earned
                      ? 'text-amber-400 fill-amber-400 drop-shadow'
                      : 'text-slate-200 fill-slate-100'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Score & Stats */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-sky-50 p-3 border border-sky-100">
            <div className="text-xs font-semibold text-slate-500">Score</div>
            <div className="font-display text-xl font-bold text-sky-900 tabular-nums mt-0.5">
              {result.score}
            </div>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-3 border border-emerald-100">
            <div className="text-xs font-semibold text-slate-500">Time</div>
            <div className="font-display text-xl font-bold text-emerald-800 tabular-nums mt-0.5">
              {formatTime(result.timeSec)}
            </div>
          </div>
          <div className="rounded-2xl bg-violet-50 p-3 border border-violet-100">
            <div className="text-xs font-semibold text-slate-500">Moves</div>
            <div className="font-display text-xl font-bold text-violet-900 tabular-nums mt-0.5">
              {result.moves}
            </div>
          </div>
        </div>

        {result.isNewBest && (
          <div className="mt-3 text-xs font-bold text-emerald-600">
            New Personal Best Score!
          </div>
        )}
        {result.unlockedNextLevel && (
          <div className="mt-1 text-xs font-bold text-sky-600">
            Level {result.unlockedNextLevel} Unlocked!
          </div>
        )}

        {/* Primary & Secondary Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          {hasNext && (
            <button
              type="button"
              onClick={onNextLevel}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 px-6 text-lg font-bold text-white border-b-4 border-emerald-700 shadow-lg hover:bg-emerald-400 active:translate-y-0.5 transition"
            >
              Next Level
              <ArrowRight className="w-5 h-5" />
            </button>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="flex items-center justify-center gap-2 rounded-2xl bg-sky-100 py-3 px-4 text-sm font-bold text-sky-900 border-b-4 border-sky-200 hover:bg-sky-200 active:translate-y-0.5 transition"
            >
              <RotateCcw className="w-4 h-4" />
              Replay
            </button>
            <button
              type="button"
              onClick={onLevelSelect}
              className="flex items-center justify-center gap-2 rounded-2xl bg-slate-100 py-3 px-4 text-sm font-bold text-slate-800 border-b-4 border-slate-200 hover:bg-slate-200 active:translate-y-0.5 transition"
            >
              <Grid className="w-4 h-4" />
              All Levels
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
