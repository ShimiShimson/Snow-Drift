import React, { useEffect, useState } from 'react';
import { HelpCircle, Play, Volume2, VolumeX, Wrench, X } from 'lucide-react';
import { PlayerProgress } from '../game/types';

interface TitleScreenProps {
  progress: PlayerProgress;
  muted: boolean;
  onToggleMute: () => void;
  onStart: () => void;
  onOpenWorkshop: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  progress,
  muted,
  onToggleMute,
  onStart,
  onOpenWorkshop,
}) => {
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showGuide) {
        if (e.code === 'Escape') setShowGuide(false);
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart, showGuide]);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-10">
      {/* Top row: Title Lockup over calm upper-left negative space + Guide/Mute */}
      <div className="flex items-start justify-between gap-6">
        <div className="pointer-events-auto max-w-lg">
          <div className="bg-[#111c2d]/90 border border-white/12 rounded-2xl p-6 md:p-7 shadow-2xl">
            {/* Bespoke inline SVG Title Lockup */}
            <svg
              viewBox="0 0 380 86"
              className="w-72 md:w-84 h-auto mb-3"
              role="img"
              aria-label="FrostDrift"
            >
              <defs>
                <linearGradient id="bladeGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#ea580c" />
                </linearGradient>
                <linearGradient id="frostGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="100%" stopColor="#bae6fd" />
                </linearGradient>
              </defs>
              <path d="M10 56 L26 22 L44 22 L38 56 Z" fill="url(#bladeGrad)" />
              <path d="M42 22 L58 22 L52 56 L38 56 Z" fill="#f59e0b" opacity="0.85" />
              <path d="M4 58 Q26 48 56 58 L56 64 Q26 55 4 64 Z" fill="#e2e8f0" />
              <text
                x="72"
                y="54"
                fontFamily="Outfit, sans-serif"
                fontWeight="800"
                fontSize="46"
                letterSpacing="-1.2"
                fill="url(#frostGrad)"
              >
                Frost
              </text>
              <text
                x="184"
                y="54"
                fontFamily="Outfit, sans-serif"
                fontWeight="800"
                fontSize="46"
                letterSpacing="-1.2"
                fill="#fbbf24"
              >
                Drift
              </text>
              <line x1="74" y1="68" x2="296" y2="68" stroke="rgba(255,255,255,0.16)" strokeWidth="2" />
            </svg>

            <p className="text-slate-300 text-sm md:text-base leading-relaxed mb-5 max-w-md">
              Clear snow-packed town blocks against the clock, scoop spinning bonus coins, chain clean-drift combos, and upgrade your rig.
            </p>

            {/* Unboxed metadata line */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono-num mb-6">
              <span>{progress.coins} Coins</span>
              <span aria-hidden="true">·</span>
              <span>Best {progress.bestScore.toLocaleString()}</span>
              <span aria-hidden="true">·</span>
              <span>Block {progress.highestRound}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-bold text-base transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Shift</span>
              </button>

              <button
                type="button"
                onClick={onOpenWorkshop}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#1d2d44] hover:bg-[#263a57] border border-white/14 text-slate-100 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Wrench className="w-4 h-4 text-amber-400" />
                <span>Plow Workshop</span>
              </button>

              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 min-h-[44px] rounded-xl bg-[#152235] hover:bg-[#1e304a] border border-white/10 text-slate-300 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <HelpCircle className="w-4 h-4 text-sky-300" />
                <span>How to Play</span>
              </button>
            </div>
          </div>

          {showGuide && (
            <div className="mt-3 bg-[#111c2d]/95 border border-white/14 rounded-2xl p-5 shadow-2xl text-sm text-slate-300 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base text-white">How to Play</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close guide"
                  className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p>
                <strong className="text-white">1. Clear the Block:</strong> Drive with{' '}
                <span className="font-mono-num text-amber-300">WASD / Arrows</span> to plow road snow before the timer runs out. Reach the target % or clear 100% for a Spotless Bonus.
              </p>
              <p>
                <strong className="text-white">2. Chain Combos & Drift:</strong> Keep plowing continuously to grow your multiplier up to <span className="font-mono-num text-amber-300">x8</span>. Hold <span className="font-mono-num text-amber-300">Shift</span> while turning to Clean-Drift and charge combos twice as fast, and hold <span className="font-mono-num text-sky-300">Space</span> to boost!
              </p>
              <p>
                <strong className="text-white">3. Collect Coins & Upgrade:</strong> Scoop spinning gold Bonus Coins and golden snowdrifts, then visit the <strong className="text-amber-300">Plow Workshop</strong> to buy permanent blade, engine, magnet, bumper, gear, and paint upgrades.
              </p>
            </div>
          )}
        </div>

        {/* Mute Toggle */}
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#111c2d]/90 hover:bg-[#1a2b44] border border-white/14 text-slate-200 transition-colors cursor-pointer shrink-0"
        >
          {muted ? <VolumeX className="w-5 h-5 text-slate-400" /> : <Volume2 className="w-5 h-5 text-amber-400" />}
        </button>
      </div>

      {/* Bottom single flat control-hint line */}
      <div className="flex justify-center">
        <div className="pointer-events-auto px-5 py-2.5 rounded-xl bg-[#111c2d]/88 border border-white/10 text-xs md:text-sm text-slate-300 tracking-wide whitespace-nowrap">
          WASD / Arrows Drive · Shift Drift · Space Boost · Esc Pause
        </div>
      </div>
    </div>
  );
};
