import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { HomeScreen } from './components/HomeScreen';
import { LevelSelectScreen } from './components/LevelSelectScreen';
import { OfflineBanner } from './components/OfflineBanner';
import { PauseModal } from './components/PauseModal';
import { SettingsModal } from './components/SettingsModal';
import { VictoryModal } from './components/VictoryModal';
import { soundEngine } from './game/audio';
import { getLevelById } from './game/levels';
import { PuzzleEngine } from './game/PuzzleEngine';
import {
  clearSaveState,
  getCompletedCount,
  getTotalScore,
  getTotalStars,
  loadSaveState,
  persistSaveState,
} from './game/storage';
import type {
  DifficultyMode,
  GameSettings,
  LevelConfig,
  PuzzleCategory,
  PuzzleRuntimeStatus,
  SaveState,
  ScreenMode,
  VictoryResult,
} from './game/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PuzzleEngine | null>(null);

  const [saveState, setSaveState] = useState<SaveState>(() => loadSaveState());
  const [screen, setScreen] = useState<ScreenMode>('home');
  const [levelFilter, setLevelFilter] = useState<PuzzleCategory | 'all'>('all');
  const [showSettings, setShowSettings] = useState(false);

  const [activeLevel, setActiveLevel] = useState<LevelConfig | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [jigsawPreviewUrl, setJigsawPreviewUrl] = useState<string | null>(null);
  const [victory, setVictory] = useState<VictoryResult | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<PuzzleRuntimeStatus>({
    moves: 0,
    progressText: '0/0',
    progressRatio: 0,
    instruction: 'Tap pieces to solve',
    hintsLeft: 3,
  });

  // Mutable refs for engine callbacks so WebGL canvas is never recreated
  const activeLevelRef = useRef<LevelConfig | null>(null);
  const elapsedRef = useRef(0);
  const settingsRef = useRef(saveState.settings);
  const hintsUsedRef = useRef(0);

  useEffect(() => {
    activeLevelRef.current = activeLevel;
  }, [activeLevel]);

  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  useEffect(() => {
    settingsRef.current = saveState.settings;
    soundEngine.setSoundEnabled(saveState.settings.soundEnabled);
    soundEngine.setMusicEnabled(saveState.settings.musicEnabled);
    engineRef.current?.setAutoRotateCamera(saveState.settings.autoRotateCamera);
  }, [saveState.settings]);

  const handleWin = useCallback((finalMoves: number) => {
    const level = activeLevelRef.current;
    if (!level) return;

    const timeSec = Math.max(1, elapsedRef.current);
    const diff = settingsRef.current.difficulty;
    const parMult = diff === 'easy' ? 1.5 : diff === 'medium' ? 1.0 : 0.78;
    const threeStarPar = Math.round(level.baseParSec * parMult);
    const twoStarPar = Math.round(threeStarPar * 1.75);

    let stars = 1;
    if (timeSec <= threeStarPar && hintsUsedRef.current <= 1) stars = 3;
    else if (timeSec <= twoStarPar) stars = 2;

    const diffBonus = diff === 'easy' ? 1 : diff === 'medium' ? 1.25 : 1.5;
    const timeBonus = Math.max(0, (twoStarPar - timeSec) * 12);
    const hintPenalty = hintsUsedRef.current * 45;
    const score = Math.max(
      150,
      Math.round((500 + stars * 200 + timeBonus - hintPenalty) * diffBonus)
    );

    let unlockedNext: number | null = null;
    let isNewBest = false;

    setSaveState((prev) => {
      const prevProg = prev.progress[level.id];
      const bestScore = Math.max(prevProg?.bestScore || 0, score);
      isNewBest = score > (prevProg?.bestScore || 0);
      const bestTimeSec =
        prevProg?.bestTimeSec && prevProg.bestTimeSec > 0
          ? Math.min(prevProg.bestTimeSec, timeSec)
          : timeSec;

      const nextUnlocked =
        level.id >= prev.unlockedLevel && level.id < 60
          ? level.id + 1
          : prev.unlockedLevel;
      if (nextUnlocked > prev.unlockedLevel) {
        unlockedNext = nextUnlocked;
      }

      const nextState: SaveState = {
        ...prev,
        unlockedLevel: nextUnlocked,
        progress: {
          ...prev.progress,
          [level.id]: {
            completed: true,
            stars: Math.max(prevProg?.stars || 0, stars),
            bestScore,
            bestTimeSec,
          },
        },
      };
      persistSaveState(nextState);
      return nextState;
    });

    setVictory({
      level,
      timeSec,
      moves: finalMoves,
      stars,
      score,
      isNewBest,
      unlockedNextLevel: unlockedNext,
    });
  }, []);

  // Initialize isolated Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new PuzzleEngine(mount, {
      onStatusChange: (st) => setRuntimeStatus(st),
      onWin: (moves) => handleWin(moves),
      onJigsawPreviewReady: (url) => setJigsawPreviewUrl(url),
    });
    engine.setAutoRotateCamera(settingsRef.current.autoRotateCamera);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleWin]);

  // Puzzle timer loop
  useEffect(() => {
    if (screen !== 'playing' || !activeLevel || isPaused || victory) return;
    const timer = window.setInterval(() => {
      setElapsedSec((t) => t + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, activeLevel, isPaused, victory]);

  const startLevel = useCallback(
    (level: LevelConfig, overrideDifficulty?: DifficultyMode) => {
      soundEngine.unlock();
      soundEngine.playClick();
      const diff = overrideDifficulty || saveState.settings.difficulty;
      hintsUsedRef.current = 0;
      setActiveLevel(level);
      setElapsedSec(0);
      setIsPaused(false);
      setVictory(null);
      setScreen('playing');
      engineRef.current?.loadLevel(level, diff);
    },
    [saveState.settings.difficulty]
  );

  const updateSettings = useCallback((next: GameSettings) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setSaveState((prev) => {
      const updated = { ...prev, settings: next };
      persistSaveState(updated);
      return updated;
    });
  }, []);

  const handleRestart = useCallback(() => {
    if (!activeLevel) return;
    startLevel(activeLevel);
  }, [activeLevel, startLevel]);

  const handleHint = useCallback(() => {
    if (!engineRef.current) return;
    const used = engineRef.current.useHint();
    if (used) {
      hintsUsedRef.current += 1;
    }
  }, []);

  const goHome = useCallback(() => {
    soundEngine.playClick();
    setIsPaused(false);
    setVictory(null);
    setActiveLevel(null);
    setScreen('home');
    engineRef.current?.clearBoardToHome();
  }, []);

  const goLevelSelect = useCallback((cat: PuzzleCategory | 'all' = 'all') => {
    soundEngine.unlock();
    soundEngine.playClick();
    setIsPaused(false);
    setVictory(null);
    setLevelFilter(cat);
    setScreen('levels');
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-sky-400">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="3D Puzzle World"
      />

      {screen === 'home' && (
        <HomeScreen
          unlockedLevel={saveState.unlockedLevel}
          completedCount={getCompletedCount(saveState)}
          totalStars={getTotalStars(saveState)}
          totalScore={getTotalScore(saveState)}
          settings={saveState.settings}
          onPlayNext={() => startLevel(getLevelById(saveState.unlockedLevel))}
          onOpenLevels={goLevelSelect}
          onOpenSettings={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setShowSettings(true);
          }}
          onToggleSound={() =>
            updateSettings({
              ...saveState.settings,
              soundEnabled: !saveState.settings.soundEnabled,
            })
          }
          onToggleMusic={() =>
            updateSettings({
              ...saveState.settings,
              musicEnabled: !saveState.settings.musicEnabled,
            })
          }
          onChangeDifficulty={(d) =>
            updateSettings({ ...saveState.settings, difficulty: d })
          }
        />
      )}

      {screen === 'levels' && (
        <LevelSelectScreen
          saveState={saveState}
          selectedCategory={levelFilter}
          onSelectCategory={(c) => {
            soundEngine.playClick();
            setLevelFilter(c);
          }}
          onSelectLevel={(lvl) => startLevel(lvl)}
          onChangeDifficulty={(d) =>
            updateSettings({ ...saveState.settings, difficulty: d })
          }
          onBack={goHome}
        />
      )}

      {screen === 'playing' && activeLevel && (
        <GameHUD
          level={activeLevel}
          difficulty={saveState.settings.difficulty}
          elapsedSec={elapsedSec}
          status={runtimeStatus}
          soundEnabled={saveState.settings.soundEnabled}
          jigsawPreviewUrl={jigsawPreviewUrl}
          onHint={handleHint}
          onRestart={handleRestart}
          onPause={() => {
            soundEngine.playClick();
            setIsPaused(true);
            engineRef.current?.setPaused(true);
          }}
          onResetCamera={() => {
            soundEngine.playClick();
            engineRef.current?.resetCamera();
          }}
          onToggleSound={() =>
            updateSettings({
              ...saveState.settings,
              soundEnabled: !saveState.settings.soundEnabled,
            })
          }
        />
      )}

      {isPaused && activeLevel && !victory && (
        <PauseModal
          level={activeLevel}
          onResume={() => {
            soundEngine.playClick();
            setIsPaused(false);
            engineRef.current?.setPaused(false);
          }}
          onRestart={handleRestart}
          onLevelSelect={() => goLevelSelect('all')}
          onSettings={() => {
            soundEngine.playClick();
            setShowSettings(true);
          }}
          onHome={goHome}
        />
      )}

      {victory && (
        <VictoryModal
          result={victory}
          onNextLevel={() => {
            const nextId = Math.min(60, victory.level.id + 1);
            startLevel(getLevelById(nextId));
          }}
          onReplay={handleRestart}
          onLevelSelect={() => goLevelSelect('all')}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={saveState.settings}
          onUpdateSettings={updateSettings}
          onResetProgress={() => {
            const fresh = clearSaveState();
            setSaveState(fresh);
            soundEngine.playError();
          }}
          onClose={() => {
            soundEngine.playClick();
            setShowSettings(false);
          }}
        />
      )}

      <OfflineBanner />
    </main>
  );
}
