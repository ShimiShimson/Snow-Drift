import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { RoundModal } from './components/RoundModal';
import { TitleScreen } from './components/TitleScreen';
import { WorkshopModal } from './components/WorkshopModal';
import { soundEngine } from './game/audio';
import { SnowPlowEngine } from './game/SnowPlowEngine';
import {
  GamePhase,
  HudSnapshot,
  PlayerProgress,
  RoundSummary,
  ShopItemKey,
  TruckPaintKey,
  UpgradeKey,
} from './game/types';
import {
  getPaintDefinition,
  getUpgradeCost,
  getUpgradeDefinition,
  loadProgress,
  resetProgress,
  saveProgress,
  SHOP_ITEMS,
} from './game/upgrades';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  round: 1,
  blockName: 'Maple Lane',
  blockSubtitle: 'Quiet crossroads & snow-capped cottages',
  timeRemaining: 78,
  totalTime: 78,
  clearedCount: 0,
  totalSnowCount: 1,
  targetPercent: 82,
  clearedPercent: 0,
  score: 0,
  roundCoins: 0,
  totalCoins: 0,
  bonusCoinsCollected: 0,
  totalBonusCoins: 0,
  combo: 0,
  comboMultiplier: 1,
  comboTimerRatio: 0,
  isDrifting: false,
  isBoosting: false,
  batteryRatio: 1,
  speedKmh: 0,
  maxComboReached: 1,
  spotlessCleared: false,
  lastCoinPopup: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SnowPlowEngine | null>(null);

  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);

  const [roundSummary, setRoundSummary] = useState<RoundSummary | null>(null);
  const [gameOverSummary, setGameOverSummary] = useState<{
    round: number;
    blockName: string;
    clearedPercent: number;
    targetPercent: number;
    score: number;
    coinsEarned: number;
  } | null>(null);
  const [workshopReturnContext, setWorkshopReturnContext] = useState<{
    target: 'title' | 'nextRound' | 'retryRound';
    roundNumber: number;
  }>({ target: 'title', roundNumber: 1 });

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initial = progressRef.current;
    const engine = new SnowPlowEngine(
      mount,
      initial.upgrades,
      initial.ownedItems,
      initial.equippedPaint,
      initial.coins,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onPhaseChange: (nextPhase) => setPhase(nextPhase),
        onRoundComplete: (summary) => {
          setRoundSummary(summary);
          setProgress((prev) => {
            const updated: PlayerProgress = {
              ...prev,
              coins: prev.coins + summary.totalCoinsEarned,
              bestScore: Math.max(prev.bestScore, summary.score),
              highestRound: Math.max(prev.highestRound, summary.round + 1),
              totalBlocksCleared: prev.totalBlocksCleared + 1,
            };
            saveProgress(updated);
            engineRef.current?.setBankCoins(updated.coins);
            return updated;
          });
        },
        onGameOver: (summary) => {
          setGameOverSummary(summary);
          setProgress((prev) => {
            const updated: PlayerProgress = {
              ...prev,
              coins: prev.coins + summary.coinsEarned,
              bestScore: Math.max(prev.bestScore, summary.score),
            };
            saveProgress(updated);
            engineRef.current?.setBankCoins(updated.coins);
            return updated;
          });
        },
      },
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Global mute shortcut (M)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        const nextMuted = soundEngine.toggleMute();
        setMuted(nextMuted);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleStart = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    setRoundSummary(null);
    setGameOverSummary(null);
    engineRef.current?.startNewGame();
  }, []);

  const handleOpenWorkshopFromTitle = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    setWorkshopReturnContext({ target: 'title', roundNumber: 1 });
    engineRef.current?.setPhase('workshop');
  }, []);

  const handleOpenWorkshopFromRoundComplete = useCallback(() => {
    soundEngine.playClick();
    const nextR = roundSummary ? roundSummary.round + 1 : hud.round + 1;
    setWorkshopReturnContext({ target: 'nextRound', roundNumber: nextR });
    engineRef.current?.setPhase('workshop');
  }, [roundSummary, hud.round]);

  const handleOpenWorkshopFromGameOver = useCallback(() => {
    soundEngine.playClick();
    const retryR = gameOverSummary ? gameOverSummary.round : hud.round;
    setWorkshopReturnContext({ target: 'retryRound', roundNumber: retryR });
    engineRef.current?.setPhase('workshop');
  }, [gameOverSummary, hud.round]);

  const handlePurchaseUpgrade = useCallback((key: UpgradeKey) => {
    soundEngine.unlock();
    setProgress((prev) => {
      const def = getUpgradeDefinition(key);
      const currentLvl = prev.upgrades[key];
      if (currentLvl >= def.maxLevel) return prev;
      const cost = getUpgradeCost(def, currentLvl);
      if (prev.coins < cost) return prev;

      const updated: PlayerProgress = {
        ...prev,
        coins: prev.coins - cost,
        upgrades: {
          ...prev.upgrades,
          [key]: currentLvl + 1,
        },
      };
      saveProgress(updated);
      engineRef.current?.setCustomization(
        updated.upgrades,
        updated.ownedItems,
        updated.equippedPaint,
        updated.coins,
      );
      soundEngine.playUpgradePurchase();
      return updated;
    });
  }, []);

  const handlePurchaseItem = useCallback((key: ShopItemKey) => {
    soundEngine.unlock();
    setProgress((prev) => {
      if (prev.ownedItems.includes(key)) return prev;
      const item = SHOP_ITEMS.find((i) => i.key === key);
      if (!item || prev.coins < item.cost) return prev;

      const updated: PlayerProgress = {
        ...prev,
        coins: prev.coins - item.cost,
        ownedItems: [...prev.ownedItems, key],
      };
      saveProgress(updated);
      engineRef.current?.setCustomization(
        updated.upgrades,
        updated.ownedItems,
        updated.equippedPaint,
        updated.coins,
      );
      soundEngine.playUpgradePurchase();
      return updated;
    });
  }, []);

  const handleSelectOrBuyPaint = useCallback((key: TruckPaintKey) => {
    soundEngine.unlock();
    setProgress((prev) => {
      const alreadyOwned = prev.ownedPaints.includes(key);
      const paint = getPaintDefinition(key);
      if (!alreadyOwned && prev.coins < paint.cost) return prev;

      const updated: PlayerProgress = {
        ...prev,
        coins: alreadyOwned ? prev.coins : prev.coins - paint.cost,
        ownedPaints: alreadyOwned ? prev.ownedPaints : [...prev.ownedPaints, key],
        equippedPaint: key,
      };
      saveProgress(updated);
      engineRef.current?.setCustomization(
        updated.upgrades,
        updated.ownedItems,
        updated.equippedPaint,
        updated.coins,
      );
      if (alreadyOwned) {
        soundEngine.playClick();
      } else {
        soundEngine.playUpgradePurchase();
      }
      return updated;
    });
  }, []);

  const handleResetUpgrades = useCallback(() => {
    soundEngine.playClick();
    const fresh = resetProgress();
    setProgress(fresh);
    engineRef.current?.setCustomization(
      fresh.upgrades,
      fresh.ownedItems,
      fresh.equippedPaint,
      fresh.coins,
    );
  }, []);

  const handleWorkshopContinue = useCallback(() => {
    soundEngine.playClick();
    if (workshopReturnContext.target === 'nextRound') {
      setRoundSummary(null);
      engineRef.current?.startRound(workshopReturnContext.roundNumber);
    } else if (workshopReturnContext.target === 'retryRound') {
      setGameOverSummary(null);
      engineRef.current?.startRound(workshopReturnContext.roundNumber);
    } else {
      engineRef.current?.setPhase('title');
    }
  }, [workshopReturnContext]);

  const handlePause = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.setPhase('playing');
  }, []);

  const handleRestartRound = useCallback(() => {
    soundEngine.playClick();
    setRoundSummary(null);
    setGameOverSummary(null);
    engineRef.current?.startRound(hud.round);
  }, [hud.round]);

  const handleNextRound = useCallback(() => {
    soundEngine.playClick();
    const nextR = roundSummary ? roundSummary.round + 1 : hud.round + 1;
    setRoundSummary(null);
    engineRef.current?.startRound(nextR);
  }, [roundSummary, hud.round]);

  const handleQuitToTitle = useCallback(() => {
    soundEngine.playClick();
    setRoundSummary(null);
    setGameOverSummary(null);
    engineRef.current?.setPhase('title');
  }, []);

  const handleFinishEarly = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.finishShiftEarly();
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#1b293d]">
      {/* Isolated WebGL canvas mount — never re-rendered by HUD state changes */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {phase === 'title' && (
        <TitleScreen
          progress={progress}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStart={handleStart}
          onOpenWorkshop={handleOpenWorkshopFromTitle}
        />
      )}

      {phase === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onFinishEarly={handleFinishEarly}
        />
      )}

      {phase === 'workshop' && (
        <WorkshopModal
          progress={progress}
          nextRound={
            workshopReturnContext.target === 'title'
              ? null
              : workshopReturnContext.roundNumber
          }
          onPurchaseUpgrade={handlePurchaseUpgrade}
          onPurchaseItem={handlePurchaseItem}
          onSelectOrBuyPaint={handleSelectOrBuyPaint}
          onContinue={handleWorkshopContinue}
          onResetUpgrades={handleResetUpgrades}
        />
      )}

      {(phase === 'paused' || phase === 'roundComplete' || phase === 'gameOver') && (
        <RoundModal
          phase={phase}
          roundSummary={roundSummary}
          gameOverSummary={gameOverSummary}
          onResume={handleResume}
          onRestartRound={handleRestartRound}
          onNextRound={handleNextRound}
          onOpenWorkshop={
            phase === 'roundComplete'
              ? handleOpenWorkshopFromRoundComplete
              : handleOpenWorkshopFromGameOver
          }
          onQuitToTitle={handleQuitToTitle}
        />
      )}
    </div>
  );
}
