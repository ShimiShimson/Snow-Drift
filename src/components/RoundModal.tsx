import React from 'react';
import { ArrowRight, Coins, Play, RotateCcw, Trophy, Wrench } from 'lucide-react';
import { GamePhase, RoundSummary } from '../game/types';

interface RoundModalProps {
  phase: GamePhase;
  roundSummary: RoundSummary | null;
  gameOverSummary: {
    round: number;
    blockName: string;
    clearedPercent: number;
    targetPercent: number;
    score: number;
    coinsEarned: number;
  } | null;
  onResume: () => void;
  onRestartRound: () => void;
  onNextRound: () => void;
  onOpenWorkshop: () => void;
  onQuitToTitle: () => void;
}

export const RoundModal: React.FC<RoundModalProps> = ({
  phase,
  roundSummary,
  gameOverSummary,
  onResume,
  onRestartRound,
  onNextRound,
  onOpenWorkshop,
  onQuitToTitle,
}) => {
  if (phase === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-4">
        <div className="w-full max-w-sm bg-[#111c2d] border border-white/14 rounded-2xl p-6 shadow-2xl">
          <h2 className="font-display font-bold text-2xl text-white mb-1">Shift Paused</h2>
          <p className="text-sm text-slate-400 mb-6">
            Catch your breath before heading back out into the snow.
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume Shift</span>
            </button>

            <button
              type="button"
              onClick={onRestartRound}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1a2940] hover:bg-[#233754] border border-white/10 text-slate-100 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart Block</span>
            </button>

            <button
              type="button"
              onClick={onQuitToTitle}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-transparent hover:bg-white/5 text-slate-300 font-medium text-sm cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'roundComplete' && roundSummary) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-4">
        <div className="w-full max-w-md bg-[#111c2d] border border-white/14 rounded-2xl p-6 md:p-7 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-xs text-emerald-300 font-medium">
                Block {roundSummary.round.toString().padStart(2, '0')} Cleared
                {roundSummary.spotless ? ' · Spotless 100%' : ''}
              </div>
              <h2 className="font-display font-bold text-2xl text-white">
                {roundSummary.blockName}
              </h2>
            </div>
          </div>

          <div className="rounded-xl bg-[#162438] border border-white/10 p-4 space-y-2.5 text-sm mb-6">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Road Snow Cleared</span>
              <span className="font-mono-num font-bold text-white">
                {roundSummary.clearedPercent}% (Goal {roundSummary.targetPercent}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Peak Combo Multiplier</span>
              <span className="font-mono-num font-bold text-amber-300">
                x{roundSummary.maxCombo}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Bonus Coin Tokens</span>
              <span className="font-mono-num font-semibold text-amber-200">
                {roundSummary.bonusCoinsCollected} / {roundSummary.totalBonusCoins}
              </span>
            </div>
            <div className="h-px bg-white/10 my-1" />
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Plowing Tips</span>
              <span className="font-mono-num text-slate-200">
                +{roundSummary.snowCoinsEarned}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Time Bonus ({roundSummary.timeLeft}s)</span>
              <span className="font-mono-num text-slate-200">
                +{roundSummary.timeBonusCoins}
              </span>
            </div>
            {roundSummary.spotlessBonusCoins > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-emerald-300">Spotless 100% Bonus</span>
                <span className="font-mono-num font-semibold text-emerald-300">
                  +{roundSummary.spotlessBonusCoins}
                </span>
              </div>
            )}
            <div className="h-px bg-white/10 my-1" />
            <div className="flex items-center justify-between text-base">
              <span className="font-semibold text-white">Total Mission Payout</span>
              <span className="inline-flex items-center gap-1.5 font-mono-num font-bold text-amber-400">
                <Coins className="w-4 h-4" />
                <span>+{roundSummary.totalCoinsEarned}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenWorkshop}
              className="min-h-[44px] px-4 py-3 rounded-xl bg-[#1a2940] hover:bg-[#243856] border border-white/12 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4 text-amber-400" />
              <span>Plow Workshop</span>
            </button>

            <button
              type="button"
              onClick={onNextRound}
              className="min-h-[44px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>Block {roundSummary.round + 1}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'gameOver' && gameOverSummary) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4">
        <div className="w-full max-w-md bg-[#111c2d] border border-white/14 rounded-2xl p-6 md:p-7 shadow-2xl">
          <div className="text-xs text-rose-300 font-medium mb-1">
            Shift Clock Expired · Block {gameOverSummary.round.toString().padStart(2, '0')}
          </div>
          <h2 className="font-display font-bold text-2xl text-white mb-2">
            Snowed Under on {gameOverSummary.blockName}
          </h2>
          <p className="text-sm text-slate-400 mb-5">
            You cleared {gameOverSummary.clearedPercent}% of the {gameOverSummary.targetPercent}% target. You keep all coins earned this shift for permanent upgrades.
          </p>

          <div className="rounded-xl bg-[#162438] border border-white/10 p-4 space-y-2 text-sm mb-6">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Shift Score</span>
              <span className="font-mono-num font-bold text-white">
                {gameOverSummary.score.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Coins Saved</span>
              <span className="inline-flex items-center gap-1.5 font-mono-num font-bold text-amber-400">
                <Coins className="w-4 h-4" />
                <span>+{gameOverSummary.coinsEarned}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <button
              type="button"
              onClick={onOpenWorkshop}
              className="min-h-[44px] px-4 py-3 rounded-xl bg-[#1a2940] hover:bg-[#243856] border border-white/12 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4 text-amber-400" />
              <span>Plow Workshop</span>
            </button>

            <button
              type="button"
              onClick={onRestartRound}
              className="min-h-[44px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry Block</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onQuitToTitle}
            className="w-full min-h-[40px] py-2 rounded-xl text-xs text-slate-400 hover:text-slate-200 hover:bg-white/5 cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    );
  }

  return null;
};
