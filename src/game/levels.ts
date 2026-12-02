export interface RoadRect {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

export interface ObstacleSpec {
  type: 'lamp' | 'car' | 'snowman' | 'tree' | 'bollard';
  x: number;
  z: number;
  rotation?: number;
  radius: number;
  color?: number;
}

export interface CottageSpec {
  x: number;
  z: number;
  rotation: number;
  width?: number;
  depth?: number;
  variant: number;
}

export interface SnowTileSpec {
  x: number;
  z: number;
  depth: number; // 1 = standard powder, 2 = deep snowdrift
  golden: boolean;
}

export interface BonusCoinSpec {
  x: number;
  z: number;
  value: number;
}

export interface TownBlockLevel {
  round: number;
  name: string;
  subtitle: string;
  timeLimit: number;
  targetPercent: number;
  worldHalfSize: number;
  spawn: { x: number; z: number; yaw: number };
  roads: RoadRect[];
  snowTiles: SnowTileSpec[];
  bonusCoins: BonusCoinSpec[];
  cottages: CottageSpec[];
  obstacles: ObstacleSpec[];
  outerTrees: Array<{ x: number; z: number; scale: number }>;
}

const CELL_STEP = 1.2;

function isInsideAnyRoad(x: number, z: number, roads: RoadRect[]): boolean {
  for (const r of roads) {
    if (x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2) {
      return true;
    }
  }
  return false;
}

function isNearObstacle(x: number, z: number, obstacles: ObstacleSpec[], pad = 0.75): boolean {
  for (const o of obstacles) {
    const dx = x - o.x;
    const dz = z - o.z;
    if (dx * dx + dz * dz < (o.radius + pad) * (o.radius + pad)) {
      return true;
    }
  }
  return false;
}

function generateSnowTiles(
  roads: RoadRect[],
  obstacles: ObstacleSpec[],
  round: number,
  worldHalfSize: number,
  deepCenters: Array<{ x: number; z: number; r: number }>,
): SnowTileSpec[] {
  const tiles: SnowTileSpec[] = [];
  const bound = worldHalfSize - 1.5;

  // Deterministic pseudo-random helper per round
  let seed = round * 9301 + 49297;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let x = -bound; x <= bound; x += CELL_STEP) {
    for (let z = -bound; z <= bound; z += CELL_STEP) {
      if (!isInsideAnyRoad(x, z, roads)) continue;
      if (isNearObstacle(x, z, obstacles, 0.35)) continue;

      let isDeep = false;
      for (const dc of deepCenters) {
        const dx = x - dc.x;
        const dz = z - dc.z;
        if (dx * dx + dz * dz <= dc.r * dc.r) {
          isDeep = true;
          break;
        }
      }

      const golden = rand() < 0.045;
      tiles.push({
        x: Math.round(x * 100) / 100,
        z: Math.round(z * 100) / 100,
        depth: isDeep ? 2 : 1,
        golden,
      });
    }
  }

  return tiles;
}

function generateBonusCoins(
  roads: RoadRect[],
  obstacles: ObstacleSpec[],
  spawn: { x: number; z: number },
  round: number,
  worldHalfSize: number,
): BonusCoinSpec[] {
  const coins: BonusCoinSpec[] = [];
  const targetCount = 14 + Math.min(6, round);
  let seed = round * 7919 + 31337;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let attempts = 0;
  while (coins.length < targetCount && attempts < 500) {
    attempts++;
    const x = (rand() * 2 - 1) * (worldHalfSize - 2.5);
    const z = (rand() * 2 - 1) * (worldHalfSize - 2.5);
    if (!isInsideAnyRoad(x, z, roads)) continue;
    if (isNearObstacle(x, z, obstacles, 1.3)) continue;
    const dxS = x - spawn.x;
    const dzS = z - spawn.z;
    if (dxS * dxS + dzS * dzS < 16) continue;

    let tooClose = false;
    for (const c of coins) {
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz < 16) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    coins.push({
      x: Math.round(x * 10) / 10,
      z: Math.round(z * 10) / 10,
      value: 15 + Math.min(15, (round - 1) * 3),
    });
  }
  return coins;
}

function generateOuterTrees(worldHalfSize: number, round: number): Array<{ x: number; z: number; scale: number }> {
  const trees: Array<{ x: number; z: number; scale: number }> = [];
  let seed = round * 4271 + 1337;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const ringInner = worldHalfSize + 4.5;
  const ringOuter = worldHalfSize + 24;
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2 + rand() * 0.14;
    const dist = ringInner + rand() * (ringOuter - ringInner);
    trees.push({
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      scale: 0.9 + rand() * 0.75,
    });
  }
  return trees;
}

export function buildTownBlockLevel(round: number): TownBlockLevel {
  const pattern = (round - 1) % 4;
  const tierScale = Math.floor((round - 1) / 4);

  if (pattern === 0) {
    // Block 1: Maple Lane — cozy crossroads with wide avenue & side loop
    const worldHalfSize = 22;
    const roads: RoadRect[] = [
      { x1: -18, z1: -3.2, x2: 18, z2: 3.2 },   // Main East-West Ave
      { x1: -3.2, z1: -18, x2: 3.2, z2: 18 },   // Main North-South St
      { x1: -16, z1: -15, x2: 16, z2: -10.5 }, // North Crescent
      { x1: -16, z1: 10.5, x2: 16, z2: 15 },   // South Crescent
      { x1: -16, z1: -15, x2: -11.5, z2: 15 }, // West Lane
      { x1: 11.5, z1: -15, x2: 16, z2: 15 },   // East Lane
    ];

    const cottages: CottageSpec[] = [
      { x: -7.4, z: -6.8, rotation: 0, variant: 0 },
      { x: 7.4, z: -6.8, rotation: 0, variant: 1 },
      { x: -7.4, z: 6.8, rotation: Math.PI, variant: 2 },
      { x: 7.4, z: 6.8, rotation: Math.PI, variant: 3 },
      { x: -19.5, z: -8, rotation: Math.PI / 2, variant: 4 },
      { x: -19.5, z: 8, rotation: Math.PI / 2, variant: 1 },
      { x: 19.5, z: -8, rotation: -Math.PI / 2, variant: 0 },
      { x: 19.5, z: 8, rotation: -Math.PI / 2, variant: 2 },
      { x: -8, z: -19.2, rotation: 0, variant: 3 },
      { x: 8, z: -19.2, rotation: 0, variant: 4 },
    ];

    const obstacles: ObstacleSpec[] = [
      { type: 'lamp', x: -4.2, z: -4.2, radius: 0.55 },
      { type: 'lamp', x: 4.2, z: 4.2, radius: 0.55 },
      { type: 'lamp', x: -10.5, z: -9.5, radius: 0.55 },
      { type: 'lamp', x: 10.5, z: 9.5, radius: 0.55 },
      { type: 'snowman', x: -6.8, z: 4.4, rotation: 0.4, radius: 0.65 },
      { type: 'snowman', x: 6.8, z: -4.4, rotation: -0.6, radius: 0.65 },
      { type: 'tree', x: -7.4, z: 0, radius: 0.9 },
      { type: 'tree', x: 7.4, z: 0, radius: 0.9 },
      { type: 'car', x: -14.8, z: -5.2, rotation: 0, radius: 1.35, color: 0x3b82f6 },
      { type: 'car', x: 14.8, z: 5.2, rotation: Math.PI, radius: 1.35, color: 0x10b981 },
    ];

    const deepCenters = [
      { x: 0, z: 0, r: 3.4 },
      { x: -13.5, z: -12.8, r: 2.8 },
      { x: 13.5, z: 12.8, r: 2.8 },
    ];

    const spawn = { x: -13.5, z: 0, yaw: -Math.PI / 2 };
    const snowTiles = generateSnowTiles(roads, obstacles, round, worldHalfSize, deepCenters);
    const bonusCoins = generateBonusCoins(roads, obstacles, spawn, round, worldHalfSize);
    return {
      round,
      name: round === 1 ? 'Maple Lane' : `Maple District ${round}`,
      subtitle: 'Quiet crossroads & snow-capped cottages',
      timeLimit: Math.max(58, 78 - tierScale * 6),
      targetPercent: Math.min(94, 82 + tierScale * 3),
      worldHalfSize,
      spawn,
      roads,
      snowTiles,
      bonusCoins,
      cottages,
      obstacles,
      outerTrees: generateOuterTrees(worldHalfSize, round),
    };
  }

  if (pattern === 1) {
    // Block 2: Pinecrest Loop — perimeter boulevard + central square
    const worldHalfSize = 24;
    const roads: RoadRect[] = [
      { x1: -19, z1: -19, x2: 19, z2: -13 },   // North Ave
      { x1: -19, z1: 13, x2: 19, z2: 19 },     // South Ave
      { x1: -19, z1: -19, x2: -13, z2: 19 },   // West Ave
      { x1: 13, z1: -19, x2: 19, z2: 19 },     // East Ave
      { x1: -7.5, z1: -7.5, x2: 7.5, z2: 7.5 },// Central Plaza
      { x1: -2.8, z1: -14, x2: 2.8, z2: 14 },  // North-South Connector
      { x1: -14, z1: -2.8, x2: 14, z2: 2.8 },  // East-West Connector
    ];

    const cottages: CottageSpec[] = [
      { x: -8.8, z: -9.2, rotation: 0, variant: 1 },
      { x: 8.8, z: -9.2, rotation: 0, variant: 3 },
      { x: -8.8, z: 9.2, rotation: Math.PI, variant: 0 },
      { x: 8.8, z: 9.2, rotation: Math.PI, variant: 4 },
      { x: -22.5, z: -10, rotation: Math.PI / 2, variant: 2 },
      { x: -22.5, z: 10, rotation: Math.PI / 2, variant: 0 },
      { x: 22.5, z: -10, rotation: -Math.PI / 2, variant: 4 },
      { x: 22.5, z: 10, rotation: -Math.PI / 2, variant: 1 },
      { x: -10, z: -22.5, rotation: 0, variant: 2 },
      { x: 10, z: -22.5, rotation: 0, variant: 0 },
    ];

    const obstacles: ObstacleSpec[] = [
      { type: 'snowman', x: 0, z: 0, rotation: 0, radius: 0.75 },
      { type: 'lamp', x: -4.2, z: -4.2, radius: 0.55 },
      { type: 'lamp', x: 4.2, z: -4.2, radius: 0.55 },
      { type: 'lamp', x: -4.2, z: 4.2, radius: 0.55 },
      { type: 'lamp', x: 4.2, z: 4.2, radius: 0.55 },
      { type: 'car', x: -16.8, z: 0, rotation: 0, radius: 1.35, color: 0xef4444 },
      { type: 'car', x: 16.8, z: 6, rotation: Math.PI, radius: 1.35, color: 0xeab308 },
      { type: 'tree', x: -8.8, z: 5.5, radius: 0.9 },
      { type: 'tree', x: 8.8, z: -5.5, radius: 0.9 },
    ];

    const deepCenters = [
      { x: 0, z: 4.5, r: 3.5 },
      { x: 0, z: -4.5, r: 3.5 },
      { x: -16, z: -16, r: 3.2 },
      { x: 16, z: 16, r: 3.2 },
    ];

    const spawn = { x: 0, z: 16, yaw: Math.PI / 2 };
    const snowTiles = generateSnowTiles(roads, obstacles, round, worldHalfSize, deepCenters);
    const bonusCoins = generateBonusCoins(roads, obstacles, spawn, round, worldHalfSize);
    return {
      round,
      name: round === 2 ? 'Pinecrest Loop' : `Pinecrest Loop ${round}`,
      subtitle: 'Wide drift boulevards & town plaza',
      timeLimit: Math.max(64, 86 - tierScale * 6),
      targetPercent: Math.min(95, 86 + tierScale * 3),
      worldHalfSize,
      spawn,
      roads,
      snowTiles,
      bonusCoins,
      cottages,
      obstacles,
      outerTrees: generateOuterTrees(worldHalfSize, round),
    };
  }

  if (pattern === 2) {
    // Block 3: Clocktower Square — figure-eight dual yards
    const worldHalfSize = 25;
    const roads: RoadRect[] = [
      { x1: -20, z1: -18, x2: 20, z2: -12 },
      { x1: -20, z1: -3.5, x2: 20, z2: 3.5 },
      { x1: -20, z1: 12, x2: 20, z2: 18 },
      { x1: -20, z1: -18, x2: -14, z2: 18 },
      { x1: -3.5, z1: -18, x2: 3.5, z2: 18 },
      { x1: 14, z1: -18, x2: 20, z2: 18 },
    ];

    const cottages: CottageSpec[] = [
      { x: -8.8, z: -7.8, rotation: 0, variant: 0 },
      { x: 8.8, z: -7.8, rotation: 0, variant: 2 },
      { x: -8.8, z: 7.8, rotation: Math.PI, variant: 3 },
      { x: 8.8, z: 7.8, rotation: Math.PI, variant: 1 },
      { x: -23.5, z: -8, rotation: Math.PI / 2, variant: 4 },
      { x: -23.5, z: 8, rotation: Math.PI / 2, variant: 1 },
      { x: 23.5, z: -8, rotation: -Math.PI / 2, variant: 3 },
      { x: 23.5, z: 8, rotation: -Math.PI / 2, variant: 0 },
    ];

    const obstacles: ObstacleSpec[] = [
      { type: 'lamp', x: -8.8, z: -4.2, radius: 0.55 },
      { type: 'lamp', x: 8.8, z: 4.2, radius: 0.55 },
      { type: 'car', x: -8.5, z: 15, rotation: Math.PI / 2, radius: 1.35, color: 0x06b6d4 },
      { type: 'car', x: 8.5, z: -15, rotation: -Math.PI / 2, radius: 1.35, color: 0xf43f5e },
      { type: 'snowman', x: -8.8, z: 11.2, radius: 0.68 },
      { type: 'snowman', x: 8.8, z: -11.2, radius: 0.68 },
      { type: 'tree', x: -11, z: -7.8, radius: 0.85 },
      { type: 'tree', x: 11, z: 7.8, radius: 0.85 },
    ];

    const deepCenters = [
      { x: 0, z: 0, r: 4.0 },
      { x: -17, z: 0, r: 3.2 },
      { x: 17, z: 0, r: 3.2 },
      { x: 0, z: -15, r: 3.0 },
      { x: 0, z: 15, r: 3.0 },
    ];

    const spawn = { x: -17, z: 15, yaw: 0 };
    const snowTiles = generateSnowTiles(roads, obstacles, round, worldHalfSize, deepCenters);
    const bonusCoins = generateBonusCoins(roads, obstacles, spawn, round, worldHalfSize);
    return {
      round,
      name: round === 3 ? 'Clocktower Grid' : `Clocktower Grid ${round}`,
      subtitle: 'Interlocking alleys & deep corner drifts',
      timeLimit: Math.max(68, 92 - tierScale * 6),
      targetPercent: Math.min(95, 88 + tierScale * 2),
      worldHalfSize,
      spawn,
      roads,
      snowTiles,
      bonusCoins,
      cottages,
      obstacles,
      outerTrees: generateOuterTrees(worldHalfSize, round),
    };
  }

  // Block 4: Frosthaven Crossing — grand diagonal-feel plaza + wide highways
  const worldHalfSize = 26;
  const roads: RoadRect[] = [
    { x1: -21, z1: -20, x2: 21, z2: -13 },
    { x1: -21, z1: 13, x2: 21, z2: 20 },
    { x1: -21, z1: -20, x2: -14, z2: 20 },
    { x1: 14, z1: -20, x2: 21, z2: 20 },
    { x1: -9.5, z1: -9.5, x2: 9.5, z2: 9.5 },
    { x1: -15, z1: -3.2, x2: 15, z2: 3.2 },
    { x1: -3.2, z1: -15, x2: 3.2, z2: 15 },
  ];

  const cottages: CottageSpec[] = [
    { x: -11.5, z: -11.2, rotation: 0, variant: 4 },
    { x: 11.5, z: -11.2, rotation: 0, variant: 1 },
    { x: -11.5, z: 11.2, rotation: Math.PI, variant: 2 },
    { x: 11.5, z: 11.2, rotation: Math.PI, variant: 0 },
    { x: -24.5, z: -11, rotation: Math.PI / 2, variant: 3 },
    { x: -24.5, z: 11, rotation: Math.PI / 2, variant: 0 },
    { x: 24.5, z: -11, rotation: -Math.PI / 2, variant: 2 },
    { x: 24.5, z: 11, rotation: -Math.PI / 2, variant: 4 },
    { x: 0, z: -24.5, rotation: 0, variant: 1 },
    { x: 0, z: 24.5, rotation: Math.PI, variant: 3 },
  ];

  const obstacles: ObstacleSpec[] = [
    { type: 'lamp', x: -5.5, z: -5.5, radius: 0.55 },
    { type: 'lamp', x: 5.5, z: -5.5, radius: 0.55 },
    { type: 'lamp', x: -5.5, z: 5.5, radius: 0.55 },
    { type: 'lamp', x: 5.5, z: 5.5, radius: 0.55 },
    { type: 'snowman', x: -17.5, z: -16.5, radius: 0.68 },
    { type: 'snowman', x: 17.5, z: 16.5, radius: 0.68 },
    { type: 'car', x: 0, z: -17.2, rotation: Math.PI / 2, radius: 1.35, color: 0x8b5cf6 },
    { type: 'car', x: -17.8, z: 0, rotation: 0, radius: 1.35, color: 0xec4899 },
    { type: 'car', x: 17.8, z: 0, rotation: Math.PI, radius: 1.35, color: 0x14b8a6 },
  ];

  const deepCenters = [
    { x: 0, z: 0, r: 5.0 },
    { x: -17.5, z: 16.5, r: 3.5 },
    { x: 17.5, z: -16.5, r: 3.5 },
  ];

  const spawn = { x: 0, z: 16.5, yaw: Math.PI / 2 };
  const snowTiles = generateSnowTiles(roads, obstacles, round, worldHalfSize, deepCenters);
  const bonusCoins = generateBonusCoins(roads, obstacles, spawn, round, worldHalfSize);
  return {
    round,
    name: round === 4 ? 'Frosthaven Crossing' : `Frosthaven Sector ${round}`,
    subtitle: 'Grand winter market plaza & outer ring',
    timeLimit: Math.max(70, 98 - tierScale * 5),
    targetPercent: Math.min(96, 90 + tierScale * 2),
    worldHalfSize,
    spawn,
    roads,
    snowTiles,
    bonusCoins,
    cottages,
    obstacles,
    outerTrees: generateOuterTrees(worldHalfSize, round),
  };
}
