import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { buildTownBlockLevel, TownBlockLevel } from './levels';
import {
  createBonusCoinMesh,
  createCottage,
  createParkedCar,
  createPineTree,
  createPlowTruck,
  createSnowman,
  createStreetLamp,
  PlowTruckRig,
} from './models';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  GamePhase,
  HudSnapshot,
  RoundSummary,
  ShopItemKey,
  TruckPaintKey,
  UpgradeLevels,
} from './types';
import { computePlowStats } from './upgrades';

interface BonusCoinEntity {
  x: number;
  z: number;
  baseX: number;
  baseZ: number;
  value: number;
  collected: boolean;
  phase: number;
  mesh: THREE.Group;
}

interface SnowCellState {
  x: number;
  z: number;
  depth: number;
  golden: boolean;
  cleared: boolean;
  animScale: number; // 1 -> 0 squash animation
  baseHeight: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  colorHex: number;
}

interface AmbientFlake {
  x: number;
  y: number;
  z: number;
  speedY: number;
  phase: number;
  scale: number;
}

interface ColliderCircle {
  x: number;
  z: number;
  radius: number;
  kind: 'obstacle' | 'cottage';
}

interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRoundComplete: (summary: RoundSummary) => void;
  onGameOver: (summary: {
    round: number;
    blockName: string;
    clearedPercent: number;
    targetPercent: number;
    score: number;
    coinsEarned: number;
  }) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

// Reusable pre-allocated math helpers (zero GC in animation loop)
const _mat4 = new THREE.Matrix4();
const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class SnowPlowEngine {
  private mountEl: HTMLElement;
  private callbacks: EngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private textures: ProceduralTextures;
  private envTexture: THREE.Texture;

  private worldGroup = new THREE.Group();
  private levelGroup = new THREE.Group();
  private truck: PlowTruckRig;

  // Snow InstancedMesh
  private snowInstanced: THREE.InstancedMesh | null = null;
  private snowCells: SnowCellState[] = [];
  private snowCellGeo: THREE.BufferGeometry;
  private snowCellMat: THREE.MeshStandardMaterial;

  // Pooled particles InstancedMesh
  private particleCount = 240;
  private particles: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;

  // Ambient snowflakes
  private flakeCount = 160;
  private flakes: AmbientFlake[] = [];
  private flakeMesh: THREE.InstancedMesh;

  // Cottage window glow references
  private cottageLinks: Array<{
    x: number;
    z: number;
    mats: THREE.MeshStandardMaterial[];
    chimneyWorld: THREE.Vector3;
  }> = [];

  // Physics & Game State
  private phase: GamePhase = 'title';
  private upgrades: UpgradeLevels;
  private ownedItems: ShopItemKey[] = [];
  private equippedPaint: TruckPaintKey = 'tangerine';
  private totalBankCoins = 0;
  private currentRound = 1;
  private level!: TownBlockLevel;

  private collidersCircle: ColliderCircle[] = [];
  private collidersBox: ColliderBox[] = [];
  private bonusCoins: BonusCoinEntity[] = [];
  private bonusCoinsCollected = 0;
  private animTime = 0;

  // Vehicle kinematics
  private posX = 0;
  private posZ = 0;
  private yaw = 0;
  private velX = 0;
  private velZ = 0;
  private steerAngle = 0;
  private wheelSpin = 0;
  private isDrifting = false;
  private isBoosting = false;
  private battery = 100;

  // Scoring & Combo
  private timeRemaining = 75;
  private score = 0;
  private roundCoins = 0;
  private clearedCount = 0;
  private combo = 0;
  private comboChainPoints = 0;
  private comboMultiplier = 1;
  private comboTimer = 0;
  private maxComboReached = 1;
  private lastCoinPopupId = 0;
  private lastCoinPopup: { id: number; text: string } | null = null;
  private coinPopupTimer = 0;

  // Juice: hitstop, camera shake, camera damping
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private camTargetX = 0;
  private camTargetZ = 0;
  private camFrustumSize = 23;
  private workshopOrbitAngle = Math.PI * 0.25;
  private titleOrbitAngle = Math.PI * 0.25;
  private smokeTimer = 0;
  private hudEmitTimer = 0;

  // Input state
  private heldKeys = new Set<string>();
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onResizeBound: () => void;
  private onContextLostBound: (e: Event) => void;

  constructor(
    mountEl: HTMLElement,
    initialUpgrades: UpgradeLevels,
    initialOwnedItems: ShopItemKey[],
    initialPaint: TruckPaintKey,
    initialCoins: number,
    callbacks: EngineCallbacks,
  ) {
    this.mountEl = mountEl;
    this.upgrades = { ...initialUpgrades };
    this.ownedItems = [...initialOwnedItems];
    this.equippedPaint = initialPaint;
    this.totalBankCoins = initialCoins;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = mountEl.clientWidth || window.innerWidth;
    const height = mountEl.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    mountEl.appendChild(this.renderer.domElement);

    // Scene & cozy dusk-winter atmosphere
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x1f2e43);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.Fog(0x1f2e43, 48, 108);

    // Mandatory studio environment map via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // Isometric OrthographicCamera
    const aspect = width / Math.max(1, height);
    this.camera = new THREE.OrthographicCamera(
      (-this.camFrustumSize * aspect) / 2,
      (this.camFrustumSize * aspect) / 2,
      this.camFrustumSize / 2,
      -this.camFrustumSize / 2,
      0.5,
      180,
    );

    // 3-point warm/cool outdoor winter twilight lighting
    const hemi = new THREE.HemisphereLight(0x9bc4f2, 0x3b4e68, 0.98);
    hemi.position.set(0, 40, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe1b0, 1.95);
    sun.position.set(28, 38, 22);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 110;
    const d = 32;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x6fa8dc, 0.55);
    rim.position.set(-24, 18, -26);
    this.scene.add(rim);

    // Procedural textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Endless snowy terrain base (no floating box void!)
    const terrainGeo = new THREE.PlaneGeometry(240, 240, 24, 24);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const dist = Math.hypot(x, z);
      if (dist > 34) {
        const wave = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 1.4 + (dist - 34) * 0.06;
        posAttr.setY(i, Math.max(0, wave));
      }
    }
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xe6eff8,
      map: this.textures.snowMap,
      roughness: 0.9,
      metalness: 0.0,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.worldGroup.add(terrain);

    this.worldGroup.add(this.levelGroup);
    this.scene.add(this.worldGroup);

    // Build hero snow-plow truck
    this.truck = createPlowTruck(this.textures);
    this.truck.updateUpgrades(this.upgrades, this.ownedItems, this.equippedPaint);
    this.scene.add(this.truck.root);

    // Snow cell shared geometry & material
    this.snowCellGeo = new THREE.BoxGeometry(1.14, 1.0, 1.14);
    this.snowCellMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.02,
    });

    // Pooled particle InstancedMesh
    const pGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      metalness: 0.05,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCount);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < this.particleCount; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        colorHex: 0xffffff,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    // Ambient falling snow InstancedMesh
    const fGeo = new THREE.OctahedronGeometry(0.09, 0);
    const fMat = new THREE.MeshBasicMaterial({ color: 0xeef6ff, transparent: true, opacity: 0.82 });
    this.flakeMesh = new THREE.InstancedMesh(fGeo, fMat, this.flakeCount);
    this.flakeMesh.frustumCulled = false;
    this.scene.add(this.flakeMesh);
    for (let i = 0; i < this.flakeCount; i++) {
      this.flakes.push({
        x: (Math.random() - 0.5) * 62,
        y: Math.random() * 22,
        z: (Math.random() - 0.5) * 62,
        speedY: 1.8 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        scale: 0.65 + Math.random() * 0.75,
      });
    }

    // Load Block 1 for the Title diorama
    this.loadLevel(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Input & Window listeners
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = () => {
      this.heldKeys.clear();
    };
    this.onResizeBound = this.handleResize.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);

    this.emitHud();
    this.scheduleNextTick();
  }

  public setCustomization(
    upgrades: UpgradeLevels,
    ownedItems: ShopItemKey[],
    paintKey: TruckPaintKey,
    bankCoins: number,
  ): void {
    this.upgrades = { ...upgrades };
    this.ownedItems = [...ownedItems];
    this.equippedPaint = paintKey;
    this.totalBankCoins = bankCoins;
    this.truck.updateUpgrades(this.upgrades, this.ownedItems, this.equippedPaint);
    const stats = computePlowStats(this.upgrades, this.ownedItems);
    this.battery = Math.min(this.battery, stats.batteryMax);
    if (this.phase === 'workshop') {
      this.battery = stats.batteryMax;
    }
    this.emitHud();
  }

  public setBankCoins(coins: number): void {
    this.totalBankCoins = coins;
    this.emitHud();
  }

  public startNewGame(): void {
    soundEngine.unlock();
    this.currentRound = 1;
    this.score = 0;
    this.loadLevel(1);
    this.setPhase('playing');
  }

  public startRound(roundNumber: number): void {
    soundEngine.unlock();
    this.currentRound = roundNumber;
    this.loadLevel(roundNumber);
    this.setPhase('playing');
  }

  public setPhase(nextPhase: GamePhase): void {
    this.phase = nextPhase;
    if (nextPhase !== 'playing') {
      this.heldKeys.clear();
      soundEngine.updateContinuous(false, 0, false, false, 0);
    }
    this.callbacks.onPhaseChange(nextPhase);
    this.emitHud();
  }

  public finishShiftEarly(): void {
    if (this.phase !== 'playing') return;
    const pct = this.getClearedPercent();
    if (pct >= this.level.targetPercent) {
      this.completeCurrentRound();
    }
  }

  private loadLevel(roundNumber: number): void {
    // Clear previous level objects cleanly
    while (this.levelGroup.children.length > 0) {
      const child = this.levelGroup.children[0];
      this.levelGroup.remove(child);
    }
    if (this.snowInstanced) {
      this.levelGroup.remove(this.snowInstanced);
      this.snowInstanced = null;
    }

    this.level = buildTownBlockLevel(roundNumber);
    this.collidersCircle = [];
    this.collidersBox = [];
    this.cottageLinks = [];

    // 1. Roadbed slabs (offset +0.03 above terrain to prevent Z-fighting)
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      roughness: 0.62,
      metalness: 0.12,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.8,
      metalness: 0.05,
    });

    for (const r of this.level.roads) {
      const rw = r.x2 - r.x1;
      const rd = r.z2 - r.z1;
      const cx = (r.x1 + r.x2) / 2;
      const cz = (r.z1 + r.z2) / 2;

      const curb = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.55, 0.04, rd + 0.55), curbMat);
      curb.position.set(cx, 0.015, cz);
      curb.receiveShadow = true;
      this.levelGroup.add(curb);

      const road = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.04, rd), roadMat);
      road.position.set(cx, 0.032, cz);
      road.receiveShadow = true;
      this.levelGroup.add(road);
    }

    // 2. Cozy Cottages + window links
    for (const c of this.level.cottages) {
      const w = c.width ?? 4.6;
      const d = c.depth ?? 4.2;
      const { group, windowMaterials, chimneyTop } = createCottage(this.textures, c.variant, w, d);
      group.position.set(c.x, 0, c.z);
      group.rotation.y = c.rotation;
      this.levelGroup.add(group);

      const rotCos = Math.abs(Math.cos(c.rotation));
      const halfX = (rotCos > 0.5 ? w : d) * 0.54;
      const halfZ = (rotCos > 0.5 ? d : w) * 0.54;
      this.collidersBox.push({
        minX: c.x - halfX,
        maxX: c.x + halfX,
        minZ: c.z - halfZ,
        maxZ: c.z + halfZ,
      });

      const chimneyWorld = chimneyTop.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), c.rotation);
      chimneyWorld.x += c.x;
      chimneyWorld.z += c.z;
      this.cottageLinks.push({ x: c.x, z: c.z, mats: windowMaterials, chimneyWorld });
    }

    // 3. Street props & obstacles
    for (const o of this.level.obstacles) {
      let mesh: THREE.Group;
      if (o.type === 'lamp') {
        mesh = createStreetLamp();
      } else if (o.type === 'car') {
        mesh = createParkedCar(o.color ?? 0x3b82f6);
      } else if (o.type === 'snowman') {
        mesh = createSnowman();
      } else {
        mesh = createPineTree(0.92);
      }
      mesh.position.set(o.x, 0, o.z);
      if (o.rotation) mesh.rotation.y = o.rotation;
      this.levelGroup.add(mesh);

      this.collidersCircle.push({
        x: o.x,
        z: o.z,
        radius: o.radius,
        kind: 'obstacle',
      });
    }

    // 4. Outer winter pine forest perimeter
    for (const t of this.level.outerTrees) {
      const pine = createPineTree(t.scale);
      pine.position.set(t.x, 0, t.z);
      this.levelGroup.add(pine);
    }

    // 5. Snow Tiles InstancedMesh
    this.snowCells = this.level.snowTiles.map((s) => ({
      x: s.x,
      z: s.z,
      depth: s.depth,
      golden: s.golden,
      cleared: false,
      animScale: 1,
      baseHeight: s.depth === 2 ? 0.56 : 0.34,
    }));

    const count = this.snowCells.length;
    this.snowInstanced = new THREE.InstancedMesh(this.snowCellGeo, this.snowCellMat, count);
    this.snowInstanced.frustumCulled = false;
    this.snowInstanced.castShadow = !this.isSoftwareGl;
    this.snowInstanced.receiveShadow = true;

    for (let i = 0; i < count; i++) {
      const cell = this.snowCells[i];
      this.updateSnowInstanceMatrix(i, cell);
      if (cell.golden) {
        _color.setHex(0xfcd34d);
      } else if (cell.depth === 2) {
        _color.setHex(0xd4e5f7);
      } else {
        const tint = 0.96 + ((i * 17) % 5) * 0.01;
        _color.setRGB(tint * 0.94, tint * 0.97, tint);
      }
      this.snowInstanced.setColorAt(i, _color);
    }
    this.snowInstanced.instanceMatrix.needsUpdate = true;
    if (this.snowInstanced.instanceColor) this.snowInstanced.instanceColor.needsUpdate = true;
    this.levelGroup.add(this.snowInstanced);

    // 5b. Collectible 3D Bonus Coins
    this.bonusCoins = [];
    this.bonusCoinsCollected = 0;
    for (let i = 0; i < this.level.bonusCoins.length; i++) {
      const spec = this.level.bonusCoins[i];
      const coinMesh = createBonusCoinMesh();
      coinMesh.position.set(spec.x, 0.9, spec.z);
      this.levelGroup.add(coinMesh);
      this.bonusCoins.push({
        x: spec.x,
        z: spec.z,
        baseX: spec.x,
        baseZ: spec.z,
        value: spec.value,
        collected: false,
        phase: i * 0.7,
        mesh: coinMesh,
      });
    }

    // 6. Reset vehicle & mission counters
    const stats = computePlowStats(this.upgrades, this.ownedItems);
    this.posX = this.level.spawn.x;
    this.posZ = this.level.spawn.z;
    this.yaw = this.level.spawn.yaw;
    this.velX = 0;
    this.velZ = 0;
    this.steerAngle = 0;
    this.isDrifting = false;
    this.isBoosting = false;
    this.battery = stats.batteryMax;

    this.timeRemaining = this.level.timeLimit;
    this.clearedCount = 0;
    this.roundCoins = 0;
    this.combo = 0;
    this.comboChainPoints = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.maxComboReached = 1;
    this.lastCoinPopup = null;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;

    this.camTargetX = this.posX;
    this.camTargetZ = this.posZ;
    this.syncTruckTransform(0);
    this.updateCamera(1);
  }

  private updateSnowInstanceMatrix(index: number, cell: SnowCellState): void {
    if (!this.snowInstanced) return;
    if (cell.animScale <= 0.005) {
      _mat4.makeScale(0, 0, 0);
      this.snowInstanced.setMatrixAt(index, _mat4);
      return;
    }
    const h = cell.baseHeight * cell.animScale;
    const w = 0.94 * (0.4 + 0.6 * cell.animScale);
    _vec3.set(cell.x, 0.05 + h * 0.5, cell.z);
    _euler.set(0, ((index * 37) % 7) * 0.03, 0);
    _quat.setFromEuler(_euler);
    _scale.set(w, h, w);
    _mat4.compose(_vec3, _quat, _scale);
    this.snowInstanced.setMatrixAt(index, _mat4);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    soundEngine.unlock();

    if (e.code === 'Escape') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
        return;
      }
      if (this.phase === 'paused') {
        this.setPhase('playing');
        return;
      }
    }

    if (e.code === 'KeyE' && this.phase === 'playing') {
      this.finishShiftEarly();
      return;
    }

    if (e.code === 'KeyH' && this.phase === 'playing' && !e.repeat) {
      if (this.ownedItems.includes('twinStacks')) {
        soundEngine.playHorn();
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.12);
      }
      return;
    }

    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) &&
      this.phase === 'playing'
    ) {
      e.preventDefault();
    }

    this.heldKeys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.mountEl.clientWidth || window.innerWidth;
    const height = this.mountEl.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.updateCameraProjection(width, height);
  }

  private updateCameraProjection(width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    this.camera.left = (-this.camFrustumSize * aspect) / 2;
    this.camera.right = (this.camFrustumSize * aspect) / 2;
    this.camera.top = this.camFrustumSize / 2;
    this.camera.bottom = -this.camFrustumSize / 2;
    this.camera.updateProjectionMatrix();
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  private stepSimulation(dt: number): void {
    this.animTime += dt;
    // Roof beacon spin & ambient snow always animate smoothly
    this.truck.beaconPivot.rotation.y += dt * 7.5;
    this.updateAmbientSnow(dt);
    this.updateParticles(dt);
    this.updateSnowSquashAnimations(dt);
    this.animateBonusCoins(dt);

    // Chimney smoke & truck idle exhaust puffs
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.24;
      for (const cl of this.cottageLinks) {
        if (Math.random() < 0.45) {
          this.spawnParticle(
            cl.chimneyWorld.x,
            cl.chimneyWorld.y,
            cl.chimneyWorld.z,
            (Math.random() - 0.5) * 0.35,
            1.1 + Math.random() * 0.5,
            (Math.random() - 0.5) * 0.35,
            1.35,
            0.9,
            0xdbe6f2,
          );
        }
      }
      this.truck.exhaustTipWorld.getWorldPosition(_vec3);
      this.spawnParticle(
        _vec3.x,
        _vec3.y,
        _vec3.z,
        (Math.random() - 0.5) * 0.3,
        0.9,
        (Math.random() - 0.5) * 0.3,
        0.65,
        0.55,
        0xe2e8f0,
      );
    }

    if (this.phase === 'title') {
      this.titleOrbitAngle += dt * 0.14;
      this.updateCamera(dt);
      return;
    }

    if (this.phase === 'workshop') {
      this.workshopOrbitAngle += dt * 0.42;
      this.truck.spreaderSpinner.rotation.y += dt * 5;
      this.updateCamera(dt);
      return;
    }

    if (this.phase !== 'playing') {
      this.updateCamera(dt);
      return;
    }

    // Hitstop freeze for heavy collision feedback
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    // Countdown shift timer
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      const pct = this.getClearedPercent();
      if (pct >= this.level.targetPercent) {
        this.completeCurrentRound();
      } else {
        this.triggerGameOver();
      }
      return;
    }

    if (this.coinPopupTimer > 0) {
      this.coinPopupTimer -= dt;
      if (this.coinPopupTimer <= 0) {
        this.lastCoinPopup = null;
      }
    }

    // Active driving & plowing simulation
    const stats = computePlowStats(this.upgrades, this.ownedItems);

    const throttle =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const steerInput =
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) -
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0);
    const wantsDrift = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');
    const wantsBoost = this.heldKeys.has('Space');

    const wasBoosting = this.isBoosting;
    if (wantsBoost && this.battery > 4 && Math.abs(throttle) > 0.1) {
      this.isBoosting = true;
      this.battery = Math.max(0, this.battery - stats.batteryDrainPerSec * dt);
      if (!wasBoosting) {
        soundEngine.playBoost();
      }
    } else {
      this.isBoosting = false;
      const regenBonus = this.isDrifting ? 1.45 : 1.0;
      this.battery = Math.min(stats.batteryMax, this.battery + stats.batteryRegenPerSec * regenBonus * dt);
    }

    // Forward & right unit vectors (truck forward is -Z rotated by yaw)
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const forwardSpeed = this.velX * fwdX + this.velZ * fwdZ;
    const lateralSpeed = this.velX * rightX + this.velZ * rightZ;
    const speedMag = Math.hypot(this.velX, this.velZ);

    // Steering & Clean-Drift state
    const targetSteer = steerInput * 0.52;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 14, dt);

    const driftActive = (wantsDrift || Math.abs(lateralSpeed) > 2.2) && speedMag > 4.2 && Math.abs(steerInput) > 0.05;
    this.isDrifting = driftActive || (wantsDrift && speedMag > 4.6);

    const speedTurnFactor = THREE.MathUtils.clamp(speedMag / 5.5, 0.2, 1.0);
    const reverseSign = forwardSpeed >= -0.4 ? 1 : -1;
    const driftTurnMult = this.isDrifting ? 1.32 : 1.0;
    this.yaw += steerInput * stats.turnRate * driftTurnMult * speedTurnFactor * reverseSign * dt;

    // Recompute basis after turn
    const nfwdX = -Math.sin(this.yaw);
    const nfwdZ = -Math.cos(this.yaw);
    const nrightX = Math.cos(this.yaw);
    const nrightZ = -Math.sin(this.yaw);

    const boostMult = this.isBoosting ? stats.boostSpeedMult : 1.0;
    const topSpeed = stats.maxSpeed * boostMult;
    const accelForce = stats.acceleration * (this.isBoosting ? 1.45 : 1.0);

    // Longitudinal acceleration + natural rolling drag
    let newForward = this.velX * nfwdX + this.velZ * nfwdZ;
    let newLateral = this.velX * nrightX + this.velZ * nrightZ;

    if (throttle !== 0) {
      const rate = throttle > 0 ? accelForce : accelForce * 0.65;
      newForward += throttle * rate * dt;
    } else {
      newForward = THREE.MathUtils.damp(newForward, 0, 3.4, dt);
    }
    newForward = THREE.MathUtils.clamp(newForward, -topSpeed * 0.55, topSpeed);

    // Lateral grip (drifting lets rear slide cleanly!)
    const lateralDamping = this.isDrifting ? 2.4 * stats.driftGrip : 8.5 * stats.driftGrip;
    newLateral = THREE.MathUtils.damp(newLateral, 0, lateralDamping, dt);

    this.velX = nfwdX * newForward + nrightX * newLateral;
    this.velZ = nfwdZ * newForward + nrightZ * newLateral;

    // Move & resolve collisions
    this.posX += this.velX * dt;
    this.posZ += this.velZ * dt;

    const bound = this.level.worldHalfSize - 1.2;
    if (this.posX < -bound) {
      this.posX = -bound;
      this.velX *= -0.3;
    } else if (this.posX > bound) {
      this.posX = bound;
      this.velX *= -0.3;
    }
    if (this.posZ < -bound) {
      this.posZ = -bound;
      this.velZ *= -0.3;
    } else if (this.posZ > bound) {
      this.posZ = bound;
      this.velZ *= -0.3;
    }

    this.resolveCollisions(speedMag, stats.comboShieldSpeed);

    // Collect 3D Bonus Coins (with Coin Magnet pull)
    this.collectBonusCoins(stats, dt);

    // Plow Snow Clearing (front blade + rear heated spreader!)
    const tilesClearedThisFrame = this.sweepSnowClearing(stats, nfwdX, nfwdZ, nrightX, nrightZ, dt);

    // Update continuous combo timer
    if (tilesClearedThisFrame > 0) {
      this.comboTimer = stats.comboGraceTime;
    } else if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboChainPoints = 0;
        this.comboMultiplier = 1;
      }
    }

    // Drift & Boost particle spray
    if (this.isDrifting && speedMag > 5 && Math.random() < 0.7) {
      const rx = this.posX - nfwdX * 1.1 + (Math.random() - 0.5) * 1.1;
      const rz = this.posZ - nfwdZ * 1.1 + (Math.random() - 0.5) * 1.1;
      this.spawnParticle(rx, 0.2, rz, -this.velX * 0.25, 1.6, -this.velZ * 0.25, 0.36, 0.75, 0xe0f2fe);
    }
    if (this.isBoosting && Math.random() < 0.85) {
      const rx = this.posX - nfwdX * 1.6;
      const rz = this.posZ - nfwdZ * 1.6;
      this.spawnParticle(rx, 0.5, rz, -this.velX * 0.4, 1.1, -this.velZ * 0.4, 0.32, 0.8, 0x38bdf8);
    }

    // Audio continuous update
    soundEngine.updateContinuous(
      true,
      speedMag / stats.maxSpeed,
      this.isDrifting,
      this.isBoosting,
      tilesClearedThisFrame / Math.max(dt, 0.016) / 14,
    );

    // Sync truck visual roll/pitch & wheel rotation
    this.wheelSpin += newForward * dt * 1.8;
    this.syncTruckTransform(newLateral * 0.028);
    this.updateCamera(dt);

    // Check 100% spotless completion
    if (this.clearedCount >= this.snowCells.length && this.snowCells.length > 0) {
      this.completeCurrentRound();
      return;
    }

    // Throttled HUD updates (~20 Hz) to keep React ultra-light
    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.05;
      this.emitHud();
    }
  }

  private sweepSnowClearing(
    stats: ReturnType<typeof computePlowStats>,
    fwdX: number,
    fwdZ: number,
    rightX: number,
    rightZ: number,
    dt: number,
  ): number {
    if (!this.snowInstanced) return 0;

    // Blade center sits ~1.85m ahead of truck center
    const bladeCenterX = this.posX + fwdX * 1.85;
    const bladeCenterZ = this.posZ + fwdZ * 1.85;
    const halfBlade = stats.bladeWidth * 0.5 + 0.35;
    const bladeDepthReach = 1.15;

    // Rear spreader center sits ~1.65m behind truck center
    const spreaderX = this.posX - fwdX * 1.55;
    const spreaderZ = this.posZ - fwdZ * 1.55;
    const spreaderR2 = stats.spreaderRadius * stats.spreaderRadius;

    let clearedNow = 0;
    let deepHit = false;
    let goldenHit = false;

    for (let i = 0; i < this.snowCells.length; i++) {
      const cell = this.snowCells[i];
      if (cell.cleared) continue;

      let hitByBlade = false;
      const dx = cell.x - bladeCenterX;
      const dz = cell.z - bladeCenterZ;
      if (dx * dx + dz * dz <= (halfBlade + 1.1) * (halfBlade + 1.1)) {
        const localSide = dx * rightX + dz * rightZ;
        const localFwd = dx * fwdX + dz * fwdZ;
        if (Math.abs(localSide) <= halfBlade && Math.abs(localFwd) <= bladeDepthReach) {
          hitByBlade = true;
        }
      }

      let hitBySpreader = false;
      if (!hitByBlade) {
        const sdx = cell.x - spreaderX;
        const sdz = cell.z - spreaderZ;
        if (sdx * sdx + sdz * sdz <= spreaderR2) {
          hitBySpreader = true;
        }
      }

      if (hitByBlade || hitBySpreader) {
        cell.cleared = true;
        this.clearedCount++;
        clearedNow++;

        if (cell.depth === 2) deepHit = true;
        if (cell.golden) goldenHit = true;

        // Slight snow drag on deep drifts unless boosting
        if (hitByBlade && cell.depth === 2 && !this.isBoosting) {
          this.velX *= 1 - Math.min(0.14, 2.2 * dt);
          this.velZ *= 1 - Math.min(0.14, 2.2 * dt);
        }

        // Update combo chain
        this.combo++;
        const chainStep = this.isDrifting ? 2 : 1;
        this.comboChainPoints += chainStep;

        const prevMult = this.comboMultiplier;
        this.comboMultiplier = this.computeMultiplierFromChain(this.comboChainPoints);
        if (this.comboMultiplier > this.maxComboReached) {
          this.maxComboReached = this.comboMultiplier;
        }
        if (this.comboMultiplier > prevMult) {
          soundEngine.playComboChime(this.comboMultiplier, false);
        }

        // Score & Coin payout
        const baseTileScore = cell.golden ? 65 : cell.depth === 2 ? 24 : 12;
        this.score += Math.round(baseTileScore * this.comboMultiplier);

        const rawCoins = (cell.golden ? 14 : cell.depth === 2 ? 3.5 : 1.8) * stats.coinMultiplier;
        const comboCoinBonus = 1 + (this.comboMultiplier - 1) * 0.14;
        const earned = Math.max(1, Math.round(rawCoins * comboCoinBonus));
        this.roundCoins += earned;

        if (cell.golden) {
          soundEngine.playComboChime(this.comboMultiplier + 1, true);
          this.lastCoinPopupId++;
          this.lastCoinPopup = { id: this.lastCoinPopupId, text: `+${earned} Golden Drift!` };
          this.coinPopupTimer = 1.4;
        }

        // Burst crisp snow spray outward from plow blade
        const sideDir = (Math.random() > 0.5 ? 1 : -1) * (2.6 + Math.random() * 2.4);
        this.spawnParticle(
          cell.x,
          0.35,
          cell.z,
          rightX * sideDir + this.velX * 0.25,
          2.1 + Math.random() * 1.9,
          rightZ * sideDir + this.velZ * 0.25,
          0.42,
          cell.golden ? 1.15 : 0.9,
          cell.golden ? 0xfde047 : 0xf8fbff,
        );
      }
    }

    if (clearedNow > 0) {
      soundEngine.playSnowCrunch(Math.min(1.6, 0.7 + clearedNow * 0.15), deepHit);
      if (goldenHit) {
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.18);
      }
      this.refreshNearbyCottageWarmth();
    }

    return clearedNow;
  }

  private computeMultiplierFromChain(points: number): number {
    if (points >= 150) return 8;
    if (points >= 115) return 7;
    if (points >= 84) return 6;
    if (points >= 56) return 5;
    if (points >= 35) return 4;
    if (points >= 18) return 3;
    if (points >= 7) return 2;
    return 1;
  }

  private refreshNearbyCottageWarmth(): void {
    const pct = this.getClearedPercent() / 100;
    const targetEmissive = 0.75 + pct * 1.15;
    for (const cl of this.cottageLinks) {
      for (const m of cl.mats) {
        m.emissiveIntensity = targetEmissive;
      }
    }
  }

  private animateBonusCoins(dt: number): void {
    for (let i = 0; i < this.bonusCoins.length; i++) {
      const c = this.bonusCoins[i];
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 2.6;
      c.mesh.position.y = 0.88 + Math.sin(this.animTime * 3.2 + c.phase) * 0.14;
    }
  }

  private collectBonusCoins(stats: ReturnType<typeof computePlowStats>, dt: number): void {
    const magnetR2 = stats.magnetRadius * stats.magnetRadius;
    const pickupR2 = 1.95 * 1.95;

    for (let i = 0; i < this.bonusCoins.length; i++) {
      const c = this.bonusCoins[i];
      if (c.collected) continue;

      const dx = this.posX - c.x;
      const dz = this.posZ - c.z;
      const distSq = dx * dx + dz * dz;

      if (distSq <= magnetR2 && distSq > pickupR2) {
        const dist = Math.sqrt(distSq);
        const pull = 12 * dt;
        c.x += (dx / dist) * pull;
        c.z += (dz / dist) * pull;
        c.mesh.position.x = c.x;
        c.mesh.position.z = c.z;
      }

      if (distSq <= pickupR2) {
        c.collected = true;
        c.mesh.visible = false;
        this.bonusCoinsCollected++;

        const comboCoinBonus = 1 + (this.comboMultiplier - 1) * 0.12;
        const earned = Math.max(5, Math.round(c.value * stats.coinPickupMult * comboCoinBonus));
        this.roundCoins += earned;
        this.score += earned * 10;

        // Extend active combo hold timer so collecting coins helps bridge street gaps
        if (this.combo > 0) {
          this.comboTimer = stats.comboGraceTime;
        }

        soundEngine.playCoinPickup(this.comboMultiplier);
        this.lastCoinPopupId++;
        this.lastCoinPopup = { id: this.lastCoinPopupId, text: `+${earned} Bonus Coin!` };
        this.coinPopupTimer = 1.35;

        for (let k = 0; k < 7; k++) {
          const ang = (k / 7) * Math.PI * 2;
          this.spawnParticle(
            c.x,
            0.9,
            c.z,
            Math.cos(ang) * 3.2,
            2.4 + Math.random() * 1.5,
            Math.sin(ang) * 3.2,
            0.48,
            0.95,
            0xfde047,
          );
        }
      }
    }
  }

  private resolveCollisions(speedMag: number, comboShieldSpeed: number): void {
    const truckR = 1.08;
    let collided = false;

    for (const c of this.collidersCircle) {
      const dx = this.posX - c.x;
      const dz = this.posZ - c.z;
      const minD = truckR + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        this.posX = c.x + nx * minD;
        this.posZ = c.z + nz * minD;

        const vn = this.velX * nx + this.velZ * nz;
        if (vn < 0) {
          this.velX -= 1.45 * vn * nx;
          this.velZ -= 1.45 * vn * nz;
          collided = true;
        }
      }
    }

    for (const b of this.collidersBox) {
      const closestX = THREE.MathUtils.clamp(this.posX, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(this.posZ, b.minZ, b.maxZ);
      const dx = this.posX - closestX;
      const dz = this.posZ - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < truckR * truckR && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        this.posX = closestX + nx * truckR;
        this.posZ = closestZ + nz * truckR;

        const vn = this.velX * nx + this.velZ * nz;
        if (vn < 0) {
          this.velX -= 1.4 * vn * nx;
          this.velZ -= 1.4 * vn * nz;
          collided = true;
        }
      }
    }

    if (collided && speedMag > 4.2) {
      soundEngine.playBump();
      this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.75, speedMag * 0.045));
      if (speedMag > comboShieldSpeed) {
        this.hitstopTimer = 0.038;
        // Heavy crash beyond bumper threshold breaks active combo
        this.combo = 0;
        this.comboChainPoints = 0;
        this.comboMultiplier = 1;
        this.comboTimer = 0;
      }
    }
  }

  private updateSnowSquashAnimations(dt: number): void {
    if (!this.snowInstanced) return;
    let dirty = false;
    for (let i = 0; i < this.snowCells.length; i++) {
      const cell = this.snowCells[i];
      if (cell.cleared && cell.animScale > 0) {
        cell.animScale = Math.max(0, cell.animScale - dt * 6.5);
        this.updateSnowInstanceMatrix(i, cell);
        dirty = true;
      }
    }
    if (dirty) {
      this.snowInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    scale: number,
    colorHex: number,
  ): void {
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.life = maxLife;
        p.maxLife = maxLife;
        p.scale = scale;
        p.colorHex = colorHex;
        this.particleMesh.setColorAt(i, _color.setHex(colorHex));
        if (this.particleMesh.instanceColor) {
          this.particleMesh.instanceColor.needsUpdate = true;
        }
        return;
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 7.2 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;

      const t = p.life / p.maxLife;
      const s = p.scale * t;
      _vec3.set(p.x, p.y, p.z);
      _quat.identity();
      _scale.set(s, s, s);
      _mat4.compose(_vec3, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateAmbientSnow(dt: number): void {
    for (let i = 0; i < this.flakeCount; i++) {
      const f = this.flakes[i];
      f.y -= f.speedY * dt;
      f.phase += dt * 1.5;
      f.x += Math.sin(f.phase) * 0.45 * dt;
      if (f.y < 0.1) {
        f.y = 20 + Math.random() * 4;
        f.x = this.camTargetX + (Math.random() - 0.5) * 60;
        f.z = this.camTargetZ + (Math.random() - 0.5) * 60;
      }
      _vec3.set(f.x, f.y, f.z);
      _quat.identity();
      _scale.setScalar(f.scale);
      _mat4.compose(_vec3, _quat, _scale);
      this.flakeMesh.setMatrixAt(i, _mat4);
    }
    this.flakeMesh.instanceMatrix.needsUpdate = true;
  }

  private syncTruckTransform(rollAngle: number): void {
    this.truck.root.position.set(this.posX, 0, this.posZ);
    this.truck.root.rotation.y = this.yaw;
    this.truck.bodyGroup.rotation.z = THREE.MathUtils.clamp(rollAngle, -0.11, 0.11);
    this.truck.spreaderSpinner.rotation.y += 0.12;

    for (const fp of this.truck.frontWheelPivots) {
      fp.rotation.y = this.steerAngle;
    }
    for (const wm of this.truck.wheelMeshes) {
      wm.rotation.x = -this.wheelSpin;
    }
  }

  private updateCamera(dt: number): void {
    const width = this.mountEl.clientWidth || window.innerWidth;
    const height = this.mountEl.clientHeight || window.innerHeight;

    let targetFrustum = 23.5;
    let desiredX = this.posX;
    let desiredZ = this.posZ;
    let camAngle = Math.PI * 0.25;
    let camDist = 36;
    let camHeight = 29;

    if (this.phase === 'title') {
      targetFrustum = 26.5;
      desiredX = 0;
      desiredZ = 0;
      camAngle = this.titleOrbitAngle;
    } else if (this.phase === 'workshop') {
      targetFrustum = 10.2;
      desiredX = this.posX;
      desiredZ = this.posZ;
      camAngle = this.workshopOrbitAngle;
      camDist = 22;
      camHeight = 14;
    } else {
      // Smooth velocity look-ahead while driving
      desiredX = this.posX + this.velX * 0.22;
      desiredZ = this.posZ + this.velZ * 0.22;
    }

    const prevFrustum = this.camFrustumSize;
    this.camFrustumSize = THREE.MathUtils.damp(this.camFrustumSize, targetFrustum, 5.5, dt);
    if (Math.abs(this.camFrustumSize - prevFrustum) > 0.002) {
      this.updateCameraProjection(width, height);
    }

    this.camTargetX = THREE.MathUtils.damp(this.camTargetX, desiredX, 6.5, dt);
    this.camTargetZ = THREE.MathUtils.damp(this.camTargetZ, desiredZ, 6.5, dt);

    let shakeX = 0;
    let shakeZ = 0;
    if (this.shakeIntensity > 0.005) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeZ = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    } else {
      this.shakeIntensity = 0;
    }

    const offsetX = Math.cos(camAngle) * camDist;
    const offsetZ = Math.sin(camAngle) * camDist;

    this.camera.position.set(
      this.camTargetX + offsetX + shakeX,
      camHeight,
      this.camTargetZ + offsetZ + shakeZ,
    );
    this.camera.lookAt(this.camTargetX + shakeX, 0.8, this.camTargetZ + shakeZ);
  }

  private getClearedPercent(): number {
    if (this.snowCells.length === 0) return 0;
    return Math.round((this.clearedCount / this.snowCells.length) * 100);
  }

  private completeCurrentRound(): void {
    this.setPhase('roundComplete');
    soundEngine.playRoundComplete();

    const pct = this.getClearedPercent();
    const spotless = this.clearedCount >= this.snowCells.length;
    const timeBonusCoins = Math.round(this.timeRemaining * 1.4);
    const spotlessBonusCoins = spotless ? 75 + this.currentRound * 15 : 0;
    const totalCoinsEarned = this.roundCoins + timeBonusCoins + spotlessBonusCoins;
    const bonusScore = timeBonusCoins * 10 + spotlessBonusCoins * 15;
    this.score += bonusScore;

    this.callbacks.onRoundComplete({
      round: this.currentRound,
      blockName: this.level.name,
      clearedPercent: pct,
      targetPercent: this.level.targetPercent,
      timeBonusCoins,
      spotlessBonusCoins,
      snowCoinsEarned: this.roundCoins,
      totalCoinsEarned,
      bonusCoinsCollected: this.bonusCoinsCollected,
      totalBonusCoins: this.bonusCoins.length,
      score: this.score,
      maxCombo: this.maxComboReached,
      spotless,
      timeLeft: Math.round(this.timeRemaining),
    });
  }

  private triggerGameOver(): void {
    this.setPhase('gameOver');
    this.callbacks.onGameOver({
      round: this.currentRound,
      blockName: this.level.name,
      clearedPercent: this.getClearedPercent(),
      targetPercent: this.level.targetPercent,
      score: this.score,
      coinsEarned: this.roundCoins,
    });
  }

  private emitHud(): void {
    const stats = computePlowStats(this.upgrades, this.ownedItems);
    const pct = this.getClearedPercent();
    const speedKmh = Math.round(Math.hypot(this.velX, this.velZ) * 3.4);

    this.callbacks.onHudUpdate({
      phase: this.phase,
      round: this.currentRound,
      blockName: this.level.name,
      blockSubtitle: this.level.subtitle,
      timeRemaining: this.timeRemaining,
      totalTime: this.level.timeLimit,
      clearedCount: this.clearedCount,
      totalSnowCount: this.snowCells.length,
      targetPercent: this.level.targetPercent,
      clearedPercent: pct,
      score: this.score,
      roundCoins: this.roundCoins,
      totalCoins: this.totalBankCoins + this.roundCoins,
      bonusCoinsCollected: this.bonusCoinsCollected,
      totalBonusCoins: this.bonusCoins.length,
      combo: this.combo,
      comboMultiplier: this.comboMultiplier,
      comboTimerRatio: stats.comboGraceTime > 0 ? this.comboTimer / stats.comboGraceTime : 0,
      isDrifting: this.isDrifting,
      isBoosting: this.isBoosting,
      batteryRatio: stats.batteryMax > 0 ? this.battery / stats.batteryMax : 1,
      speedKmh,
      maxComboReached: this.maxComboReached,
      spotlessCleared: this.clearedCount >= this.snowCells.length,
      lastCoinPopup: this.lastCoinPopup,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.updateContinuous(false, 0, false, false, 0);

    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);

    this.textures.dispose();
    this.envTexture.dispose();
    this.snowCellGeo.dispose();
    this.snowCellMat.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
