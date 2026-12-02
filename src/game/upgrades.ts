import {
  ComputedPlowStats,
  PlayerProgress,
  ShopItemDefinition,
  ShopItemKey,
  TruckPaintDefinition,
  TruckPaintKey,
  UpgradeDefinition,
  UpgradeKey,
  UpgradeLevels,
} from './types';

const STORAGE_KEY = 'frostdrift_save_v1';

export const DEFAULT_UPGRADES: UpgradeLevels = {
  blade: 1,
  engine: 1,
  battery: 1,
  tires: 1,
  spreader: 1,
  magnet: 1,
  bumper: 1,
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  coins: 0,
  bestScore: 0,
  highestRound: 1,
  totalBlocksCleared: 0,
  upgrades: { ...DEFAULT_UPGRADES },
  ownedItems: [],
  ownedPaints: ['tangerine'],
  equippedPaint: 'tangerine',
};

export const UPGRADE_DEFINITIONS: UpgradeDefinition[] = [
  {
    key: 'blade',
    name: 'Wide-Sweep Plow Blade',
    subtitle: 'Wider steel moldboard and angled side wings clear wider road lanes in fewer passes.',
    maxLevel: 5,
    baseCost: 85,
    costMultiplier: 1.65,
    unit: 'width',
    formatStat: (lvl) => `${(2.1 + (lvl - 1) * 0.55).toFixed(1)}m`,
  },
  {
    key: 'engine',
    name: 'High-Torque Drive',
    subtitle: 'Stronger electric-hybrid drive powers smoothly through deep drifts without bogging down.',
    maxLevel: 5,
    baseCost: 75,
    costMultiplier: 1.6,
    unit: 'top speed',
    formatStat: (lvl) => `${Math.round((13.5 + (lvl - 1) * 1.6) * 3.4)} km/h`,
  },
  {
    key: 'battery',
    name: 'Cryo-Cell Battery Pack',
    subtitle: 'Expands boost battery capacity, slows drain, and recharges faster while drifting.',
    maxLevel: 5,
    baseCost: 70,
    costMultiplier: 1.58,
    unit: 'capacity',
    formatStat: (lvl) => `${100 + (lvl - 1) * 35}%`,
  },
  {
    key: 'tires',
    name: 'Studded Drift Tires',
    subtitle: 'Crisper cornering bite and longer clean-drift combo hold time between turns.',
    maxLevel: 5,
    baseCost: 65,
    costMultiplier: 1.55,
    unit: 'combo hold',
    formatStat: (lvl) => `${(2.3 + (lvl - 1) * 0.55).toFixed(1)}s`,
  },
  {
    key: 'spreader',
    name: 'Heated Brine Spreader',
    subtitle: 'Melts stray curb snow behind the truck and increases town tip payouts per cleared tile.',
    maxLevel: 5,
    baseCost: 90,
    costMultiplier: 1.7,
    unit: 'payout',
    formatStat: (lvl) => `${100 + (lvl - 1) * 20}%`,
  },
  {
    key: 'magnet',
    name: 'Coin Magnet Coil',
    subtitle: 'Pulls nearby spinning Bonus Coins toward your rig and boosts their coin payout.',
    maxLevel: 5,
    baseCost: 60,
    costMultiplier: 1.55,
    unit: 'pull',
    formatStat: (lvl) => `${(2.3 + (lvl - 1) * 1.15).toFixed(1)}m`,
  },
  {
    key: 'bumper',
    name: 'Reinforced Snow Bumper',
    subtitle: 'Absorbs obstacle bumps so light collisions do not break your active combo chain.',
    maxLevel: 5,
    baseCost: 70,
    costMultiplier: 1.6,
    unit: 'shield',
    formatStat: (lvl) => `${Math.round((6.5 + (lvl - 1) * 3.4) * 3.4)} km/h`,
  },
];

export const SHOP_ITEMS: ShopItemDefinition[] = [
  {
    key: 'lightbar',
    name: 'Alpine LED Lightbar',
    subtitle: 'Mounts a 4-pod roof lightbar on your cab and signals grateful townsfolk for bigger tips.',
    perkLabel: '+12% All Coin Earnings',
    cost: 120,
  },
  {
    key: 'twinStacks',
    name: 'Twin Chrome Stacks & Horn',
    subtitle: 'Adds dual chrome exhaust stacks and unlocks a joyful winter air-horn on the H key.',
    perkLabel: 'Press H for Air-Horn · +5% Speed',
    cost: 145,
  },
];

export const TRUCK_PAINTS: TruckPaintDefinition[] = [
  {
    key: 'tangerine',
    name: 'Alpine Tangerine',
    swatchHex: '#e85d2a',
    threeHex: 0xe85d2a,
    cost: 0,
  },
  {
    key: 'glacier',
    name: 'Glacier Cobalt',
    swatchHex: '#0284c7',
    threeHex: 0x0284c7,
    cost: 65,
  },
  {
    key: 'pine',
    name: 'Evergreen Pine',
    swatchHex: '#059669',
    threeHex: 0x059669,
    cost: 85,
  },
  {
    key: 'gold',
    name: 'Sunburst Brass',
    swatchHex: '#d97706',
    threeHex: 0xd97706,
    cost: 140,
  },
];

export function getUpgradeCost(def: UpgradeDefinition, currentLevel: number): number {
  if (currentLevel >= def.maxLevel) return 0;
  const raw = def.baseCost * Math.pow(def.costMultiplier, currentLevel - 1);
  return Math.round(raw / 5) * 5;
}

export function computePlowStats(
  upgrades: UpgradeLevels,
  ownedItems: ShopItemKey[] = [],
): ComputedPlowStats {
  const blade = clampLvl(upgrades.blade);
  const engine = clampLvl(upgrades.engine);
  const battery = clampLvl(upgrades.battery);
  const tires = clampLvl(upgrades.tires);
  const spreader = clampLvl(upgrades.spreader);
  const magnet = clampLvl(upgrades.magnet);
  const bumper = clampLvl(upgrades.bumper);

  const hasLightbar = ownedItems.includes('lightbar');
  const hasTwinStacks = ownedItems.includes('twinStacks');

  return {
    bladeWidth: 2.1 + (blade - 1) * 0.55,
    maxSpeed: (13.5 + (engine - 1) * 1.6) * (hasTwinStacks ? 1.05 : 1),
    acceleration: 25 + (engine - 1) * 3.8,
    turnRate: 2.85 + (tires - 1) * 0.22,
    driftGrip: 0.92 + (tires - 1) * 0.05,
    comboGraceTime: 2.3 + (tires - 1) * 0.55,
    batteryMax: 100 + (battery - 1) * 35,
    batteryDrainPerSec: Math.max(18, 34 - (battery - 1) * 3.5),
    batteryRegenPerSec: 12 + (battery - 1) * 3.8,
    boostSpeedMult: 1.38 + (engine - 1) * 0.03,
    spreaderRadius: spreader === 1 ? 0.55 : 0.75 + (spreader - 1) * 0.35,
    coinMultiplier: (1 + (spreader - 1) * 0.2) * (hasLightbar ? 1.12 : 1),
    magnetRadius: 2.3 + (magnet - 1) * 1.15,
    coinPickupMult: (1 + (magnet - 1) * 0.25) * (hasLightbar ? 1.12 : 1),
    comboShieldSpeed: 6.5 + (bumper - 1) * 3.4,
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefault();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const ownedItems = Array.isArray(parsed.ownedItems)
      ? parsed.ownedItems.filter((k): k is ShopItemKey => k === 'lightbar' || k === 'twinStacks')
      : [];
    const ownedPaints = Array.isArray(parsed.ownedPaints)
      ? parsed.ownedPaints.filter(
          (k): k is TruckPaintKey =>
            k === 'tangerine' || k === 'glacier' || k === 'pine' || k === 'gold',
        )
      : (['tangerine'] as TruckPaintKey[]);
    if (!ownedPaints.includes('tangerine')) ownedPaints.unshift('tangerine');

    const equippedPaint: TruckPaintKey =
      parsed.equippedPaint && ownedPaints.includes(parsed.equippedPaint)
        ? parsed.equippedPaint
        : 'tangerine';

    return {
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : 0,
      bestScore: typeof parsed.bestScore === 'number' ? Math.floor(parsed.bestScore) : 0,
      highestRound:
        typeof parsed.highestRound === 'number' ? Math.max(1, Math.floor(parsed.highestRound)) : 1,
      totalBlocksCleared:
        typeof parsed.totalBlocksCleared === 'number'
          ? Math.max(0, Math.floor(parsed.totalBlocksCleared))
          : 0,
      upgrades: {
        blade: clampLvl(parsed.upgrades?.blade),
        engine: clampLvl(parsed.upgrades?.engine),
        battery: clampLvl(parsed.upgrades?.battery),
        tires: clampLvl(parsed.upgrades?.tires),
        spreader: clampLvl(parsed.upgrades?.spreader),
        magnet: clampLvl(parsed.upgrades?.magnet),
        bumper: clampLvl(parsed.upgrades?.bumper),
      },
      ownedItems,
      ownedPaints,
      equippedPaint,
    };
  } catch {
    return cloneDefault();
  }
}

function cloneDefault(): PlayerProgress {
  return {
    ...DEFAULT_PROGRESS,
    upgrades: { ...DEFAULT_UPGRADES },
    ownedItems: [],
    ownedPaints: ['tangerine'],
    equippedPaint: 'tangerine',
  };
}

function clampLvl(val: unknown): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return 1;
  return Math.max(1, Math.min(5, Math.floor(val)));
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage failures
  }
}

export function resetProgress(): PlayerProgress {
  const fresh = cloneDefault();
  saveProgress(fresh);
  return fresh;
}

export function getUpgradeDefinition(key: UpgradeKey): UpgradeDefinition {
  return UPGRADE_DEFINITIONS.find((u) => u.key === key) ?? UPGRADE_DEFINITIONS[0];
}

export function getPaintDefinition(key: TruckPaintKey): TruckPaintDefinition {
  return TRUCK_PAINTS.find((p) => p.key === key) ?? TRUCK_PAINTS[0];
}
