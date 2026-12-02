import React, { useState } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  Check,
  Coins,
  Disc3,
  Flame,
  Gauge,
  Magnet,
  Palette,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { PlayerProgress, ShopItemKey, TruckPaintKey, UpgradeKey } from '../game/types';
import {
  getUpgradeCost,
  SHOP_ITEMS,
  TRUCK_PAINTS,
  UPGRADE_DEFINITIONS,
} from '../game/upgrades';

interface WorkshopModalProps {
  progress: PlayerProgress;
  nextRound: number | null;
  onPurchaseUpgrade: (key: UpgradeKey) => void;
  onPurchaseItem: (key: ShopItemKey) => void;
  onSelectOrBuyPaint: (key: TruckPaintKey) => void;
  onContinue: () => void;
  onResetUpgrades: () => void;
}

const UPGRADE_ICONS: Record<UpgradeKey, React.ReactNode> = {
  blade: <Shield className="w-5 h-5 text-amber-400" />,
  engine: <Gauge className="w-5 h-5 text-orange-400" />,
  battery: <BatteryCharging className="w-5 h-5 text-sky-400" />,
  tires: <Disc3 className="w-5 h-5 text-emerald-400" />,
  spreader: <Flame className="w-5 h-5 text-rose-400" />,
  magnet: <Magnet className="w-5 h-5 text-yellow-300" />,
  bumper: <Shield className="w-5 h-5 text-indigo-300" />,
};

const ITEM_ICONS: Record<ShopItemKey, React.ReactNode> = {
  lightbar: <Sun className="w-5 h-5 text-amber-300" />,
  twinStacks: <Volume2 className="w-5 h-5 text-sky-300" />,
};

export const WorkshopModal: React.FC<WorkshopModalProps> = ({
  progress,
  nextRound,
  onPurchaseUpgrade,
  onPurchaseItem,
  onSelectOrBuyPaint,
  onContinue,
  onResetUpgrades,
}) => {
  const [tab, setTab] = useState<'upgrades' | 'gear'>('upgrades');
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-end p-4 md:p-8">
      {/* Left side remains open so player sees their 3D plow truck live-updating on the turntable */}
      <div className="pointer-events-auto w-full max-w-[515px] max-h-[92vh] flex flex-col bg-[#111c2d]/95 border border-white/14 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="font-display font-bold text-xl text-white leading-tight">
                Plow Workshop
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Permanent rig upgrades, bolt-on gear & paint
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3.5 py-2 rounded-xl bg-[#18283e] border border-amber-400/25 flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-mono-num font-bold text-base text-amber-300">
                {progress.coins.toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              onClick={onContinue}
              aria-label="Close workshop"
              className="w-10 h-10 rounded-xl bg-[#1a2940] hover:bg-[#243856] border border-white/10 flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Segmented Shop Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0c1523] border border-white/8">
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'upgrades'
                  ? 'bg-[#1c2e48] text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Rig Upgrades (7)
            </button>
            <button
              type="button"
              onClick={() => setTab('gear')}
              className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'gear'
                  ? 'bg-[#1c2e48] text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Gear & Paint
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {tab === 'upgrades' ? (
            UPGRADE_DEFINITIONS.map((def) => {
              const level = progress.upgrades[def.key];
              const isMax = level >= def.maxLevel;
              const cost = getUpgradeCost(def, level);
              const canAfford = !isMax && progress.coins >= cost;
              const currentStat = def.formatStat(level);
              const nextStat = isMax ? 'Maxed' : def.formatStat(level + 1);

              return (
                <div
                  key={def.key}
                  className="p-4 rounded-xl bg-[#162438] border border-white/10 flex flex-col gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#0f1927] border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                      {UPGRADE_ICONS[def.key]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-semibold text-base text-white">
                          {def.name}
                        </h3>
                        <span className="text-xs font-mono-num text-slate-400">
                          Lv {level}/{def.maxLevel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                        {def.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        {Array.from({ length: def.maxLevel }).map((_, idx) => (
                          <div
                            key={idx}
                            className={`h-2 flex-1 rounded-sm ${
                              idx < level ? 'bg-amber-400' : 'bg-slate-700/80'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="text-xs font-mono-num text-slate-300">
                        <span>{currentStat}</span>
                        {!isMax && (
                          <>
                            <span className="text-slate-500 mx-1.5">→</span>
                            <span className="text-emerald-300 font-semibold">{nextStat}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onPurchaseUpgrade(def.key)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl font-semibold text-sm font-mono-num inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                        isMax
                          ? 'bg-slate-800 text-slate-500 border border-white/5 cursor-default'
                          : canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 cursor-pointer shadow-md'
                            : 'bg-[#1c2c44] text-slate-500 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? (
                        <span>Max Level</span>
                      ) : (
                        <>
                          <Coins className="w-3.5 h-3.5" />
                          <span>{cost}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="space-y-4">
              {/* Bolt-on Gear Items */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-400">Bolt-On Rig Gear</div>
                {SHOP_ITEMS.map((item) => {
                  const owned = progress.ownedItems.includes(item.key);
                  const canAfford = !owned && progress.coins >= item.cost;

                  return (
                    <div
                      key={item.key}
                      className="p-4 rounded-xl bg-[#162438] border border-white/10 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#0f1927] border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                          {ITEM_ICONS[item.key]}
                        </div>
                        <div>
                          <h3 className="font-display font-semibold text-base text-white">
                            {item.name}
                          </h3>
                          <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                            {item.subtitle}
                          </p>
                          <div className="inline-flex items-center gap-1 text-xs text-emerald-300 font-medium mt-1.5">
                            <Sparkles className="w-3 h-3" />
                            <span>{item.perkLabel}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={owned || !canAfford}
                        onClick={() => onPurchaseItem(item.key)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl font-semibold text-sm font-mono-num inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                          owned
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 cursor-default'
                            : canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer shadow-md'
                              : 'bg-[#1c2c44] text-slate-500 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        {owned ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Installed</span>
                          </>
                        ) : (
                          <>
                            <Coins className="w-3.5 h-3.5" />
                            <span>{item.cost}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Cab Paint Finishes */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                  <Palette className="w-3.5 h-3.5 text-amber-400" />
                  <span>Enamel Cab Finishes</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {TRUCK_PAINTS.map((paint) => {
                    const owned = progress.ownedPaints.includes(paint.key);
                    const equipped = progress.equippedPaint === paint.key;
                    const canAfford = owned || progress.coins >= paint.cost;

                    return (
                      <button
                        key={paint.key}
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onSelectOrBuyPaint(paint.key)}
                        className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 min-h-[56px] ${
                          equipped
                            ? 'bg-[#1c2e48] border-amber-400 text-white cursor-default'
                            : canAfford
                              ? 'bg-[#162438] hover:bg-[#1b2c44] border-white/10 text-slate-200 cursor-pointer'
                              : 'bg-[#131f30] border-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-5 h-5 rounded-md border border-white/25 shrink-0"
                            style={{ backgroundColor: paint.swatchHex }}
                          />
                          <span className="text-xs font-semibold truncate">{paint.name}</span>
                        </div>
                        <span className="text-xs font-mono-num shrink-0">
                          {equipped ? (
                            <span className="text-amber-300">Active</span>
                          ) : owned ? (
                            <span className="text-slate-400">Equip</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-400">
                              <Coins className="w-3 h-3" />
                              {paint.cost}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#0e1726] flex items-center justify-between gap-3">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Save</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetUpgrades();
                  setConfirmReset(false);
                }}
                className="px-3 py-2 min-h-[40px] rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-2 min-h-[40px] rounded-lg text-xs text-slate-300 hover:bg-white/5 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{nextRound !== null ? `Start Block ${nextRound}` : 'Done'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
