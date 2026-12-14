import { Music, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import React, { useState } from 'react';
import type { DifficultyMode, GameSettings } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const DIFFICULTIES: { id: DifficultyMode; label: string; desc: string }[] = [
  { id: 'easy', label: 'Easy', desc: 'More hints & relaxed par time' },
  { id: 'medium', label: 'Medium', desc: 'Balanced challenge (+25% score)' },
  { id: 'hard', label: 'Hard', desc: 'Deeper puzzles (+50% score)' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border-4 border-sky-200 animate-pop-in max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-sky-950">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center hover:bg-slate-200 active:scale-95 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Sound Effects */}
          <div className="flex items-center justify-between rounded-2xl bg-sky-50 px-4 py-3.5 border border-sky-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500 text-white flex items-center justify-center">
                {settings.soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </div>
              <div>
                <div className="font-bold text-slate-900">Sound Effects</div>
                <div className="text-xs text-slate-500">Tile pops, chimes & victory fanfare</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
              className={`min-w-[68px] h-11 rounded-xl font-bold text-sm transition ${
                settings.soundEnabled
                  ? 'bg-emerald-500 text-white border-b-4 border-emerald-700'
                  : 'bg-slate-200 text-slate-600 border-b-4 border-slate-300'
              }`}
            >
              {settings.soundEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Background Music */}
          <div className="flex items-center justify-between rounded-2xl bg-sky-50 px-4 py-3.5 border border-sky-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-500 text-white flex items-center justify-center">
                <Music className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-slate-900">Island Music</div>
                <div className="text-xs text-slate-500">Cheerful looping marimba melody</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, musicEnabled: !settings.musicEnabled })}
              className={`min-w-[68px] h-11 rounded-xl font-bold text-sm transition ${
                settings.musicEnabled
                  ? 'bg-emerald-500 text-white border-b-4 border-emerald-700'
                  : 'bg-slate-200 text-slate-600 border-b-4 border-slate-300'
              }`}
            >
              {settings.musicEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Difficulty Mode */}
          <div className="rounded-2xl bg-amber-50 p-4 border border-amber-100">
            <div className="font-bold text-slate-900 mb-2.5">Difficulty Mode</div>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTIES.map((d) => {
                const active = settings.difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, difficulty: d.id })}
                    className={`py-2.5 px-2 rounded-xl font-bold text-sm transition ${
                      active
                        ? 'bg-amber-500 text-white border-b-4 border-amber-700 shadow-sm'
                        : 'bg-white text-slate-700 border border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-amber-900/80">
              {DIFFICULTIES.find((d) => d.id === settings.difficulty)?.desc}
            </p>
          </div>

          {/* Home Camera Orbit */}
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 border border-slate-200">
            <div>
              <div className="font-bold text-slate-900 text-sm">Scenic Island Camera</div>
              <div className="text-xs text-slate-500">Slowly orbit sky island on home screen</div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ ...settings, autoRotateCamera: !settings.autoRotateCamera })
              }
              className={`min-w-[68px] h-10 rounded-xl font-bold text-xs transition ${
                settings.autoRotateCamera
                  ? 'bg-sky-500 text-white border-b-4 border-sky-700'
                  : 'bg-slate-200 text-slate-600 border-b-4 border-slate-300'
              }`}
            >
              {settings.autoRotateCamera ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Install App if available */}
          <div className="flex justify-center pt-1">
            <PWAInstallButton variant="compact" />
          </div>

          {/* Reset Progress */}
          <div className="pt-2 border-t border-slate-200">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50 transition"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Saved Progress
              </button>
            ) : (
              <div className="rounded-2xl bg-rose-50 p-3 border border-rose-200 text-center">
                <p className="text-xs font-bold text-rose-800 mb-2">
                  Reset all unlocked levels and stars?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 py-2 rounded-xl bg-white text-slate-700 text-xs font-bold border border-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="flex-1 py-2 rounded-xl bg-rose-500 text-white text-xs font-bold border-b-4 border-rose-700"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
