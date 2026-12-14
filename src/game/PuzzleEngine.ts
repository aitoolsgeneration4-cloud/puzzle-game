import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { createExtrudedShapeGeometry, SHAPE_COLORS } from './shapes3d';
import {
  createAnimalTexture,
  createBoardWoodTexture,
  createCardBackTexture,
  createContactShadowTexture,
  createGrassTexture,
  createJigsawArtworkCanvas,
  createJigsawTileTextures,
  createKidsToyTexture,
  createNumberTileTexture,
} from './textures';
import type {
  AnimalKind,
  DifficultyMode,
  KidsToyKind,
  LevelConfig,
  PuzzleRuntimeStatus,
  ShapeKind,
} from './types';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface InteractivePiece {
  mesh: THREE.Object3D;
  targetPos: THREE.Vector3;
  targetRotX: number;
  targetRotY: number;
  targetScale: number;
  hopTime: number;
  shakeTime: number;
  highlightRing?: THREE.Mesh;
  // Puzzle-specific data
  slotIndex: number;
  homeIndex: number;
  valueKey: string;
  role: 'tile' | 'source' | 'socket' | 'crystal' | 'choice' | 'gap';
  matched: boolean;
  flipped?: boolean;
  lit?: boolean;
  row?: number;
  col?: number;
}

interface ConfettiParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

export interface EngineCallbacks {
  onStatusChange: (status: PuzzleRuntimeStatus) => void;
  onWin: (moves: number) => void;
  onJigsawPreviewReady?: (dataUrl: string | null) => void;
}

// Module-scope reusable math helpers (zero GC in animation loop)
const _v2 = new THREE.Vector2();
const _v3 = new THREE.Vector3();

export class PuzzleEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private clock = new THREE.Clock();

  private frameId = 0;
  private disposed = false;
  private paused = false;
  private won = false;
  private autoRotateWorld = true;

  // Groups
  private worldGroup = new THREE.Group();
  private boardGroup = new THREE.Group();
  private celebrationGroup = new THREE.Group();
  private clouds: THREE.Group[] = [];
  private windmillBlades: THREE.Group | null = null;
  private balloonGroup: THREE.Group | null = null;
  private floatingStars: THREE.Mesh[] = [];
  private confetti: ConfettiParticle[] = [];

  // Shared environment textures & materials (kept for lifecycle)
  private sharedDisposables: Array<{ dispose: () => void }> = [];
  private levelDisposables: Array<{ dispose: () => void }> = [];
  private contactShadowTex: THREE.CanvasTexture;
  private maxAnisotropy: number;

  // Active puzzle state
  private currentLevel: LevelConfig | null = null;
  private difficulty: DifficultyMode = 'medium';
  private pieces: InteractivePiece[] = [];
  private clickableMeshes: THREE.Object3D[] = [];
  private selectedPiece: InteractivePiece | null = null;
  private secondFlipPiece: InteractivePiece | null = null;
  private flipLock = false;
  private moves = 0;
  private hintsLeft = 3;
  private hintTargets: InteractivePiece[] = [];
  private hintTimer = 0;

  // Number puzzle state
  private numberEmptySlot = 0;
  private numberSolutionStack: number[] = []; // stack of moved tile indices from solved state

  // Brain teaser state
  private brainSolutionSet = new Set<string>();

  // Camera transition target
  private desiredCamPos = new THREE.Vector3(0, 7.6, 8.2);
  private desiredCamTarget = new THREE.Vector3(0, 0.4, 0.2);
  private camTransitioning = false;

  // Pointer tracking for clean tap vs orbit drag
  private pointerDownPos = { x: 0, y: 0 };
  private isPointerDown = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.FogExp2(0x7dd3fc, 0.016);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.sharedDisposables.push(envTex);
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 140);
    this.camera.position.copy(this.desiredCamPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 15.5;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.target.copy(this.desiredCamTarget);
    this.controls.addEventListener('start', () => {
      this.camTransitioning = false;
    });

    this.contactShadowTex = createContactShadowTexture();
    this.sharedDisposables.push(this.contactShadowTex);

    this.setupLighting();
    this.buildCartoonIslandWorld();
    this.scene.add(this.boardGroup);
    this.scene.add(this.celebrationGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x15803d, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7ed, 1.55);
    sun.position.set(7, 13, 6);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 35;
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rim.position.set(-7, 6, -8);
    this.scene.add(rim);
  }

  private buildCartoonIslandWorld(): void {
    this.scene.add(this.worldGroup);

    // 1. Floating Sky Island (composite 4-part silhouette)
    const grassTex = createGrassTexture(this.maxAnisotropy);
    this.sharedDisposables.push(grassTex);

    const islandTopGeo = new THREE.CylinderGeometry(7.2, 6.9, 0.55, 36);
    const islandTopMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.78,
      metalness: 0.02,
    });
    const islandTop = new THREE.Mesh(islandTopGeo, islandTopMat);
    islandTop.position.y = -0.28;
    islandTop.receiveShadow = true;
    this.worldGroup.add(islandTop);

    const soilRimGeo = new THREE.CylinderGeometry(6.95, 6.1, 0.65, 32);
    const soilMat = new THREE.MeshStandardMaterial({
      color: 0xa16207,
      roughness: 0.88,
      metalness: 0.05,
    });
    const soilRim = new THREE.Mesh(soilRimGeo, soilMat);
    soilRim.position.y = -0.86;
    this.worldGroup.add(soilRim);

    const cliffConeGeo = new THREE.ConeGeometry(6.05, 4.4, 14);
    const cliffMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.85,
      flatShading: true,
    });
    const cliffCone = new THREE.Mesh(cliffConeGeo, cliffMat);
    cliffCone.rotation.x = Math.PI;
    cliffCone.position.y = -3.35;
    this.worldGroup.add(cliffCone);

    const spireGeo = new THREE.ConeGeometry(1.1, 2.2, 6);
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.3,
    });
    const spire = new THREE.Mesh(spireGeo, spireMat);
    spire.rotation.x = Math.PI;
    spire.position.y = -5.8;
    this.worldGroup.add(spire);
    this.sharedDisposables.push(
      islandTopGeo,
      islandTopMat,
      soilRimGeo,
      soilMat,
      cliffConeGeo,
      cliffMat,
      spireGeo,
      spireMat
    );

    // 2. Stylized Composite Cartoon Trees around perimeter
    const treePositions = [
      [-5.1, 0, -3.3, 1.05],
      [5.2, 0, -3.1, 0.92],
      [-5.6, 0, 2.4, 0.85],
      [5.5, 0, 2.8, 1.0],
    ];
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.2, 10);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
    const puffGeo = new THREE.SphereGeometry(0.65, 16, 14);
    const leafColors = [0x22c55e, 0x16a34a, 0x4ade80, 0x10b981];
    this.sharedDisposables.push(trunkGeo, trunkMat, puffGeo);

    treePositions.forEach(([x, y, z, s], idx) => {
      const tree = new THREE.Group();
      tree.position.set(x, y, z);
      tree.scale.setScalar(s);

      // Contact shadow
      const shGeo = new THREE.PlaneGeometry(1.6, 1.6);
      const shMat = new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });
      const sh = new THREE.Mesh(shGeo, shMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.02;
      tree.add(sh);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.6;
      trunk.castShadow = !this.isSoftwareGl;
      tree.add(trunk);

      const leafMat = new THREE.MeshStandardMaterial({
        color: leafColors[idx % leafColors.length],
        roughness: 0.62,
      });
      this.sharedDisposables.push(shGeo, shMat, leafMat);

      const p1 = new THREE.Mesh(puffGeo, leafMat);
      p1.position.set(0, 1.4, 0);
      p1.scale.set(1.15, 0.95, 1.15);
      p1.castShadow = !this.isSoftwareGl;
      tree.add(p1);

      const p2 = new THREE.Mesh(puffGeo, leafMat);
      p2.position.set(0.32, 1.75, 0.12);
      p2.scale.set(0.75, 0.72, 0.75);
      tree.add(p2);

      const p3 = new THREE.Mesh(puffGeo, leafMat);
      p3.position.set(-0.28, 1.82, -0.15);
      p3.scale.set(0.7, 0.68, 0.7);
      tree.add(p3);

      this.worldGroup.add(tree);
    });

    // 3. Composite Adventure Windmill (back-left landmark)
    const windmill = new THREE.Group();
    windmill.position.set(-3.7, 0, -4.4);
    windmill.rotation.y = 0.55;

    const wmBaseGeo = new THREE.CylinderGeometry(0.55, 0.75, 2.2, 12);
    const wmBaseMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    const wmBase = new THREE.Mesh(wmBaseGeo, wmBaseMat);
    wmBase.position.y = 1.1;
    wmBase.castShadow = !this.isSoftwareGl;
    windmill.add(wmBase);

    const wmRoofGeo = new THREE.ConeGeometry(0.7, 0.9, 12);
    const wmRoofMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
    const wmRoof = new THREE.Mesh(wmRoofGeo, wmRoofMat);
    wmRoof.position.y = 2.6;
    windmill.add(wmRoof);

    const wmHub = new THREE.Group();
    wmHub.position.set(0, 1.9, 0.68);
    const hubCapGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.25, 12);
    hubCapGeo.rotateX(Math.PI / 2);
    const hubCapMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.4 });
    wmHub.add(new THREE.Mesh(hubCapGeo, hubCapMat));

    const bladeGeo = new THREE.BoxGeometry(0.22, 1.15, 0.05);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.y = 0.66;
      blade.rotation.y = 0.18;
      arm.add(blade);
      wmHub.add(arm);
    }
    this.windmillBlades = wmHub;
    windmill.add(wmHub);
    this.worldGroup.add(windmill);
    this.sharedDisposables.push(
      wmBaseGeo,
      wmBaseMat,
      wmRoofGeo,
      wmRoofMat,
      hubCapGeo,
      hubCapMat,
      bladeGeo,
      bladeMat
    );

    // 4. Composite Floating Hot Air Balloon (back-right sky accent)
    const balloon = new THREE.Group();
    balloon.position.set(4.5, 4.2, -5.2);
    const envGeo = new THREE.SphereGeometry(0.92, 20, 18);
    const envMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.42 });
    const envMesh = new THREE.Mesh(envGeo, envMat);
    envMesh.scale.set(1, 1.18, 1);
    balloon.add(envMesh);

    const stripeGeo = new THREE.TorusGeometry(0.92, 0.08, 10, 24);
    stripeGeo.rotateX(Math.PI / 2);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    balloon.add(new THREE.Mesh(stripeGeo, stripeMat));

    const basketGeo = new THREE.BoxGeometry(0.42, 0.34, 0.42);
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
    const basket = new THREE.Mesh(basketGeo, basketMat);
    basket.position.y = -1.45;
    balloon.add(basket);
    this.balloonGroup = balloon;
    this.worldGroup.add(balloon);
    this.sharedDisposables.push(envGeo, envMat, stripeGeo, stripeMat, basketGeo, basketMat);

    // 5. Fluffy Drifting 3D Clouds
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0,
    });
    const cloudSphere = new THREE.SphereGeometry(0.85, 14, 12);
    this.sharedDisposables.push(cloudMat, cloudSphere);

    const cloudCoords = [
      [-9, 5.5, -10, 1.2],
      [9, 6.2, -12, 1.35],
      [0, 7.5, -15, 1.5],
      [-11, 3.8, -5, 0.9],
    ];
    cloudCoords.forEach(([x, y, z, s]) => {
      const cg = new THREE.Group();
      cg.position.set(x, y, z);
      cg.scale.setScalar(s);
      [
        [0, 0, 0, 1],
        [-0.75, -0.15, 0.1, 0.72],
        [0.8, -0.1, -0.1, 0.78],
      ].forEach(([cx, cy, cz, cs]) => {
        const m = new THREE.Mesh(cloudSphere, cloudMat);
        m.position.set(cx, cy, cz);
        m.scale.setScalar(cs);
        cg.add(m);
      });
      this.clouds.push(cg);
      this.worldGroup.add(cg);
    });
  }

  public setCameraPreset(preset: 'play' | 'home'): void {
    if (preset === 'home') {
      this.desiredCamPos.set(5.4, 5.2, 8.8);
      this.desiredCamTarget.set(0, 0.7, 0);
    } else {
      this.desiredCamPos.set(0, 7.8, 7.6);
      this.desiredCamTarget.set(0, 0.35, 0.15);
    }
    this.camTransitioning = true;
  }

  public setAutoRotateCamera(enabled: boolean): void {
    this.autoRotateWorld = enabled;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public clearBoardToHome(): void {
    this.currentLevel = null;
    this.won = false;
    this.paused = false;
    this.clearLevelObjects();
    this.callbacks.onJigsawPreviewReady?.(null);
    this.setCameraPreset('home');
  }

  public resetCamera(): void {
    this.setCameraPreset(this.currentLevel ? 'play' : 'home');
  }

  public loadLevel(level: LevelConfig, difficulty: DifficultyMode): void {
    this.currentLevel = level;
    this.difficulty = difficulty;
    this.won = false;
    this.paused = false;
    this.selectedPiece = null;
    this.secondFlipPiece = null;
    this.flipLock = false;
    this.moves = 0;
    this.hintsLeft = difficulty === 'easy' ? 5 : difficulty === 'medium' ? 3 : 2;
    this.hintTargets = [];
    this.hintTimer = 0;

    this.clearLevelObjects();
    this.setCameraPreset('play');

    switch (level.category) {
      case 'jigsaw':
        this.buildJigsawLevel(level);
        break;
      case 'number':
        this.buildNumberLevel(level);
        break;
      case 'shape':
        this.buildShapeLevel(level);
        break;
      case 'animal':
        this.buildAnimalLevel(level);
        break;
      case 'brain':
        this.buildBrainLevel(level);
        break;
      case 'kids':
        this.buildKidsLevel(level);
        break;
    }

    if (level.category !== 'jigsaw') {
      this.callbacks.onJigsawPreviewReady?.(null);
    }
    this.emitStatus();
  }

  private clearLevelObjects(): void {
    this.pieces = [];
    this.clickableMeshes = [];
    this.numberSolutionStack = [];
    this.brainSolutionSet.clear();
    this.confetti.forEach((c) => this.celebrationGroup.remove(c.mesh));
    this.confetti = [];
    this.floatingStars.forEach((s) => this.celebrationGroup.remove(s));
    this.floatingStars = [];

    while (this.boardGroup.children.length > 0) {
      this.boardGroup.remove(this.boardGroup.children[0]);
    }
    while (this.celebrationGroup.children.length > 0) {
      this.celebrationGroup.remove(this.celebrationGroup.children[0]);
    }
    for (const d of this.levelDisposables) {
      d.dispose();
    }
    this.levelDisposables = [];
  }

  private addBoardBase(width: number, depth: number, colorHex = 0x92400e): void {
    // Grounding shadow
    const shGeo = new THREE.PlaneGeometry(width + 1.4, depth + 1.4);
    const shMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const sh = new THREE.Mesh(shGeo, shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    this.boardGroup.add(sh);

    const woodTex = createBoardWoodTexture(this.maxAnisotropy);
    const frameGeo = new THREE.BoxGeometry(width + 0.55, 0.28, depth + 0.55);
    const frameMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      map: colorHex === 0x92400e ? woodTex : null,
      roughness: 0.55,
      metalness: 0.08,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = 0.16;
    frame.castShadow = !this.isSoftwareGl;
    frame.receiveShadow = true;
    this.boardGroup.add(frame);

    const bedGeo = new THREE.BoxGeometry(width + 0.1, 0.06, depth + 0.1);
    const bedMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.75,
    });
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.y = 0.31;
    bed.receiveShadow = true;
    this.boardGroup.add(bed);

    this.levelDisposables.push(shGeo, shMat, woodTex, frameGeo, frameMat, bedGeo, bedMat);
  }

  private attachHighlightRing(parent: THREE.Object3D, radius = 0.62): THREE.Mesh {
    const ringGeo = new THREE.RingGeometry(radius * 0.82, radius, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.22;
    parent.add(ring);
    this.levelDisposables.push(ringGeo, ringMat);
    return ring;
  }

  private registerClickable(piece: InteractivePiece, hitTarget: THREE.Object3D): void {
    hitTarget.userData.piece = piece;
    this.pieces.push(piece);
    this.clickableMeshes.push(hitTarget);
  }

  // ==================== 1. PICTURE JIGSAW ====================
  private buildJigsawLevel(level: LevelConfig): void {
    const cols = level.gridCols;
    const rows = level.gridRows;
    const total = cols * rows;
    const tileSize = cols >= 4 ? 1.05 : 1.32;
    const gap = 0.08;
    const step = tileSize + gap;
    const boardW = cols * step + 0.2;
    const boardD = rows * step + 0.2;

    this.addBoardBase(boardW, boardD, 0x8b5cf6);

    const artCanvas = createJigsawArtworkCanvas(level.jigsawTheme || 'lighthouse');
    this.callbacks.onJigsawPreviewReady?.(artCanvas.toDataURL('image/png'));
    const tileTextures = createJigsawTileTextures(artCanvas, cols, rows, this.maxAnisotropy);

    const rng = seededRng(level.seed + (this.difficulty === 'hard' ? 99 : this.difficulty === 'easy' ? 11 : 33));
    const slotOrder = Array.from({ length: total }, (_, i) => i);
    let shuffled = shuffleWithRng(slotOrder, rng);
    // Guarantee not already solved
    if (shuffled.every((v, i) => v === i)) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }
    if (this.difficulty === 'easy' && total >= 6) {
      // Gently keep ~1-2 pieces in place on Easy
      const idx = shuffled.indexOf(0);
      if (idx > 0) [shuffled[0], shuffled[idx]] = [shuffled[idx], shuffled[0]];
    }

    const tileGeo = new THREE.BoxGeometry(tileSize, 0.2, tileSize);
    const sideMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
    this.levelDisposables.push(tileGeo, sideMat);

    const slotToWorld = (slot: number) => {
      const r = Math.floor(slot / cols);
      const c = slot % cols;
      return new THREE.Vector3(
        (c - (cols - 1) / 2) * step,
        0.44,
        (r - (rows - 1) / 2) * step
      );
    };

    for (let home = 0; home < total; home++) {
      const tex = tileTextures[home];
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32, metalness: 0.04 });
      this.levelDisposables.push(tex, topMat);

      const mesh = new THREE.Mesh(tileGeo, [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat,
      ]);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;

      const currentSlot = shuffled.indexOf(home);
      const pos = slotToWorld(currentSlot);
      mesh.position.copy(pos);
      this.boardGroup.add(mesh);

      const ring = this.attachHighlightRing(mesh, tileSize * 0.6);
      ring.position.y = 0.14;

      this.registerClickable(
        {
          mesh,
          targetPos: pos.clone(),
          targetRotX: 0,
          targetRotY: 0,
          targetScale: 1,
          hopTime: 0,
          shakeTime: 0,
          highlightRing: ring,
          slotIndex: currentSlot,
          homeIndex: home,
          valueKey: String(home),
          role: 'tile',
          matched: currentSlot === home,
        },
        mesh
      );
    }
  }

  // ==================== 2. NUMBER PUZZLE ====================
  private buildNumberLevel(level: LevelConfig): void {
    const size = level.gridCols;
    const total = size * size;
    const tileSize = size === 2 ? 1.55 : size === 3 ? 1.24 : 0.96;
    const gap = 0.08;
    const step = tileSize + gap;
    this.addBoardBase(size * step + 0.24, size * step + 0.24, 0x0284c7);

    const slotToWorld = (slot: number) => {
      const r = Math.floor(slot / size);
      const c = slot % size;
      return new THREE.Vector3(
        (c - (size - 1) / 2) * step,
        0.48,
        (r - (size - 1) / 2) * step
      );
    };

    // Target numbers by slot (last slot is empty = 0)
    const targetOrder = Array.from({ length: total }, (_, i) => {
      if (i === total - 1) return 0;
      return level.numberTarget === 'desc' ? total - 1 - i : i + 1;
    });

    // Generate solvable board via valid blank slides
    const board = [...targetOrder];
    let emptySlot = total - 1;
    let prevEmpty = -1;
    const rng = seededRng(level.seed + (this.difficulty === 'hard' ? 77 : 19));
    const scrambleSteps =
      size === 2
        ? this.difficulty === 'easy'
          ? 4
          : 7
        : size === 3
        ? this.difficulty === 'easy'
          ? 12
          : this.difficulty === 'medium'
          ? 24
          : 38
        : this.difficulty === 'easy'
        ? 22
        : this.difficulty === 'medium'
        ? 40
        : 60;

    this.numberSolutionStack = [];
    for (let s = 0; s < scrambleSteps; s++) {
      const er = Math.floor(emptySlot / size);
      const ec = emptySlot % size;
      const neighbors: number[] = [];
      if (er > 0) neighbors.push(emptySlot - size);
      if (er < size - 1) neighbors.push(emptySlot + size);
      if (ec > 0) neighbors.push(emptySlot - 1);
      if (ec < size - 1) neighbors.push(emptySlot + 1);
      const filtered = neighbors.filter((n) => n !== prevEmpty);
      const pick = filtered[Math.floor(rng() * filtered.length)];
      // Move tile at `pick` into `emptySlot`
      board[emptySlot] = board[pick];
      board[pick] = 0;
      this.numberSolutionStack.push(emptySlot); // to undo: slide tile currently at old emptySlot back to pick!
      prevEmpty = emptySlot;
      emptySlot = pick;
    }
    this.numberEmptySlot = emptySlot;

    const tileGeo = new THREE.BoxGeometry(tileSize, 0.28, tileSize);
    const sideMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
    this.levelDisposables.push(tileGeo, sideMat);

    // Subtle empty slot marker
    const markerGeo = new THREE.PlaneGeometry(tileSize * 0.85, tileSize * 0.85);
    markerGeo.rotateX(-Math.PI / 2);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.18,
    });
    this.levelDisposables.push(markerGeo, markerMat);

    for (let slot = 0; slot < total; slot++) {
      const m = new THREE.Mesh(markerGeo, markerMat);
      const p = slotToWorld(slot);
      m.position.set(p.x, 0.35, p.z);
      this.boardGroup.add(m);
    }

    for (let slot = 0; slot < total; slot++) {
      const num = board[slot];
      if (num === 0) continue;
      const homeSlot = targetOrder.indexOf(num);
      const isCorrect = slot === homeSlot;
      const tex = createNumberTileTexture(num, isCorrect, this.maxAnisotropy);
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 });
      this.levelDisposables.push(tex, topMat);

      const mesh = new THREE.Mesh(tileGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      const pos = slotToWorld(slot);
      mesh.position.copy(pos);
      this.boardGroup.add(mesh);

      const ring = this.attachHighlightRing(mesh, tileSize * 0.58);
      ring.position.y = 0.18;

      this.registerClickable(
        {
          mesh,
          targetPos: pos.clone(),
          targetRotX: 0,
          targetRotY: 0,
          targetScale: 1,
          hopTime: 0,
          shakeTime: 0,
          highlightRing: ring,
          slotIndex: slot,
          homeIndex: homeSlot,
          valueKey: String(num),
          role: 'tile',
          matched: isCorrect,
        },
        mesh
      );
    }
  }

  // ==================== 3. SHAPE MATCHING ====================
  private buildShapeLevel(level: LevelConfig): void {
    const shapes = level.shapeSet || ['star', 'heart', 'hexagon'];
    const count = shapes.length;
    const cols = Math.min(3, count);
    const rows = Math.ceil(count / cols);
    const stepX = 1.45;
    const stepZ = 1.25;
    const boardW = cols * stepX + 0.6;
    const boardD = rows * 2 * stepZ + 0.8;

    this.addBoardBase(boardW, boardD, 0xf59e0b);

    const rng = seededRng(level.seed + (this.difficulty === 'hard' ? 41 : 7));
    const shuffledShapes = shuffleWithRng(shapes, rng);

    const socketBaseGeo = new THREE.CylinderGeometry(0.55, 0.58, 0.14, 24);
    const socketBaseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
    const trayPadGeo = new THREE.CylinderGeometry(0.52, 0.56, 0.1, 24);
    const trayPadMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    this.levelDisposables.push(socketBaseGeo, socketBaseMat, trayPadGeo, trayPadMat);

    // Top half: recessed sockets
    for (let i = 0; i < count; i++) {
      const kind = shapes[i];
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = (c - (cols - 1) / 2) * stepX;
      const z = -boardD * 0.24 + (r - (rows - 1) / 2) * stepZ;

      const group = new THREE.Group();
      group.position.set(x, 0.4, z);

      const base = new THREE.Mesh(socketBaseGeo, socketBaseMat);
      base.receiveShadow = true;
      group.add(base);

      // Recessed silhouette plaque
      const silGeo = createExtrudedShapeGeometry(kind, 0.05, 0.96);
      const silMat = new THREE.MeshStandardMaterial({
        color: SHAPE_COLORS[kind],
        emissive: SHAPE_COLORS[kind],
        emissiveIntensity: 0.18,
        roughness: 0.85,
        transparent: true,
        opacity: 0.55,
      });
      const sil = new THREE.Mesh(silGeo, silMat);
      sil.position.y = 0.08;
      group.add(sil);

      this.boardGroup.add(group);
      const ring = this.attachHighlightRing(group, 0.62);
      ring.position.y = 0.12;
      this.levelDisposables.push(silGeo, silMat);

      this.registerClickable(
        {
          mesh: group,
          targetPos: group.position.clone(),
          targetRotX: 0,
          targetRotY: 0,
          targetScale: 1,
          hopTime: 0,
          shakeTime: 0,
          highlightRing: ring,
          slotIndex: i,
          homeIndex: i,
          valueKey: kind,
          role: 'socket',
          matched: false,
        },
        group
      );
    }

    // Bottom half: vibrant 3D shape blocks
    for (let i = 0; i < count; i++) {
      const kind = shuffledShapes[i];
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = (c - (cols - 1) / 2) * stepX;
      const z = boardD * 0.24 + (r - (rows - 1) / 2) * stepZ;

      const pad = new THREE.Mesh(trayPadGeo, trayPadMat);
      pad.position.set(x, 0.37, z);
      this.boardGroup.add(pad);

      const shapeGeo = createExtrudedShapeGeometry(kind, 0.24, 0.92);
      const shapeMat = new THREE.MeshStandardMaterial({
        color: SHAPE_COLORS[kind],
        roughness: 0.26,
        metalness: 0.12,
      });
      const mesh = new THREE.Mesh(shapeGeo, shapeMat);
      mesh.position.set(x, 0.56, z);
      mesh.castShadow = !this.isSoftwareGl;
      if (this.difficulty === 'hard') {
        mesh.rotation.y = (i % 4) * (Math.PI / 6);
      }
      this.boardGroup.add(mesh);

      const ring = this.attachHighlightRing(mesh, 0.6);
      ring.position.y = -0.1;
      this.levelDisposables.push(shapeGeo, shapeMat);

      this.registerClickable(
        {
          mesh,
          targetPos: mesh.position.clone(),
          targetRotX: 0,
          targetRotY: mesh.rotation.y,
          targetScale: 1,
          hopTime: 0,
          shakeTime: 0,
          highlightRing: ring,
          slotIndex: i,
          homeIndex: shapes.indexOf(kind),
          valueKey: kind,
          role: 'source',
          matched: false,
        },
        mesh
      );
    }
  }

  // ==================== 4. ANIMAL PUZZLE ====================
  private buildAnimalLevel(level: LevelConfig): void {
    const animals = level.animalSet || ['lion', 'panda', 'fox'];
    const mode = level.animalMode || 'totem';
    const rng = seededRng(level.seed + (this.difficulty === 'hard' ? 53 : 13));

    if (mode === 'totem') {
      // Match front row animal medallions to shuffled back row animal totems
      const cols = animals.length;
      const stepX = cols >= 5 ? 1.1 : 1.32;
      const boardW = cols * stepX + 0.5;
      const boardD = 3.4;
      this.addBoardBase(boardW, boardD, 0x10b981);

      const shuffledBack = shuffleWithRng(animals, rng);
      const tileGeo = new THREE.BoxGeometry(stepX * 0.84, 0.26, 1.02);
      const sideFront = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.4 });
      const sideBack = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 });
      this.levelDisposables.push(tileGeo, sideFront, sideBack);

      const spawnRow = (list: AnimalKind[], zPos: number, role: 'source' | 'socket', bgTint: string, sideMat: THREE.Material) => {
        list.forEach((animal, idx) => {
          const x = (idx - (cols - 1) / 2) * stepX;
          const tex = createAnimalTexture(animal, bgTint, this.maxAnisotropy);
          const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32 });
          this.levelDisposables.push(tex, topMat);

          const mesh = new THREE.Mesh(tileGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
          mesh.position.set(x, 0.48, zPos);
          mesh.castShadow = !this.isSoftwareGl;
          this.boardGroup.add(mesh);

          const ring = this.attachHighlightRing(mesh, stepX * 0.5);
          ring.position.y = 0.16;

          this.registerClickable(
            {
              mesh,
              targetPos: mesh.position.clone(),
              targetRotX: 0,
              targetRotY: 0,
              targetScale: 1,
              hopTime: 0,
              shakeTime: 0,
              highlightRing: ring,
              slotIndex: idx,
              homeIndex: idx,
              valueKey: animal,
              role,
              matched: false,
            },
            mesh
          );
        });
      };

      spawnRow(shuffledBack, -0.82, 'socket', '#ECFDF5', sideBack);
      spawnRow(animals, 0.82, 'source', '#FFFBEB', sideFront);
    } else {
      // 3D Flip-Tile Animal Memory Match
      const deck = shuffleWithRng([...animals, ...animals], rng);
      const total = deck.length;
      const cols = total <= 6 ? 3 : 4;
      const rows = Math.ceil(total / cols);
      const tileSize = cols === 3 ? 1.25 : 1.02;
      const step = tileSize + 0.14;
      this.addBoardBase(cols * step + 0.4, rows * step + 0.4, 0x059669);

      const backTex = createCardBackTexture(this.maxAnisotropy);
      const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.35 });
      const edgeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
      const cardGeo = new THREE.BoxGeometry(tileSize, 0.18, tileSize);
      this.levelDisposables.push(backTex, backMat, edgeMat, cardGeo);

      deck.forEach((animal, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const x = (c - (cols - 1) / 2) * step;
        const z = (r - (rows - 1) / 2) * step;

        const faceTex = createAnimalTexture(animal, '#ECFDF5', this.maxAnisotropy);
        const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.3 });
        this.levelDisposables.push(faceTex, faceMat);

        // +Y (idx 2) = card back when rotX = 0; -Y (idx 3) = animal face when flipped rotX = PI
        const mesh = new THREE.Mesh(cardGeo, [edgeMat, edgeMat, backMat, faceMat, edgeMat, edgeMat]);
        mesh.position.set(x, 0.45, z);
        mesh.castShadow = !this.isSoftwareGl;
        this.boardGroup.add(mesh);

        const ring = this.attachHighlightRing(mesh, tileSize * 0.58);
        ring.position.y = 0.14;

        this.registerClickable(
          {
            mesh,
            targetPos: mesh.position.clone(),
            targetRotX: 0,
            targetRotY: 0,
            targetScale: 1,
            hopTime: 0,
            shakeTime: 0,
            highlightRing: ring,
            slotIndex: idx,
            homeIndex: idx,
            valueKey: animal,
            role: 'tile',
            matched: false,
            flipped: false,
          },
          mesh
        );
      });
    }
  }

  // ==================== 5. BRAIN TEASER (3D CRYSTAL LIGHTS-OUT) ====================
  private buildBrainLevel(level: LevelConfig): void {
    const cols = level.gridCols;
    const rows = level.gridRows;
    const pattern = level.brainPattern || 'plus';
    const step = cols >= 5 ? 0.95 : 1.18;

    this.addBoardBase(cols * step + 0.5, rows * step + 0.5, 0x4338ca);

    const litGrid: boolean[][] = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => true)
    );
    const rng = seededRng(level.seed + (this.difficulty === 'hard' ? 89 : 17));
    const toggleCount =
      (level.brainToggles || 3) +
      (this.difficulty === 'easy' ? -1 : this.difficulty === 'hard' ? 2 : 0);

    const applyToggleToGrid = (r: number, c: number) => {
      const coords: [number, number][] = [[r, c]];
      if (pattern === 'cross') {
        coords.push([r - 1, c - 1], [r - 1, c + 1], [r + 1, c - 1], [r + 1, c + 1]);
      } else {
        coords.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
      }
      for (const [nr, nc] of coords) {
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          litGrid[nr][nc] = !litGrid[nr][nc];
        }
      }
    };

    this.brainSolutionSet.clear();
    const allCoords: [number, number][] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        allCoords.push([r, c]);
      }
    }
    const picked = shuffleWithRng(allCoords, rng).slice(0, Math.max(2, toggleCount));
    for (const [r, c] of picked) {
      applyToggleToGrid(r, c);
      this.brainSolutionSet.add(`${r},${c}`);
    }
    // Safety if somehow all remained lit
    if (litGrid.every((row) => row.every(Boolean))) {
      applyToggleToGrid(0, 0);
      this.brainSolutionSet.add('0,0');
    }

    const pedGeo = new THREE.CylinderGeometry(0.36, 0.42, 0.22, 8);
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.25 });
    const crystalGeo = new THREE.OctahedronGeometry(0.34, 0);
    this.levelDisposables.push(pedGeo, pedMat, crystalGeo);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c - (cols - 1) / 2) * step;
        const z = (r - (rows - 1) / 2) * step;

        const group = new THREE.Group();
        group.position.set(x, 0.44, z);

        const ped = new THREE.Mesh(pedGeo, pedMat);
        ped.receiveShadow = true;
        group.add(ped);

        const isLit = litGrid[r][c];
        const crysMat = new THREE.MeshStandardMaterial({
          color: isLit ? 0xfacc15 : 0x4338ca,
          emissive: isLit ? 0xf59e0b : 0x1e1b4b,
          emissiveIntensity: isLit ? 0.65 : 0.2,
          roughness: 0.18,
          metalness: 0.25,
        });
        this.levelDisposables.push(crysMat);

        const crystal = new THREE.Mesh(crystalGeo, crysMat);
        crystal.position.y = 0.44;
        crystal.scale.set(0.88, 1.32, 0.88);
        crystal.castShadow = !this.isSoftwareGl;
        crystal.userData.isCrystal = true;
        group.add(crystal);

        this.boardGroup.add(group);
        const ring = this.attachHighlightRing(group, 0.48);
        ring.position.y = 0.14;

        this.registerClickable(
          {
            mesh: group,
            targetPos: group.position.clone(),
            targetRotX: 0,
            targetRotY: 0,
            targetScale: 1,
            hopTime: 0,
            shakeTime: 0,
            highlightRing: ring,
            slotIndex: r * cols + c,
            homeIndex: r * cols + c,
            valueKey: `${r},${c}`,
            role: 'crystal',
            matched: isLit,
            lit: isLit,
            row: r,
            col: c,
          },
          group
        );
      }
    }
  }

  // ==================== 6. KIDS PUZZLE ====================
  private buildKidsLevel(level: LevelConfig): void {
    const toys = level.kidsSet || ['apple', 'rocket', 'duck'];
    const mode = level.kidsMode || 'match';
    const rng = seededRng(level.seed + 5);

    if (mode === 'match') {
      // Friendly face-up 3D toy pair matching
      const deck = shuffleWithRng([...toys, ...toys], rng);
      const total = deck.length;
      const cols = total <= 8 ? Math.ceil(total / 2) : 4;
      const rows = Math.ceil(total / cols);
      const tileSize = cols >= 5 ? 1.02 : 1.24;
      const step = tileSize + 0.14;

      this.addBoardBase(cols * step + 0.4, rows * step + 0.4, 0xf43f5e);

      const tileGeo = new THREE.BoxGeometry(tileSize, 0.24, tileSize);
      const sideMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.4 });
      this.levelDisposables.push(tileGeo, sideMat);

      deck.forEach((toy, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const x = (c - (cols - 1) / 2) * step;
        const z = (r - (rows - 1) / 2) * step;

        const tex = createKidsToyTexture(toy, this.maxAnisotropy);
        const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28 });
        this.levelDisposables.push(tex, topMat);

        const mesh = new THREE.Mesh(tileGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
        mesh.position.set(x, 0.46, z);
        mesh.castShadow = !this.isSoftwareGl;
        this.boardGroup.add(mesh);

        const ring = this.attachHighlightRing(mesh, tileSize * 0.58);
        ring.position.y = 0.16;

        this.registerClickable(
          {
            mesh,
            targetPos: mesh.position.clone(),
            targetRotX: 0,
            targetRotY: 0,
            targetScale: 1,
            hopTime: 0,
            shakeTime: 0,
            highlightRing: ring,
            slotIndex: idx,
            homeIndex: idx,
            valueKey: toy,
            role: 'tile',
            matched: false,
          },
          mesh
        );
      });
    } else {
      // Pattern Sequence Builder: A-B-A-[?]-A-B with 2 gaps & big choice blocks below
      const seqLen = Math.min(6, Math.max(4, toys.length));
      const patternCycle = toys.slice(0, Math.min(3, toys.length));
      const sequence: KidsToyKind[] = Array.from({ length: seqLen }, (_, i) => patternCycle[i % patternCycle.length]);
      const gapIndices = seqLen >= 5 ? [seqLen - 3, seqLen - 1] : [seqLen - 1];

      const step = seqLen >= 6 ? 1.05 : 1.24;
      this.addBoardBase(seqLen * step + 0.5, 3.3, 0xec4899);

      const tileGeo = new THREE.BoxGeometry(step * 0.84, 0.24, 0.96);
      const sideMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.4 });
      const gapMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.25,
        roughness: 0.35,
      });
      this.levelDisposables.push(tileGeo, sideMat, gapMat);

      sequence.forEach((toy, idx) => {
        const x = (idx - (seqLen - 1) / 2) * step;
        const isGap = gapIndices.includes(idx);

        if (!isGap) {
          const tex = createKidsToyTexture(toy, this.maxAnisotropy);
          const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 });
          this.levelDisposables.push(tex, topMat);
          const mesh = new THREE.Mesh(tileGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
          mesh.position.set(x, 0.46, -0.78);
          mesh.castShadow = !this.isSoftwareGl;
          this.boardGroup.add(mesh);
        } else {
          const gapMesh = new THREE.Mesh(tileGeo, gapMat);
          gapMesh.position.set(x, 0.41, -0.78);
          this.boardGroup.add(gapMesh);

          const ring = this.attachHighlightRing(gapMesh, step * 0.48);
          ring.position.y = 0.16;

          this.registerClickable(
            {
              mesh: gapMesh,
              targetPos: gapMesh.position.clone(),
              targetRotX: 0,
              targetRotY: 0,
              targetScale: 1,
              hopTime: 0,
              shakeTime: 0,
              highlightRing: ring,
              slotIndex: idx,
              homeIndex: idx,
              valueKey: toy,
              role: 'gap',
              matched: false,
            },
            gapMesh
          );
        }
      });

      // Choice tray: include required toys + distractors
      const neededToys = gapIndices.map((gi) => sequence[gi]);
      const extraChoices = toys.filter((t) => !neededToys.includes(t)).slice(0, 2);
      const choiceList = shuffleWithRng([...neededToys, ...extraChoices], rng);

      choiceList.forEach((toy, idx) => {
        const x = (idx - (choiceList.length - 1) / 2) * 1.28;
        const tex = createKidsToyTexture(toy, this.maxAnisotropy);
        const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28 });
        this.levelDisposables.push(tex, topMat);

        const mesh = new THREE.Mesh(tileGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
        mesh.position.set(x, 0.48, 0.85);
        mesh.castShadow = !this.isSoftwareGl;
        this.boardGroup.add(mesh);

        const ring = this.attachHighlightRing(mesh, 0.56);
        ring.position.y = 0.16;

        this.registerClickable(
          {
            mesh,
            targetPos: mesh.position.clone(),
            targetRotX: 0,
            targetRotY: 0,
            targetScale: 1,
            hopTime: 0,
            shakeTime: 0,
            highlightRing: ring,
            slotIndex: idx,
            homeIndex: idx,
            valueKey: toy,
            role: 'choice',
            matched: false,
          },
          mesh
        );
      });
    }
  }

  // ==================== INTERACTION & GAMEPLAY LOGIC ====================
  private bindEvents(): void {
    const dom = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      soundEngine.unlock();
      this.isPointerDown = true;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist > 12 || this.paused || this.won || !this.currentLevel) return;

      const rect = dom.getBoundingClientRect();
      _v2.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _v2.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(_v2, this.camera);
      const hits = this.raycaster.intersectObjects(this.clickableMeshes, true);
      if (hits.length === 0) return;

      let obj: THREE.Object3D | null = hits[0].object;
      let piece: InteractivePiece | undefined;
      while (obj) {
        if (obj.userData?.piece) {
          piece = obj.userData.piece as InteractivePiece;
          break;
        }
        obj = obj.parent;
      }
      if (piece) {
        this.handlePieceTap(piece);
      }
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);

    this.sharedDisposables.push({
      dispose: () => {
        dom.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('resize', onResize);
      },
    });
  }

  private handlePieceTap(piece: InteractivePiece): void {
    if (!this.currentLevel || this.flipLock) return;
    this.clearHints();

    const cat = this.currentLevel.category;
    if (cat === 'jigsaw') this.handleJigsawTap(piece);
    else if (cat === 'number') this.handleNumberTap(piece);
    else if (cat === 'shape') this.handlePairTap(piece, 'source', 'socket');
    else if (cat === 'animal') {
      if (this.currentLevel.animalMode === 'totem') {
        this.handlePairTap(piece, 'source', 'socket');
      } else {
        this.handleMemoryTap(piece);
      }
    } else if (cat === 'brain') this.handleBrainTap(piece);
    else if (cat === 'kids') {
      if (this.currentLevel.kidsMode === 'sequence') {
        this.handlePairTap(piece, 'choice', 'gap');
      } else {
        this.handleKidsMatchTap(piece);
      }
    }
  }

  private handleJigsawTap(piece: InteractivePiece): void {
    if (!this.selectedPiece) {
      this.selectedPiece = piece;
      piece.targetPos.y = 0.68;
      piece.targetScale = 1.06;
      soundEngine.playSelect();
      return;
    }

    if (this.selectedPiece === piece) {
      this.selectedPiece.targetPos.y = 0.44;
      this.selectedPiece.targetScale = 1;
      this.selectedPiece = null;
      soundEngine.playClick();
      return;
    }

    const a = this.selectedPiece;
    const b = piece;
    this.selectedPiece = null;

    // Swap positions and slot indices
    const posA = a.targetPos.clone();
    posA.y = 0.44;
    const posB = b.targetPos.clone();
    posB.y = 0.44;

    a.targetPos.copy(posB);
    a.targetScale = 1;
    a.hopTime = 0.32;

    b.targetPos.copy(posA);
    b.targetScale = 1;
    b.hopTime = 0.32;

    const tmpSlot = a.slotIndex;
    a.slotIndex = b.slotIndex;
    b.slotIndex = tmpSlot;

    a.matched = a.slotIndex === a.homeIndex;
    b.matched = b.slotIndex === b.homeIndex;

    this.moves++;
    if (a.matched || b.matched) soundEngine.playMatch();
    else soundEngine.playSwap();

    this.emitStatus();
    if (this.pieces.every((p) => p.matched)) {
      this.triggerWin();
    }
  }

  private handleNumberTap(piece: InteractivePiece): void {
    if (!this.currentLevel) return;
    const size = this.currentLevel.gridCols;
    const emptyR = Math.floor(this.numberEmptySlot / size);
    const emptyC = this.numberEmptySlot % size;
    const tileR = Math.floor(piece.slotIndex / size);
    const tileC = piece.slotIndex % size;

    // Allow single-step OR multi-tile slide along same row/column
    if (emptyR !== tileR && emptyC !== tileC) {
      piece.shakeTime = 0.25;
      soundEngine.playError();
      return;
    }

    const deltaR = Math.sign(tileR - emptyR);
    const deltaC = Math.sign(tileC - emptyC);
    const steps = Math.abs(tileR - emptyR) + Math.abs(tileC - emptyC);

    const tileSize = size === 2 ? 1.55 : size === 3 ? 1.24 : 0.96;
    const step = tileSize + 0.08;
    const slotToWorld = (slot: number) => {
      const r = Math.floor(slot / size);
      const c = slot % size;
      return new THREE.Vector3((c - (size - 1) / 2) * step, 0.48, (r - (size - 1) / 2) * step);
    };

    for (let s = 0; s < steps; s++) {
      const curEmpty = this.numberEmptySlot;
      const nextR = Math.floor(curEmpty / size) + deltaR;
      const nextC = (curEmpty % size) + deltaC;
      const nextSlot = nextR * size + nextC;
      const movingPiece = this.pieces.find((p) => p.slotIndex === nextSlot);
      if (!movingPiece) break;

      movingPiece.slotIndex = curEmpty;
      movingPiece.targetPos.copy(slotToWorld(curEmpty));
      movingPiece.matched = movingPiece.slotIndex === movingPiece.homeIndex;

      // Update tile color texture to green/amber when landing on home slot
      const num = Number(movingPiece.valueKey);
      const mesh = movingPiece.mesh as THREE.Mesh;
      if (Array.isArray(mesh.material) && mesh.material[2]) {
        const topMat = mesh.material[2] as THREE.MeshStandardMaterial;
        const oldTex = topMat.map;
        const newTex = createNumberTileTexture(num, movingPiece.matched, this.maxAnisotropy);
        topMat.map = newTex;
        topMat.needsUpdate = true;
        this.levelDisposables.push(newTex);
        if (oldTex) oldTex.dispose();
      }

      // Maintain solution stack for guaranteed valid Hint
      const last = this.numberSolutionStack[this.numberSolutionStack.length - 1];
      if (last === nextSlot) {
        this.numberSolutionStack.pop();
      } else {
        this.numberSolutionStack.push(curEmpty);
      }

      this.numberEmptySlot = nextSlot;
    }

    this.moves++;
    soundEngine.playSwap();
    this.emitStatus();

    if (this.pieces.every((p) => p.matched)) {
      this.triggerWin();
    }
  }

  private handlePairTap(
    piece: InteractivePiece,
    sourceRole: InteractivePiece['role'],
    targetRole: InteractivePiece['role']
  ): void {
    if (piece.matched) return;

    if (!this.selectedPiece) {
      this.selectedPiece = piece;
      piece.targetPos.y += 0.24;
      piece.targetScale = 1.08;
      soundEngine.playSelect();
      return;
    }

    if (this.selectedPiece === piece) {
      piece.targetPos.y -= 0.24;
      piece.targetScale = 1;
      this.selectedPiece = null;
      soundEngine.playClick();
      return;
    }

    // Clicking another piece of the same role switches selection cleanly
    if (this.selectedPiece.role === piece.role) {
      this.selectedPiece.targetPos.y -= 0.24;
      this.selectedPiece.targetScale = 1;
      this.selectedPiece = piece;
      piece.targetPos.y += 0.24;
      piece.targetScale = 1.08;
      soundEngine.playSelect();
      return;
    }

    const src = this.selectedPiece.role === sourceRole ? this.selectedPiece : piece;
    const dst = this.selectedPiece.role === targetRole ? this.selectedPiece : piece;
    this.selectedPiece.targetScale = 1;

    if (src.valueKey === dst.valueKey) {
      src.matched = true;
      dst.matched = true;
      src.targetPos.set(dst.targetPos.x, dst.targetPos.y + 0.14, dst.targetPos.z);
      src.hopTime = 0.38;
      src.targetRotY = 0;
      this.selectedPiece = null;
      this.moves++;
      soundEngine.playMatch();
      this.emitStatus();

      const targets = this.pieces.filter((p) => p.role === targetRole);
      if (targets.every((p) => p.matched)) {
        this.triggerWin();
      }
    } else {
      this.selectedPiece.targetPos.y -= 0.24;
      src.shakeTime = 0.3;
      dst.shakeTime = 0.3;
      this.selectedPiece = null;
      this.moves++;
      soundEngine.playError();
      this.emitStatus();
    }
  }

  private handleMemoryTap(piece: InteractivePiece): void {
    if (piece.matched || piece.flipped) return;

    piece.flipped = true;
    piece.targetRotX = Math.PI;
    piece.hopTime = 0.22;
    soundEngine.playSelect();

    if (!this.selectedPiece) {
      this.selectedPiece = piece;
      return;
    }

    const first = this.selectedPiece;
    this.secondFlipPiece = piece;
    this.selectedPiece = null;
    this.moves++;

    if (first.valueKey === piece.valueKey) {
      first.matched = true;
      piece.matched = true;
      first.hopTime = 0.35;
      piece.hopTime = 0.35;
      this.secondFlipPiece = null;
      soundEngine.playMatch();
      this.emitStatus();

      if (this.pieces.every((p) => p.matched)) {
        this.triggerWin();
      }
    } else {
      this.flipLock = true;
      this.emitStatus();
      window.setTimeout(() => {
        if (this.disposed || !this.secondFlipPiece) return;
        first.flipped = false;
        first.targetRotX = 0;
        this.secondFlipPiece.flipped = false;
        this.secondFlipPiece.targetRotX = 0;
        this.secondFlipPiece = null;
        this.flipLock = false;
        soundEngine.playError();
      }, 650);
    }
  }

  private handleKidsMatchTap(piece: InteractivePiece): void {
    if (piece.matched) return;

    if (!this.selectedPiece) {
      this.selectedPiece = piece;
      piece.targetPos.y = 0.72;
      piece.targetScale = 1.08;
      soundEngine.playSelect();
      return;
    }

    if (this.selectedPiece === piece) {
      piece.targetPos.y = 0.46;
      piece.targetScale = 1;
      this.selectedPiece = null;
      soundEngine.playClick();
      return;
    }

    const first = this.selectedPiece;
    this.selectedPiece = null;
    this.moves++;

    if (first.valueKey === piece.valueKey) {
      first.matched = true;
      piece.matched = true;
      first.targetPos.y = 0.56;
      piece.targetPos.y = 0.56;
      first.targetScale = 0.92;
      piece.targetScale = 0.92;
      first.hopTime = 0.35;
      piece.hopTime = 0.35;
      soundEngine.playMatch();
      this.emitStatus();

      if (this.pieces.every((p) => p.matched)) {
        this.triggerWin();
      }
    } else {
      first.targetPos.y = 0.46;
      first.targetScale = 1;
      first.shakeTime = 0.28;
      piece.shakeTime = 0.28;
      soundEngine.playError();
      this.emitStatus();
    }
  }

  private handleBrainTap(piece: InteractivePiece): void {
    if (!this.currentLevel || piece.row === undefined || piece.col === undefined) return;
    const rows = this.currentLevel.gridRows;
    const cols = this.currentLevel.gridCols;
    const pattern = this.currentLevel.brainPattern || 'plus';
    const r = piece.row;
    const c = piece.col;

    const key = `${r},${c}`;
    if (this.brainSolutionSet.has(key)) this.brainSolutionSet.delete(key);
    else this.brainSolutionSet.add(key);

    const coords: [number, number][] = [[r, c]];
    if (pattern === 'cross') {
      coords.push([r - 1, c - 1], [r - 1, c + 1], [r + 1, c - 1], [r + 1, c + 1]);
    } else {
      coords.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
    }

    for (const [nr, nc] of coords) {
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const target = this.pieces.find((p) => p.row === nr && p.col === nc);
      if (!target) continue;
      target.lit = !target.lit;
      target.matched = Boolean(target.lit);
      target.hopTime = 0.26;
      target.mesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh && child.userData.isCrystal) {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          mat.color.setHex(target.lit ? 0xfacc15 : 0x4338ca);
          mat.emissive.setHex(target.lit ? 0xf59e0b : 0x1e1b4b);
          mat.emissiveIntensity = target.lit ? 0.65 : 0.2;
        }
      });
    }

    this.moves++;
    soundEngine.playCrystalToggle(Boolean(piece.lit));
    this.emitStatus();

    if (this.pieces.every((p) => p.lit)) {
      this.triggerWin();
    }
  }

  // ==================== HINT SYSTEM ====================
  public useHint(): boolean {
    if (this.won || this.paused || !this.currentLevel || this.hintsLeft <= 0) return false;
    this.clearHints();

    const cat = this.currentLevel.category;
    const targets: InteractivePiece[] = [];

    if (cat === 'jigsaw') {
      const misplaced = this.pieces.find((p) => !p.matched);
      if (misplaced) {
        const occupant = this.pieces.find((p) => p.slotIndex === misplaced.homeIndex);
        targets.push(misplaced);
        if (occupant) targets.push(occupant);
      }
    } else if (cat === 'number') {
      // Find a tile from solution stack or closest tile to empty
      const nextSlot = this.numberSolutionStack[this.numberSolutionStack.length - 1];
      let hintTile = this.pieces.find((p) => p.slotIndex === nextSlot);
      if (!hintTile) {
        const size = this.currentLevel.gridCols;
        const er = Math.floor(this.numberEmptySlot / size);
        const ec = this.numberEmptySlot % size;
        hintTile = this.pieces.find((p) => {
          const pr = Math.floor(p.slotIndex / size);
          const pc = p.slotIndex % size;
          return Math.abs(pr - er) + Math.abs(pc - ec) === 1;
        });
      }
      if (hintTile) targets.push(hintTile);
    } else if (cat === 'shape' || (cat === 'animal' && this.currentLevel.animalMode === 'totem')) {
      const src = this.pieces.find((p) => p.role === 'source' && !p.matched);
      if (src) {
        const dst = this.pieces.find((p) => p.role === 'socket' && p.valueKey === src.valueKey);
        targets.push(src);
        if (dst) targets.push(dst);
      }
    } else if (cat === 'animal') {
      const unflipped = this.pieces.find((p) => !p.matched);
      if (unflipped) {
        const twin = this.pieces.find((p) => p !== unflipped && p.valueKey === unflipped.valueKey);
        targets.push(unflipped);
        if (twin) targets.push(twin);
      }
    } else if (cat === 'brain') {
      const firstKey = this.brainSolutionSet.values().next().value as string | undefined;
      const crystal = firstKey ? this.pieces.find((p) => p.valueKey === firstKey) : this.pieces.find((p) => !p.lit);
      if (crystal) targets.push(crystal);
    } else if (cat === 'kids') {
      if (this.currentLevel.kidsMode === 'sequence') {
        const gap = this.pieces.find((p) => p.role === 'gap' && !p.matched);
        if (gap) {
          const choice = this.pieces.find((p) => p.role === 'choice' && p.valueKey === gap.valueKey && !p.matched);
          targets.push(gap);
          if (choice) targets.push(choice);
        }
      } else {
        const first = this.pieces.find((p) => !p.matched);
        if (first) {
          const twin = this.pieces.find((p) => p !== first && p.valueKey === first.valueKey && !p.matched);
          targets.push(first);
          if (twin) targets.push(twin);
        }
      }
    }

    if (targets.length === 0) return false;
    this.hintsLeft--;
    this.hintTargets = targets;
    this.hintTimer = 3.2;
    soundEngine.playHint();
    this.emitStatus();
    return true;
  }

  private clearHints(): void {
    for (const p of this.hintTargets) {
      if (p.highlightRing) {
        (p.highlightRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    }
    this.hintTargets = [];
    this.hintTimer = 0;
  }

  // ==================== STATUS & WIN CELEBRATION ====================
  private emitStatus(): void {
    if (!this.currentLevel) return;
    const cat = this.currentLevel.category;
    let done = 0;
    let total = 1;
    let instruction = 'Tap pieces to solve';

    if (cat === 'jigsaw') {
      done = this.pieces.filter((p) => p.matched).length;
      total = this.pieces.length;
      instruction = 'Tap two tiles to swap them into place';
    } else if (cat === 'number') {
      done = this.pieces.filter((p) => p.matched).length;
      total = this.pieces.length;
      instruction = 'Tap a tile beside the gap to slide it';
    } else if (cat === 'shape') {
      const sockets = this.pieces.filter((p) => p.role === 'socket');
      done = sockets.filter((p) => p.matched).length;
      total = sockets.length;
      instruction = 'Tap a 3D shape, then tap its matching socket';
    } else if (cat === 'animal') {
      if (this.currentLevel.animalMode === 'totem') {
        const sockets = this.pieces.filter((p) => p.role === 'socket');
        done = sockets.filter((p) => p.matched).length;
        total = sockets.length;
        instruction = 'Match each animal to its glowing twin';
      } else {
        done = Math.floor(this.pieces.filter((p) => p.matched).length / 2);
        total = Math.floor(this.pieces.length / 2);
        instruction = 'Flip two blocks to find matching animals';
      }
    } else if (cat === 'brain') {
      done = this.pieces.filter((p) => p.lit).length;
      total = this.pieces.length;
      instruction =
        this.currentLevel.brainPattern === 'cross'
          ? 'Tap crystals to toggle diagonals until all glow'
          : 'Tap crystals to toggle + neighbors until all glow';
    } else if (cat === 'kids') {
      if (this.currentLevel.kidsMode === 'sequence') {
        const gaps = this.pieces.filter((p) => p.role === 'gap');
        done = gaps.filter((p) => p.matched).length;
        total = gaps.length;
        instruction = 'Tap a toy below, then tap the matching blue slot';
      } else {
        done = Math.floor(this.pieces.filter((p) => p.matched).length / 2);
        total = Math.floor(this.pieces.length / 2);
        instruction = 'Tap two matching toy blocks to pair them';
      }
    }

    this.callbacks.onStatusChange({
      moves: this.moves,
      progressText: `${done}/${total}`,
      progressRatio: total > 0 ? done / total : 0,
      instruction,
      hintsLeft: this.hintsLeft,
    });
  }

  private triggerWin(): void {
    if (this.won) return;
    this.won = true;
    this.clearHints();
    soundEngine.playWin();
    this.spawnCelebrationConfetti();

    // Gentle celebratory bounce on all board pieces
    this.pieces.forEach((p, idx) => {
      p.hopTime = 0.45 + (idx % 4) * 0.06;
    });

    window.setTimeout(() => {
      if (!this.disposed) {
        this.callbacks.onWin(this.moves);
      }
    }, 650);
  }

  private spawnCelebrationConfetti(): void {
    const colors = [0xfacc15, 0xf43f5e, 0x38bdf8, 0x34d399, 0xa855f7, 0xf97316];
    const confGeo = new THREE.BoxGeometry(0.16, 0.16, 0.04);
    this.levelDisposables.push(confGeo);

    for (let i = 0; i < 65; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.3,
        metalness: 0.2,
      });
      this.levelDisposables.push(mat);
      const mesh = new THREE.Mesh(confGeo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 3.2,
        0.9 + Math.random() * 0.5,
        (Math.random() - 0.5) * 3.2
      );
      this.celebrationGroup.add(mesh);
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 5.2,
          4.2 + Math.random() * 4.5,
          (Math.random() - 0.5) * 5.2
        ),
        rotVel: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        life: 3.4,
      });
    }

    // Orbiting golden 3D victory stars
    const starGeo = createExtrudedShapeGeometry('star', 0.14, 0.72);
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.75,
    });
    this.levelDisposables.push(starGeo, starMat);
    for (let i = 0; i < 3; i++) {
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set((i - 1) * 1.4, 2.2 + (i === 1 ? 0.35 : 0), 0);
      this.celebrationGroup.add(star);
      this.floatingStars.push(star);
    }
  }

  // ==================== ANIMATION LOOP ====================
  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    // Gentle island world animations
    if (this.windmillBlades) {
      this.windmillBlades.rotation.z -= dt * 0.85;
    }
    if (this.balloonGroup) {
      this.balloonGroup.position.y = 4.2 + Math.sin(elapsed * 0.9) * 0.35;
      this.balloonGroup.rotation.y = Math.sin(elapsed * 0.4) * 0.25;
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.position.x += dt * (0.22 + (i % 3) * 0.08);
      if (c.position.x > 13) c.position.x = -13;
    }

    // Gentle home screen camera orbit
    if (this.autoRotateWorld && !this.currentLevel && !this.camTransitioning) {
      const angle = elapsed * 0.14;
      this.camera.position.x = Math.sin(angle) * 9.8;
      this.camera.position.z = Math.cos(angle) * 9.8;
      this.camera.position.y = 5.4 + Math.sin(elapsed * 0.4) * 0.3;
      this.camera.lookAt(0, 0.7, 0);
    } else {
      if (this.camTransitioning) {
        this.camera.position.lerp(this.desiredCamPos, 1 - Math.exp(-5 * dt));
        this.controls.target.lerp(this.desiredCamTarget, 1 - Math.exp(-5 * dt));
        if (this.camera.position.distanceTo(this.desiredCamPos) < 0.05) {
          this.camTransitioning = false;
        }
      }
      this.controls.update();
    }

    // Smooth piece kinematics
    for (const p of this.pieces) {
      let hopY = 0;
      if (p.hopTime > 0) {
        p.hopTime = Math.max(0, p.hopTime - dt);
        hopY = Math.sin((p.hopTime / 0.32) * Math.PI) * 0.42;
      }
      let shakeX = 0;
      if (p.shakeTime > 0) {
        p.shakeTime = Math.max(0, p.shakeTime - dt);
        shakeX = Math.sin(p.shakeTime * 52) * 0.09;
      }

      _v3.set(p.targetPos.x + shakeX, p.targetPos.y + hopY, p.targetPos.z);
      p.mesh.position.lerp(_v3, 1 - Math.exp(-14 * dt));
      p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, p.targetRotX, 12, dt);
      p.mesh.rotation.y = THREE.MathUtils.damp(p.mesh.rotation.y, p.targetRotY, 12, dt);
      const s = THREE.MathUtils.damp(p.mesh.scale.x, p.targetScale, 14, dt);
      p.mesh.scale.setScalar(s);
    }

    // Hint beacon animation
    if (this.hintTimer > 0) {
      this.hintTimer = Math.max(0, this.hintTimer - dt);
      const pulse = 0.55 + Math.sin(elapsed * 8) * 0.35;
      for (const p of this.hintTargets) {
        if (p.highlightRing) {
          (p.highlightRing.material as THREE.MeshBasicMaterial).opacity =
            this.hintTimer > 0 ? pulse : 0;
        }
      }
      if (this.hintTimer === 0) {
        this.hintTargets = [];
      }
    }

    // Confetti & victory stars
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= dt;
      c.vel.y -= 9.5 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      if (c.life <= 0 || c.mesh.position.y < -2) {
        this.celebrationGroup.remove(c.mesh);
        this.confetti.splice(i, 1);
      }
    }
    for (let i = 0; i < this.floatingStars.length; i++) {
      const st = this.floatingStars[i];
      st.rotation.y += dt * 1.8;
      st.position.y = 2.2 + (i === 1 ? 0.35 : 0) + Math.sin(elapsed * 3 + i) * 0.16;
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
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

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.clearLevelObjects();
    for (const d of this.sharedDisposables) {
      d.dispose();
    }
    this.sharedDisposables = [];
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
