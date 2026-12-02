export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'roundComplete'
  | 'gameOver'
  | 'workshop';

export type UpgradeKey =
  | 'blade'
  | 'engine'
  | 'battery'
  | 'tires'
  | 'spreader'
  | 'magnet'
  | 'bumper';

export type ShopItemKey = 'lightbar' | 'twinStacks';

export type TruckPaintKey = 'tangerine' | 'glacier' | 'pine' | 'gold';

export interface UpgradeLevels {
  blade: number;    // 1..5: Plow width & heavy wings
  engine: number;   // 1..5: Top speed & snow push torque
  battery: number;  // 1..5: Boost / Cryo-Battery capacity & recharge
  tires: number;    // 1..5: Drift control & combo grace timer
  spreader: number; // 1..5: Trailing melt strip & bonus coin yield
  magnet: number;   // 1..5: Bonus coin pull radius & coin value multiplier
  bumper: number;   // 1..5: Preserves combo streak through obstacle bumps
}

export interface UpgradeDefinition {
  key: UpgradeKey;
  name: string;
  subtitle: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  unit: string;
  formatStat: (level: number) => string;
}

export interface ShopItemDefinition {
  key: ShopItemKey;
  name: string;
  subtitle: string;
  perkLabel: string;
  cost: number;
}

export interface TruckPaintDefinition {
  key: TruckPaintKey;
  name: string;
  swatchHex: string;
  threeHex: number;
  cost: number;
}

export interface PlayerProgress {
  coins: number;
  bestScore: number;
  highestRound: number;
  totalBlocksCleared: number;
  upgrades: UpgradeLevels;
  ownedItems: ShopItemKey[];
  ownedPaints: TruckPaintKey[];
  equippedPaint: TruckPaintKey;
}

export interface ComputedPlowStats {
  bladeWidth: number;
  maxSpeed: number;
  acceleration: number;
  turnRate: number;
  driftGrip: number;
  comboGraceTime: number;
  batteryMax: number;
  batteryDrainPerSec: number;
  batteryRegenPerSec: number;
  boostSpeedMult: number;
  spreaderRadius: number;
  coinMultiplier: number;
  magnetRadius: number;
  coinPickupMult: number;
  comboShieldSpeed: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  round: number;
  blockName: string;
  blockSubtitle: string;
  timeRemaining: number;
  totalTime: number;
  clearedCount: number;
  totalSnowCount: number;
  targetPercent: number;
  clearedPercent: number;
  score: number;
  roundCoins: number;
  totalCoins: number;
  bonusCoinsCollected: number;
  totalBonusCoins: number;
  combo: number;
  comboMultiplier: number;
  comboTimerRatio: number; // 0..1
  isDrifting: boolean;
  isBoosting: boolean;
  batteryRatio: number; // 0..1
  speedKmh: number;
  maxComboReached: number;
  spotlessCleared: boolean;
  lastCoinPopup: { id: number; text: string } | null;
}

export interface RoundSummary {
  round: number;
  blockName: string;
  clearedPercent: number;
  targetPercent: number;
  timeBonusCoins: number;
  spotlessBonusCoins: number;
  snowCoinsEarned: number;
  totalCoinsEarned: number;
  bonusCoinsCollected: number;
  totalBonusCoins: number;
  score: number;
  maxCombo: number;
  spotless: boolean;
  timeLeft: number;
}
