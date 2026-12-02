import React from 'react';
import { Pause, Volume2, VolumeX, Zap, CheckCircle2, Coins } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onFinishEarly: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onFinishEarly,
}) => {
  const quotaMet = hud.clearedPercent >= hud.targetPercent;
  const lowTime = hud.timeRemaining <= 15;

  // Combo visual growth: scales smoothly from 1.0 up to 1.30 as chain lengthens
  const comboActive = hud.combo > 0 && hud.comboTimerRatio > 0;
  const comboScale = comboActive ? Math.min(1.3, 1 + (hud.comboMultiplier - 1) * 0.042) : 1;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 md:p-6">
      {/* Top Perimeter Bar */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Block & Clock */}
        <div className="bg-[#111c2d]/92 border border-white/12 rounded-xl px-4 py-3 flex items-center gap-5 shadow-lg">
          <div>
            <div className="text-xs text-slate-400">
              Block {hud.round.toString().padStart(2, '0')} · {hud.blockName}
            </div>
            <div
              className={`font-mono-num text-2xl md:text-3xl font-bold leading-tight ${
                lowTime ? 'text-rose-400' : 'text-white'
              }`}
            >
              {formatClock(hud.timeRemaining)}
            </div>
          </div>

          <div className="h-9 w-px bg-white/10" />

          <div>
            <div className="text-xs text-slate-400">Score</div>
            <div className="font-mono-num text-lg md:text-xl font-bold text-slate-100">
              {hud.score.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Top-Center: Quota Met Action Prompt (appears only when quota reached) */}
        {quotaMet && (
          <button
            type="button"
            onClick={onFinishEarly}
            className="pointer-events-auto hidden md:inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Quota Met · Finish Shift (E) or Clear 100%</span>
          </button>
        )}

        {/* Top-Right: Snow Cleared %, Coins & Controls */}
        <div className="flex items-start gap-2.5">
          <div className="bg-[#111c2d]/92 border border-white/12 rounded-xl px-4 py-3 min-w-[205px] shadow-lg">
            <div className="flex items-center justify-between gap-4 text-xs mb-1.5">
              <span className="text-slate-300 font-medium">Snow Cleared</span>
              <span className="font-mono-num font-bold text-amber-400">
                {hud.clearedPercent}% / {hud.targetPercent}%
              </span>
            </div>
            <div className="relative h-2.5 w-full rounded-sm bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-transform duration-150 origin-left ${
                  quotaMet ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
                style={{ width: `${Math.min(100, hud.clearedPercent)}%` }}
              />
              {/* Target marker line */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
                style={{ left: `${hud.targetPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-2 text-xs text-slate-300 font-mono-num">
              <span className="inline-flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>{hud.totalCoins.toLocaleString()}</span>
              </span>
              <span className="text-amber-200/90">
                {hud.bonusCoinsCollected}/{hud.totalBonusCoins} tokens
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="pointer-events-auto inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#111c2d]/92 hover:bg-[#1a2b44] border border-white/12 text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-5 h-5 text-slate-400" /> : <Volume2 className="w-5 h-5 text-amber-400" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="pointer-events-auto inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#111c2d]/92 hover:bg-[#1a2b44] border border-white/12 text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Golden Drift popup */}
      {hud.lastCoinPopup && (
        <div className="flex justify-center">
          <div className="px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-display font-bold text-sm shadow-lg">
            {hud.lastCoinPopup.text}
          </div>
        </div>
      )}

      {/* Bottom Perimeter: Battery & Speed (Left) + Dynamic Growing Combo Multiplier (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Cryo-Battery Boost & Speedometer */}
        <div className="bg-[#111c2d]/92 border border-white/12 rounded-xl px-4 py-3 flex items-center gap-4 shadow-lg">
          <div className="min-w-[138px]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="inline-flex items-center gap-1 text-sky-300 font-medium">
                <Zap className="w-3.5 h-3.5" />
                <span>Boost Battery</span>
              </span>
              <span className="font-mono-num text-slate-200">
                {Math.round(hud.batteryRatio * 100)}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded-sm bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-colors ${
                  hud.isBoosting ? 'bg-amber-400' : 'bg-sky-400'
                }`}
                style={{ width: `${Math.round(hud.batteryRatio * 100)}%` }}
              />
            </div>
          </div>

          <div className="h-9 w-px bg-white/10" />

          <div>
            <div className="text-xs text-slate-400">Speed</div>
            <div className="font-mono-num text-lg font-bold text-white">
              {hud.speedKmh} <span className="text-xs font-normal text-slate-400">km/h</span>
            </div>
          </div>
        </div>

        {/* Bottom-Center mobile Finish Shift button when quota met */}
        {quotaMet && (
          <button
            type="button"
            onClick={onFinishEarly}
            className="pointer-events-auto md:hidden inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold text-xs shadow-lg cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Finish Shift</span>
          </button>
        )}

        {/* Bottom-Right: Dynamic Combo Chain Widget that grows as the combo chain lengthens */}
        <div
          className="origin-bottom-right transition-transform duration-150 ease-out"
          style={{ transform: `scale(${comboScale.toFixed(3)})` }}
        >
          <div
            className={`rounded-xl px-4 py-3 border shadow-lg min-w-[180px] transition-colors ${
              comboActive
                ? hud.comboMultiplier >= 5
                  ? 'bg-[#2b1d0e]/95 border-amber-400/60'
                  : 'bg-[#152438]/95 border-amber-400/35'
                : 'bg-[#111c2d]/85 border-white/10 opacity-75'
            }`}
          >
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <div className="text-xs text-slate-300">
                  {hud.isDrifting && comboActive ? 'Clean Drift Chain' : 'Plow Combo'}
                </div>
                <div className="font-mono-num text-xs text-slate-400 mt-0.5">
                  {comboActive ? `${hud.combo} tiles chained` : 'Keep plowing to chain'}
                </div>
              </div>
              <div
                className={`font-display font-extrabold text-3xl leading-none font-mono-num ${
                  hud.comboMultiplier >= 4
                    ? 'text-amber-300'
                    : comboActive
                      ? 'text-amber-400'
                      : 'text-slate-400'
                }`}
              >
                x{hud.comboMultiplier}
              </div>
            </div>

            {/* Combo Hold Timer Bar */}
            <div className="mt-2.5 h-2 w-full rounded-sm bg-slate-800 overflow-hidden">
              <div
                className={`h-full ${
                  hud.isDrifting ? 'bg-amber-300' : 'bg-amber-500'
                }`}
                style={{ width: `${Math.round(hud.comboTimerRatio * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
