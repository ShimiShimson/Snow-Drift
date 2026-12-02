import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { ShopItemKey, TruckPaintKey, UpgradeLevels } from './types';
import { getPaintDefinition } from './upgrades';

export interface PlowTruckRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bladeGroup: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  bladeCore: THREE.Mesh;
  hazardStrip: THREE.Mesh;
  batteryPack: THREE.Group;
  spreaderSpinner: THREE.Mesh;
  beaconLight: THREE.Mesh;
  beaconPivot: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheelMeshes: THREE.Mesh[];
  exhaustTipWorld: THREE.Object3D;
  bladeTipWorld: THREE.Object3D;
  updateUpgrades: (
    upgrades: UpgradeLevels,
    ownedItems?: ShopItemKey[],
    paintKey?: TruckPaintKey,
  ) => void;
}

export function createPlowTruck(textures: ProceduralTextures): PlowTruckRig {
  const root = new THREE.Group();

  // Contact shadow grounding plane
  const shadowGeo = new THREE.PlaneGeometry(3.3, 4.8);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Materials with deliberate roughness/metalness contrast
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.55,
  });
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xe85d2a, // Cozy alpine rescue tangerine-red
    roughness: 0.28,
    metalness: 0.18,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16,
  });
  const creamTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.45,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e354d,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
  });
  const bladeSteelMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.35,
    metalness: 0.65,
  });
  const darkRubberMat = new THREE.MeshStandardMaterial({
    color: 0x171c24,
    roughness: 0.88,
    metalness: 0.05,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ee,
    roughness: 0.18,
    metalness: 0.92,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: textures.hazardStripeMap,
    roughness: 0.4,
    metalness: 0.2,
  });

  // 1. Primary chassis frame (forward is -Z)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.24, 3.1), chassisMat);
  frame.position.set(0, 0.44, 0.05);
  frame.castShadow = true;
  frame.receiveShadow = true;
  bodyGroup.add(frame);

  // 2. Front hood & grille
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 1.0), paintMat);
  hood.position.set(0, 0.8, -0.88);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyGroup.add(hood);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.08), chromeMat);
  grille.position.set(0, 0.76, -1.39);
  bodyGroup.add(grille);

  // Twin warm headlights
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffd27d,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  for (const sx of [-0.52, 0.52]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.08), headlightMat);
    hl.position.set(sx, 0.78, -1.39);
    bodyGroup.add(hl);
  }

  // 3. Cozy Cab & Roof
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.84, 1.15), paintMat);
  cab.position.set(0, 1.24, -0.05);
  cab.castShadow = true;
  cab.receiveShadow = true;
  bodyGroup.add(cab);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.12, 1.22), creamTrimMat);
  roofCap.position.set(0, 1.7, -0.05);
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  // Windshield + side windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.46, 0.08), glassMat);
  windshield.position.set(0, 1.32, -0.61);
  windshield.rotation.x = -0.12;
  bodyGroup.add(windshield);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.4, 0.76), glassMat);
  sideWin.position.set(0, 1.32, -0.04);
  bodyGroup.add(sideWin);

  // 4. Roof amber warning beacon
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.08, 12), chassisMat);
  beaconBase.position.set(0, 1.8, -0.02);
  bodyGroup.add(beaconBase);

  const beaconPivot = new THREE.Group();
  beaconPivot.position.set(0, 1.9, -0.02);
  bodyGroup.add(beaconPivot);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    emissive: 0xff9f1c,
    emissiveIntensity: 1.9,
    roughness: 0.15,
    metalness: 0.1,
  });
  const beaconLight = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 12), beaconMat);
  beaconPivot.add(beaconLight);

  // Exhaust stack behind cab (left + optional right chrome stack)
  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.92, 10), chromeMat);
  exhaustPipe.position.set(-0.66, 1.32, 0.56);
  exhaustPipe.castShadow = true;
  bodyGroup.add(exhaustPipe);

  const secondExhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.92, 10), chromeMat);
  secondExhaust.position.set(0.66, 1.32, 0.56);
  secondExhaust.castShadow = true;
  secondExhaust.visible = false;
  bodyGroup.add(secondExhaust);

  // Auxiliary LED Roof Lightbar (unlocked in Gear shop)
  const lightbarGroup = new THREE.Group();
  lightbarGroup.position.set(0, 1.79, -0.45);
  const barHousing = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.14), chassisMat);
  lightbarGroup.add(barHousing);
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff0b3,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  for (const lx of [-0.42, -0.14, 0.14, 0.42]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.16), ledMat);
    pod.position.set(lx, 0, -0.02);
    lightbarGroup.add(pod);
  }
  lightbarGroup.visible = false;
  bodyGroup.add(lightbarGroup);

  const exhaustTipWorld = new THREE.Object3D();
  exhaustTipWorld.position.set(-0.66, 1.82, 0.56);
  bodyGroup.add(exhaustTipWorld);

  // 5. Rear bed + Cryo-Battery Pack + Salt Hopper
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.42, 1.18), chassisMat);
  bed.position.set(0, 0.76, 1.08);
  bed.castShadow = true;
  bed.receiveShadow = true;
  bodyGroup.add(bed);

  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.36, 0.48, 6), creamTrimMat);
  hopper.position.set(0, 1.14, 1.12);
  hopper.rotation.y = Math.PI / 6;
  hopper.castShadow = true;
  bodyGroup.add(hopper);

  // Cryo-Cell Battery Pack mounted on sides of rear bed (grows visually with battery upgrade)
  const batteryPack = new THREE.Group();
  const cellMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.5,
  });
  for (const sx of [-0.66, 0.66]) {
    const cell = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.72), cellMat);
    cell.position.set(sx, 0.98, 0.95);
    cell.castShadow = true;
    batteryPack.add(cell);
  }
  bodyGroup.add(batteryPack);

  // Rear Heated Brine Spreader disc
  const spreaderSpinner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.24, 0.09, 10),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4, metalness: 0.6 }),
  );
  spreaderSpinner.position.set(0, 0.42, 1.72);
  bodyGroup.add(spreaderSpinner);

  // Taillights
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });
  for (const sx of [-0.55, 0.55]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.06), tailMat);
    tl.position.set(sx, 0.72, 1.68);
    bodyGroup.add(tl);
  }

  // 6. Four chunky snow-tread wheels (front two pivot for steering)
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.3, 12);
  hubGeo.rotateZ(Math.PI / 2);

  const frontWheelPivots: THREE.Group[] = [];
  const wheelMeshes: THREE.Mesh[] = [];

  const wheelPositions: Array<[number, number, number, boolean]> = [
    [-0.78, 0.38, -0.88, true],
    [0.78, 0.38, -0.88, true],
    [-0.78, 0.38, 1.02, false],
    [0.78, 0.38, 1.02, false],
  ];

  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(wheelGeo, darkRubberMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    tire.add(hub);
    pivot.add(tire);
    root.add(pivot);
    wheelMeshes.push(tire);
    if (isFront) frontWheelPivots.push(pivot);
  }

  // 7. Articulated Front Plow Blade Assembly
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0.42, -1.68);
  bodyGroup.add(bladeGroup);

  // Hydraulic push arms
  for (const sx of [-0.46, 0.46]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.56), chassisMat);
    arm.position.set(sx, 0.04, 0.24);
    arm.castShadow = true;
    bladeGroup.add(arm);
  }

  // Main curved/angled moldboard (ExtrudeGeometry with bevel)
  const bladeProfile = new THREE.Shape();
  bladeProfile.moveTo(0, -0.32);
  bladeProfile.quadraticCurveTo(-0.22, 0, -0.05, 0.36);
  bladeProfile.lineTo(0.14, 0.36);
  bladeProfile.quadraticCurveTo(-0.04, 0, 0.16, -0.32);
  bladeProfile.closePath();

  const coreGeo = new THREE.ExtrudeGeometry(bladeProfile, {
    depth: 2.0,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  coreGeo.center();
  coreGeo.rotateY(Math.PI / 2);

  const bladeCore = new THREE.Mesh(coreGeo, bladeSteelMat);
  bladeCore.castShadow = true;
  bladeCore.receiveShadow = true;
  bladeGroup.add(bladeCore);

  // Hazard stripe plate along top edge
  const hazardStrip = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.14, 0.08), hazardMat);
  hazardStrip.position.set(0, 0.34, -0.04);
  bladeGroup.add(hazardStrip);

  // Side plow wings (angled slightly forward for V-scoop look; scale with blade upgrade)
  const wingGeo = new THREE.BoxGeometry(0.55, 0.62, 0.1);
  const leftWing = new THREE.Mesh(wingGeo, bladeSteelMat);
  leftWing.position.set(-1.18, 0.02, -0.14);
  leftWing.rotation.y = 0.42;
  leftWing.castShadow = true;
  bladeGroup.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, bladeSteelMat);
  rightWing.position.set(1.18, 0.02, -0.14);
  rightWing.rotation.y = -0.42;
  rightWing.castShadow = true;
  bladeGroup.add(rightWing);

  // Reinforced Snow Bumper push-bar (visible when bumper upgrade >= 2)
  const heavyBumper = new THREE.Group();
  const barMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.78 });
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.12, 0.12), barMat);
  crossBar.position.set(0, 0.68, -1.48);
  heavyBumper.add(crossBar);
  for (const bx of [-0.62, 0.62]) {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.14), barMat);
    upright.position.set(bx, 0.62, -1.46);
    heavyBumper.add(upright);
  }
  heavyBumper.visible = false;
  bodyGroup.add(heavyBumper);

  const bladeTipWorld = new THREE.Object3D();
  bladeTipWorld.position.set(0, 0.05, -0.22);
  bladeGroup.add(bladeTipWorld);

  const updateUpgrades = (
    upgrades: UpgradeLevels,
    ownedItems: ShopItemKey[] = [],
    paintKey: TruckPaintKey = 'tangerine',
  ) => {
    const bladeScaleX = 1 + (upgrades.blade - 1) * 0.23;
    bladeCore.scale.set(bladeScaleX, 1, 1);
    hazardStrip.scale.set(bladeScaleX, 1, 1);

    const wingVisible = upgrades.blade >= 2;
    leftWing.visible = wingVisible;
    rightWing.visible = wingVisible;
    const wingReach = 1.02 * bladeScaleX + 0.18;
    const wingScale = 0.75 + (upgrades.blade - 2) * 0.18;
    leftWing.position.x = -wingReach;
    rightWing.position.x = wingReach;
    leftWing.scale.set(wingScale, 1, 1);
    rightWing.scale.set(wingScale, 1, 1);

    // Battery pack scales cleanly with Cryo-Battery upgrade
    const batScale = 0.72 + (upgrades.battery - 1) * 0.18;
    batteryPack.scale.set(1, batScale, 0.8 + (upgrades.battery - 1) * 0.1);

    // Spreader disc scales with spreader upgrade
    const spScale = 0.8 + (upgrades.spreader - 1) * 0.18;
    spreaderSpinner.scale.set(spScale, 1, spScale);

    // Reinforced bumper guard
    heavyBumper.visible = upgrades.bumper >= 2;
    heavyBumper.scale.set(1 + (upgrades.bumper - 2) * 0.05, 1, 1);

    // Bolt-on gear items & paint finish
    lightbarGroup.visible = ownedItems.includes('lightbar');
    secondExhaust.visible = ownedItems.includes('twinStacks');
    const paint = getPaintDefinition(paintKey);
    paintMat.color.setHex(paint.threeHex);
  };

  return {
    root,
    bodyGroup,
    bladeGroup,
    leftWing,
    rightWing,
    bladeCore,
    hazardStrip,
    batteryPack,
    spreaderSpinner,
    beaconLight,
    beaconPivot,
    frontWheelPivots,
    wheelMeshes,
    exhaustTipWorld,
    bladeTipWorld,
    updateUpgrades,
  };
}

const COTTAGE_WALL_COLORS = [0xf2e8d8, 0xd8e2dc, 0xe8c5b0, 0xcad6e3, 0xe9d8a6];
const COTTAGE_ROOF_COLORS = [0x475569, 0x7c3a2d, 0x36534b, 0x4b4453];

export function createCottage(
  textures: ProceduralTextures,
  variantIndex: number,
  width = 4.6,
  depth = 4.2,
  height = 2.7,
): { group: THREE.Group; windowMaterials: THREE.MeshStandardMaterial[]; chimneyTop: THREE.Vector3 } {
  const group = new THREE.Group();

  // Soft contact shadow
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 1.6, depth + 1.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  sh.position.y = 0.02;
  group.add(sh);

  // 1. Stone foundation plinth
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.05 });
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(width + 0.25, 0.45, depth + 0.25), stoneMat);
  foundation.position.y = 0.225;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  group.add(foundation);

  // 2. Main house walls
  const wallColor = COTTAGE_WALL_COLORS[variantIndex % COTTAGE_WALL_COLORS.length];
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.78, metalness: 0.02 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = 0.45 + height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Pitched roof with snow cap
  const roofColor = COTTAGE_ROOF_COLORS[variantIndex % COTTAGE_ROOF_COLORS.length];
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.62, metalness: 0.1 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fd, roughness: 0.85, metalness: 0.0 });

  const roofShape = new THREE.Shape();
  const rw = (width + 0.65) / 2;
  const rh = 1.65;
  roofShape.moveTo(-rw, 0);
  roofShape.lineTo(rw, 0);
  roofShape.lineTo(0, rh);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: depth + 0.6,
    bevelEnabled: false,
  });
  roofGeo.translate(0, 0, -(depth + 0.6) / 2);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.y = 0.45 + height - 0.05;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Snow blanket cap sitting slightly proud on top of roof
  const snowShape = new THREE.Shape();
  snowShape.moveTo(-rw - 0.1, 0.05);
  snowShape.lineTo(0, rh + 0.22);
  snowShape.lineTo(rw + 0.1, 0.05);
  snowShape.lineTo(rw - 0.05, -0.02);
  snowShape.lineTo(0, rh + 0.02);
  snowShape.lineTo(-rw + 0.05, -0.02);
  snowShape.closePath();
  const snowRoofGeo = new THREE.ExtrudeGeometry(snowShape, {
    depth: depth + 0.72,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  snowRoofGeo.translate(0, 0, -(depth + 0.72) / 2);
  const snowRoof = new THREE.Mesh(snowRoofGeo, snowMat);
  snowRoof.position.y = 0.45 + height;
  snowRoof.castShadow = true;
  snowRoof.receiveShadow = true;
  group.add(snowRoof);

  // 4. Brick chimney
  const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x8c4438, roughness: 0.85 });
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.5, 0.62), chimneyMat);
  chimney.position.set(width * 0.24, 0.45 + height + 0.9, -depth * 0.15);
  chimney.castShadow = true;
  group.add(chimney);

  const chimneySnow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.72), snowMat);
  chimneySnow.position.set(width * 0.24, 0.45 + height + 1.68, -depth * 0.15);
  group.add(chimneySnow);

  // 5. Front porch & door
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.75 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.45, 0.12), timberMat);
  door.position.set(0, 0.45 + 0.725, depth / 2 + 0.04);
  group.add(door);

  // 6. Warm glowing cottage windows
  const winMat = new THREE.MeshStandardMaterial({
    map: textures.windowGlowMap,
    emissive: new THREE.Color(0xffb347),
    emissiveMap: textures.windowGlowMap,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const windowMaterials = [winMat];

  const winGeo = new THREE.BoxGeometry(0.85, 0.85, 0.08);
  const winPositions: Array<[number, number, number, number]> = [
    [-width * 0.28, 1.55, depth / 2 + 0.03, 0],
    [width * 0.28, 1.55, depth / 2 + 0.03, 0],
    [-width * 0.28, 1.55, -depth / 2 - 0.03, 0],
    [width * 0.28, 1.55, -depth / 2 - 0.03, 0],
    [-width / 2 - 0.03, 1.55, 0, Math.PI / 2],
    [width / 2 + 0.03, 1.55, 0, Math.PI / 2],
  ];
  for (const [wx, wy, wz, ry] of winPositions) {
    const w = new THREE.Mesh(winGeo, winMat);
    w.position.set(wx, wy, wz);
    w.rotation.y = ry;
    group.add(w);
  }

  return {
    group,
    windowMaterials,
    chimneyTop: new THREE.Vector3(width * 0.24, 0.45 + height + 1.85, -depth * 0.15),
  };
}

export function createStreetLamp(): THREE.Group {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.75 });
  const globeMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cc,
    emissive: 0xffb703,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fd, roughness: 0.85 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.35, 8), ironMat);
  base.position.y = 0.175;
  base.castShadow = true;
  group.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.7, 8), ironMat);
  post.position.y = 1.65;
  post.castShadow = true;
  group.add(post);

  const globe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.38, 8), globeMat);
  globe.position.y = 3.12;
  group.add(globe);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 8), ironMat);
  cap.position.y = 3.4;
  group.add(cap);

  const capSnow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.12, 8), snowMat);
  capSnow.position.y = 3.48;
  group.add(capSnow);

  return group;
}

export function createPineTree(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2a5244, roughness: 0.78 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f6fc, roughness: 0.88 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.8, 7), trunkMat);
  trunk.position.y = 0.4;
  trunk.castShadow = true;
  group.add(trunk);

  const tiers = [
    { y: 1.25, r: 1.15, h: 1.35 },
    { y: 2.15, r: 0.88, h: 1.15 },
    { y: 2.95, r: 0.58, h: 0.95 },
  ];
  for (const t of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), foliageMat);
    cone.position.y = t.y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);

    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.82, t.h * 0.45, 8), snowMat);
    snowCap.position.y = t.y + t.h * 0.3;
    snowCap.receiveShadow = true;
    group.add(snowCap);
  }

  group.scale.setScalar(scale);
  return group;
}

export function createSnowman(): THREE.Group {
  const group = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.82 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.7 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });

  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), snowMat);
  b1.position.y = 0.4;
  b1.castShadow = true;
  group.add(b1);

  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), snowMat);
  b2.position.y = 0.98;
  b2.castShadow = true;
  group.add(b2);

  const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), snowMat);
  b3.position.y = 1.42;
  b3.castShadow = true;
  group.add(b3);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.06, 6, 14), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.24;
  group.add(scarf);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 6), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.43, 0.26);
  group.add(nose);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 10), hatMat);
  brim.position.y = 1.62;
  group.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 10), hatMat);
  crown.position.y = 1.74;
  group.add(crown);

  return group;
}

export function createParkedCar(colorHex: number): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.35 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f6fd, roughness: 0.85 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.9 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.8), bodyMat);
  base.position.y = 0.45;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.48, 1.45), bodyMat);
  cabin.position.set(0, 0.92, 0.1);
  cabin.castShadow = true;
  group.add(cabin);

  // Cozy snow blanket piled on top of parked car
  const snowRoof = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.16, 1.42), snowMat);
  snowRoof.position.set(0, 1.21, 0.1);
  group.add(snowRoof);

  const snowHood = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.72), snowMat);
  snowHood.position.set(0, 0.76, -0.96);
  group.add(snowHood);

  const wGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12).rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.75, -0.82],
    [0.75, -0.82],
    [-0.75, 0.82],
    [0.75, 0.82],
  ]) {
    const w = new THREE.Mesh(wGeo, wheelMat);
    w.position.set(wx, 0.28, wz);
    group.add(w);
  }

  return group;
}

export function createBonusCoinMesh(): THREE.Group {
  const group = new THREE.Group();

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.85,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.7,
    roughness: 0.18,
    metalness: 0.75,
  });

  // 1. Coin disc (stands upright so it spins clearly in isometric view)
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.12, 16).rotateX(Math.PI / 2),
    rimMat,
  );
  disc.castShadow = true;
  group.add(disc);

  // 2. Inner raised emblem core
  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.16, 6).rotateX(Math.PI / 2),
    coreMat,
  );
  group.add(inner);

  // 3. Soft glowing ring around ground shadow
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.52, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.position.y = -0.82;
  group.add(ring);

  return group;
}

