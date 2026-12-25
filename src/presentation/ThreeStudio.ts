import { WHITE_PINE_VERSION } from "../core/japaneseWhitePine.ts";
import { joinPineShoot } from "./pineCollar.ts";
import { dressGreenStem, isGreenStem } from "./greenStem.ts";
import { leafyBlade } from "./leafyBlade.ts";
import { fernFeather } from "./fernFeather.ts";
import { silverPaper } from "./silverPaper.ts";
import { BERRY_V2, BARE_V2, LEAFY_V2, FERN_V3, SILVER_V2 } from "../core/specimen.ts";
import { berryFruit, dressFruit } from "./berryFruit.ts";
import { WOOD_SIDES, grownWood, oldCut } from "./woodGrowth.ts";
import { dressBark, barkCoords, barkMode, isTimber } from "./bark.ts";
import { createWhitePineTuftGeometry } from "./whitePineTuftGeometry.ts";
import { createStarryHeadGeometry } from "./starryHeadGeometry.ts";
import { createLanternBellGeometry } from "./lanternGeometry.ts";

import { createAuthoredFlowerCorollaGeometry, createAuthoredFlowerCalyxGeometry, createAuthoredFlowerFilamentGeometry } from "./authoredFlowerGeometry.ts";
import { createSeedDiscGeometry, createSeedDiscRimGeometry } from "./seedDiscGeometry.ts";
import { createParasolFurlGeometry } from "./parasolLeafGeometry.ts";
import { blossomStamens, createBlossomFilaments, createClaspingCalyx } from "./blossomDetails.ts";
import { createVioletFloretGeometry, createIndigoFloretGeometry } from "./violetBloomGeometry.ts";
import { applyPhotoLighting, disposePhotoLighting, validatePhotoLighting, validatePhotoLightDirection, type PhotoLightRig, type PhotoLightingId, type PhotoLightDirection } from "./photoLighting.ts";
import { isBroadBlade, updateBroadBladeGeometry, broadBladeSurfaceDistance } from "./broadBladeGeometry.ts";
import { createOpenCupCorollaGeometry, createOpenCupCalyxGeometry, createOpenCupFilamentGeometry } from "./openCupGeometry.ts";
import { PhotoGrade } from "./photoGrade.ts";
import { neutralPhotoAdjustments, type PhotoAdjustments } from "./photoAdjustments.ts";
import { createBellToneUpdater } from "./botanicalToneMaterials.ts";
import { resolveBotanicalAppearance, validateBotanicalTones, type BotanicalAppearance, type BotanicalTones } from "./botanicalTones.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createPhotoPerch, MAX_PHOTO_EDGE, PHOTO_COLORS, type PhotoBackdrop, type PhotoPerch } from "./photoStage.ts";
import { createPhotoShadowWall, shadowWallPlaneZ, supportsWallShadow } from "./photoShadowWall.ts";
import { disposePhotoPerch } from "./perchSurfaces.ts";
import { fitAtmosphericBackdrop } from "./atmosphericBackdrops.ts";
import { createPaintedBackdrop, isPaintedBackdrop, type PaintedBackdrop } from "./materialBackdrops.ts";
import { attachStemSurface, installStemSurface } from "./stemSurface.ts";
import { pointDistances, stemShapes, tubeSkin } from "./stemShape.ts";
import { ACCEPTED_SURFACE_DRAW, naturalizeLeaf, naturalizeSeedDisc, tintBloom, type SurfaceDraw } from "./organNaturalism.ts";
import { applyVesselAppearance, createVesselGrain, createVesselFinishTextures, type VesselFinishTextures } from "./vesselAppearance.ts";
import { DEFAULT_VESSEL_APPEARANCE, resolveVesselAppearance, resolveVesselPresentation, type VesselAppearanceChoice } from "../study/vesselAppearance.ts";
import type { StemOverlap } from "../core/stemOverlaps.ts";
import { createVesselGeometry } from "./vessel.ts";
import { plantingOutline } from "./plantingOutline.ts";
import {
  PLANTING_BED_RADIUS,
  PLANTING_PLATE_TOP_RADIUS,
  supportPlateRadii,
} from "./plantingCue.ts";
import { ORIGINAL_VESSEL, inPlantingArea, nearestPlantingPoint, inVesselWater, vesselParts, plantingPins, type VesselProfile } from "../study/vesselProfiles.ts";
import { StemOverlapOverlay } from "./stemOverlapOverlay.ts";
import { computeStageLens, fogRangeForDistance, type StageLens } from "./stageLens.ts";
import { innerWallRadiusAt, KENZAN_TOP_Y, WATER_Y, waterlineCrossings } from "./waterline.ts";
import { getMaterialAppearance } from "./materialAppearance.ts";
import * as THREE from "three";

import { bendStationAtFraction, legalBendStation, sampleBranch } from "../core/arcLength.ts";
import { sampleMaterialFrame } from "../core/frames.ts";
import type { Vec3 } from "../core/math.ts";
import type { Branch, CutPlan, Organ, PlantGraph } from "../core/types.ts";
import { bloomSurfaceProfile, botanicalSeed, createBellGeometry, createBerryGeometry, createBloomPetalGeometry, createCalyxGeometry, createLeafGeometry, createLeafVeinGeometry, tuftInstancePose, type FanLeafDraw, type LeafDrawOptions, type PinnateDraw } from "./botanicalGeometry.ts";
import { cupPalmateLobes, seatedPalmateVeins } from "./palmateLobeRelief.ts";
import { createLobedLeafReverseVeinGeometry } from "./lobedLeafGeometry.ts";
import { installLobedLeafReverse, lobedLeafReverseVeinColor } from "./lobedLeafSurface.ts";
import {
  disposeObject,
  splitBranchAtMaterialDistance,
  toThree,
  toVec3,
  updateLineGeometry,
  updateTubeGeometry,
} from "./geometry.ts";

export type CanonicalView = "front" | "three-quarter" | "above";
export type StudioView = CanonicalView | "orbit" | "free";
export type BendVariant = "bead" | "touch";
export const STUDIO_VERTICAL_FOV = 44;

export interface PlantSelection {
  plantId: string;
  branchId: string;
}

export interface ShapeAffordanceState {
  /** Caller owns posture/tool state. False hides all shaping chrome. */
  visible: boolean;
  bendVariant: BendVariant;
  /** Idle handles disappear after any edit transaction acquires. */
  transactionActive: boolean;
  /** Exact frozen arc station for the touch-located variant while acquired. */
  touchCueDistance?: number | null;
  /**
   * Omitted: production bead at 54% of the active rest arc.
   * A number places the single bead at that already chosen distance.
   * Null hides the bead.
   */
  beadStationDistance?: number | null;
  outerBeadDistance?: number;
  showSelection?: boolean;
}

export interface PendingPresentation {
  visible?: boolean;
  valid: boolean | null;
}

export interface CutPreviewPresentation {
  plantId: string;
  plan: CutPlan;
}

export interface SpatialRay {
  origin: Vec3;
  direction: Vec3;
}

/** Plane equation: dot(normal, point) + constant = 0. */
export interface SpatialPlane {
  normal: Vec3;
  constant: number;
}

export interface ProjectedPoint {
  clientX: number;
  clientY: number;
  ndcDepth: number;
  rayDepth: number;
  visible: boolean;
}

export interface ProjectedBranchPoint {
  materialDistance: number;
  worldPoint: Vec3;
  screenDistancePx: number;
  rayDepth: number;
}

export type HitCandidateKind = "base" | "bend" | "branch" | "organ";

export interface HitCandidate {
  kind: HitCandidateKind;
  /** 0 selected handle, 1 selected plant, 2 other plant. */
  priorityTier: 0 | 1 | 2;
  plantId: string;
  branchId: string;
  organId?: string;
  materialDistance: number;
  worldPoint: Vec3;
  screenDistancePx: number;
  rayDepth: number;
  stableId: string;
  /** Visible surface grip for Aim only; pruning still uses materialDistance. */
  aimPoint?: Vec3;
}

export type RankedHitCandidate = Pick<
  HitCandidate,
  "priorityTier" | "screenDistancePx" | "rayDepth" | "stableId"
>;

export interface KenzanIntersection {
  point: Vec3;
  clampedPoint: Vec3;
  valid: boolean;
}

export interface CameraOrbitSnapshot {
  target: Vec3;
  position: Vec3;
  up: Vec3;
  theta: number;
  phi: number;
  radius: number;
}

export interface StudioCameraPose {
  position: Vec3;
  target: Vec3;
  up: Vec3;
}

export interface GraphUpdateHints {
  /** Hints are optional. Signatures still protect correctness if omitted. */
  dirtyBranchIds?: ReadonlySet<string>;
  dirtyOrganIds?: ReadonlySet<string>;
}

export interface ThreeStudioOptions {
  /** Isolated photo renderer only. Ordinary play retains the accepted draw. */
  photography?: boolean;
  /** Photo appearance only; absent leaves the accepted renderer untouched. */
  photoAdjustments?: PhotoAdjustments;
  photoLighting?: PhotoLightingId;
  photoLightDirection?: PhotoLightDirection;
  vesselProfile?: VesselProfile;
  vesselAppearance?: VesselAppearanceChoice;
  botanicalTones?: BotanicalTones;
  maxPixelRatio?: number;
  debugHitTargets?: boolean;
  onViewChange?: (view: StudioView) => void;
  /** Comparison override. Absent uses the accepted pinnate draw. */
  pinnateDraw?: PinnateDraw;
  /** Comparison override for foliage-fan leaves. Absent uses the appearance profile. */
  fanLeafDraw?: FanLeafDraw;
  /**
   * Comparison override for the natural stem and organ surface pass.
   * Absent uses the accepted `natural` draw; `baseline` is the earlier look.
   */
  surfaceDraw?: SurfaceDraw;
  /**
   * Main studio only: derive a stage lens from the canvas size and the top
   * inset supplied by setStageTopInset. Comparison panes leave this off so
   * both keep exactly the shared field of view and scale.
   */
  stageLens?: boolean | "square";
  /**
   * Called when the canvas CSS size actually changes after construction. The
   * app treats it like a viewport change (cancel, then remeasure), so a
   * missed window resize event cannot leave a preview on a changed projection.
   */
  onCanvasResize?: () => void;
  /**
   * Show the accepted planting ellipses before a drag, and draw the plate
   * beyond that ellipse as a rim. Absent preserves the ordinary plate.
   */
  placeCue?: boolean;
}

type BroadBladeVisual = {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  doomed: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
};

type BranchVisual = {
  bark?: { value: number };
  blade?: BroadBladeVisual;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  hit: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  selection: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  doomed: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  geometrySignature: string;
  mainSignature: string;
};

type OrganVisual = {
  group: THREE.Group;
  hit: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  bodyMaterials: THREE.MeshStandardMaterial[];
  applyTone: (appearance: BotanicalAppearance) => void;
};

type PlantVisual = {
  graph: PlantGraph;
  group: THREE.Group;
  branches: Map<string, BranchVisual>;
  organs: Map<string, OrganVisual>;
  pending: boolean;
};

type HandleVisual = {
  group: THREE.Group;
  hit: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
};

const KENZAN_Y = 0.55;
const EPSILON = 1e-8;
const CAMERA_RADIUS_MIN = 5.7;
const CAMERA_RADIUS_MAX = 15.5;
const CAMERA_PHI_MIN = 0.002;
const CAMERA_PHI_MAX = 1.52;
// Presentation-only near-miss envelopes in CSS pixels. Existing direct material
// hits and world-space proxies remain authoritative; these help at distant views.
const HANDLE_ACQUISITION_RADIUS_PX = 16;
const STEM_ACQUISITION_RADIUS_PX = 8;
const BEND_BEAD_MIN_RADIUS_PX = 6;

const CANONICAL_CAMERA: Record<CanonicalView, { position: Vec3; target: Vec3; up: Vec3 }> = {
  front: {
    position: { x: 0, y: 3.7, z: 15 },
    target: { x: 0, y: 2.55, z: 0 },
    up: { x: 0, y: 1, z: 0 },
  },
  "three-quarter": {
    position: { x: 9.72, y: 6.42, z: 11.1 },
    target: { x: 0, y: 2.4, z: 0 },
    up: { x: 0, y: 1, z: 0 },
  },
  above: {
    position: { x: 0, y: 15.4, z: 0.03 },
    target: { x: 0, y: 1.85, z: 0 },
    up: { x: 0, y: 0, z: -1 },
  },
};

function sameCutting(a: PlantGraph, b: PlantGraph) {
  return a.id === b.id && a.generatorVersion === b.generatorVersion
    && a.seed === b.seed && a.specimen?.key === b.specimen?.key;
}

function branchGeometrySignature(branch: Branch) {
  const points = branch.points
    .map((point) => `${point.x.toPrecision(12)},${point.y.toPrecision(12)},${point.z.toPrecision(12)}`)
    .join(";");
  return [
    branch.active ? 1 : 0,
    branch.radius.toPrecision(8),
    branch.activeLength.toPrecision(12),
    branch.referenceNormal.x.toPrecision(10),
    branch.referenceNormal.y.toPrecision(10),
    branch.referenceNormal.z.toPrecision(10),
    points,
  ].join("|");
}

function invisibleHitMaterial(debug: boolean, color = 0x4a8ab7) {
  return new THREE.MeshBasicMaterial({
    // Material visibility suppresses draw calls without changing raycasting.
    // Object visibility continues to express active/pending acquisition state.
    visible: debug,
    color,
    transparent: true,
    opacity: debug ? 0.12 : 0,
    depthWrite: false,
    depthTest: debug,
    colorWrite: debug,
    side: THREE.DoubleSide,
  });
}

function setOpacity(material: THREE.MeshStandardMaterial, opacity: number) {
  const transparent = opacity < 0.999;
  if (material.transparent !== transparent) {
    material.transparent = transparent;
    // Three caches shader variants by material.version. In particular, the
    // transparent DoubleSide pass can leave its FrontSide shader cached after
    // a prune preview. Restore the proper program when crossing this boundary,
    // without invalidating it on every hover/graph sync or opacity-only change.
    material.needsUpdate = true;
  }
  material.opacity = opacity;
  material.depthWrite = opacity >= 0.999;
}

function candidateComparator(left: RankedHitCandidate, right: RankedHitCandidate) {
  return left.priorityTier - right.priorityTier
    || left.screenDistancePx - right.screenDistancePx
    || left.rayDepth - right.rayDepth
    || left.stableId.localeCompare(right.stableId);
}

export const compareHitCandidates = candidateComparator;

/**
 * Water reads as a surface at grazing angles and as depth from above: blend
 * toward a pale reflected room tone and toward opacity as the view flattens.
 * One extra dot product per water fragment; no textures or render targets.
 */
function applyWaterFresnel(material: THREE.MeshPhysicalMaterial) {
  material.customProgramCacheKey = () => "living-line-water-fresnel-v1";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.waterReflection = { value: new THREE.Color(0xa9c9c4) };
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 waterReflection;\nvoid main() {")
      .replace("#include <opaque_fragment>", [
        "float waterFacing = clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );",
        "float waterFresnel = pow( 1.0 - waterFacing, 3.0 );",
        "outgoingLight = mix( outgoingLight, waterReflection, waterFresnel * 0.4 );",
        "diffuseColor.a = mix( diffuseColor.a, 0.97, waterFresnel );",
        "#include <opaque_fragment>",
      ].join("\n"));
  };
}

const sanitizeInset = (pixels: number) => (Number.isFinite(pixels) ? Math.max(0, pixels) : 0);

/** A unit disc ring on the XZ plane whose vertex alpha fades outward. */
function createWaterlineParts() {
  const segments = 40;
  const inner = 0.12;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let index = 0; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    positions.push(x * inner, 0, z * inner, x, 0, z);
    colors.push(1, 1, 1, 1, 1, 1, 1, 0);
    if (index < segments) {
      const a = index * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const surface = (color: number, opacity: number) => new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // A flat disc needs no back-then-front transparent pass.
    forceSinglePass: true,
    fog: true,
  });
  return {
    geometry,
    meniscus: surface(0xf6f2e4, 0.78),
    ripple: surface(0x1f3a3b, 0.28),
  };
}

function pineLeader(graph: PlantGraph, branch: Branch) {
  return graph.generatorVersion === WHITE_PINE_VERSION && branch.parentId === graph.rootBranchId
    ? graph.branches.get(graph.rootBranchId) : undefined;
}

function isBarkBranch(graph: PlantGraph, branch: Branch) {
  return graph.generatorVersion === BARE_V2 ||
    (graph.generatorVersion === BERRY_V2 && branch.kind !== "pedicel");
}

export class ThreeStudio {
  public readonly canvas: HTMLCanvasElement | null;

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(STUDIO_VERTICAL_FOV, 1, 0.1, 80);
  private readonly renderer: THREE.WebGLRenderer | null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly botanicalRoot = new THREE.Group();
  private readonly pendingRoot = new THREE.Group();
  /**
   * Rebuildable waterline marks, keyed by plant; shared geometry, never disposed
   * per plant. Created on first use so a studio rebuilt from its prototype
   * (as the headless picking tests do) needs no extra wiring.
   */
  private waterline?: { marks: Map<string, THREE.Group>; parts: ReturnType<typeof createWaterlineParts> };
  private stemOverlaps?: StemOverlapOverlay;
  private vesselSurfaces: Array<{ body: THREE.MeshPhysicalMaterial; rim: THREE.MeshStandardMaterial }> = [];
  private vesselGrain?: THREE.DataTexture;
  private vesselFinishTextures?: Map<string, VesselFinishTextures>;
  private vesselAppearance: VesselAppearanceChoice = { ...DEFAULT_VESSEL_APPEARANCE };
  private readonly plants = new Map<string, PlantVisual>();
  private botanicalTones?: BotanicalTones;
  private readonly cameraTarget = new THREE.Vector3();
  private readonly kenzanGlow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private plantingCue: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private readonly baseHandle: HandleVisual;
  private readonly bendHandle: HandleVisual;
  private outerBendHandle?: HandleVisual;
  private readonly touchCue: THREE.Group;
  private readonly cutCollar: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  private readonly options: Required<Pick<ThreeStudioOptions, "maxPixelRatio" | "debugHitTargets">>
    & Pick<ThreeStudioOptions, "onViewChange" | "pinnateDraw" | "fanLeafDraw" | "surfaceDraw" | "stageLens" | "onCanvasResize" | "photography" | "vesselProfile" | "vesselAppearance" | "placeCue">;
  private photoPerch: THREE.Group | null = null;
  private shadowWall: ReturnType<typeof createPhotoShadowWall> | null = null;
  private wallSupportRear = 0;
  private wallBoundsDirty = false;
  private paintedBackdrop: { id: PaintedBackdrop; texture: THREE.DataTexture } | null = null;
  private photoGrade?: PhotoGrade;
  private photoLightRig?: PhotoLightRig;
  private stemFibers = false;
  private fiberSetters = new WeakMap<THREE.MeshStandardMaterial, (enabled: boolean) => void>();
  private lastCanvasSize: { width: number; height: number } | null = null;
  private baseVerticalFov = STUDIO_VERTICAL_FOV;
  private stageTopInset = 0;
  private lens: StageLens | null = null;

  private pendingPlant: PlantVisual | null = null;
  private pendingValidity: boolean | null = null;
  private selection: PlantSelection | null = null;
  private shapeAffordances: ShapeAffordanceState = {
    visible: false,
    bendVariant: "bead",
    transactionActive: false,
    touchCueDistance: null,
    showSelection: true,
  };
  private cutPreview: CutPreviewPresentation | null = null;
  private fixedBendDistance: number | null = null;
  private view: StudioView = "front";
  private resizeObserver: ResizeObserver | null = null;
  private renderFrame: number | null = null;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement | null, options: ThreeStudioOptions = {}) {
    this.canvas = canvas;
    this.botanicalTones = validateBotanicalTones(options.botanicalTones);
    this.options = {
      maxPixelRatio: options.maxPixelRatio ?? 1.8,
      debugHitTargets: options.debugHitTargets ?? false,
      onViewChange: options.onViewChange,
      pinnateDraw: options.pinnateDraw,
      fanLeafDraw: options.fanLeafDraw,
      surfaceDraw: options.surfaceDraw,
      vesselProfile: options.vesselProfile,
      vesselAppearance: options.vesselAppearance,
      stageLens: options.stageLens ?? false,
      photography: options.photography ?? false,
      onCanvasResize: options.onCanvasResize,
      placeCue: options.placeCue === true,
    };
    // Null is reserved for createDisplayGroup: derive the exact same material
    // surfaces without allocating a canvas, renderer, observer or animation loop.
    this.renderer = canvas ? new THREE.WebGLRenderer({
      canvas, antialias: true, alpha: true, powerPreference: "high-performance",
    }) : null;
    if (canvas && this.renderer) {
      canvas.style.touchAction = "none";
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.04;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    this.scene.add(this.botanicalRoot, this.pendingRoot);
    const studioParts = this.buildStudio();
    this.kenzanGlow = studioParts.kenzanGlow;
    this.baseHandle = this.buildBaseHandle();
    this.bendHandle = this.buildBendHandle();
    this.touchCue = this.buildTouchCue();
    this.cutCollar = this.buildCutCollar();
    this.scene.add(
      this.baseHandle.group,
      this.bendHandle.group,
      this.touchCue,
      this.cutCollar,
    );

    if (!canvas) return;
    this.setPhotoAdjustments(options.photoAdjustments);
    this.setPhotoLighting(options.photoLighting, options.photoLightDirection);
    this.setCanonicalView("front", false);
    this.resize();
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);
    }
    this.requestRender();
  }

  /** Derive saved geometry into a caller-owned scene. There is no WebGL context,
   * camera command, event listener, storage access, or graph mutation here. Each
   * call owns independent materials/maps, including when plant IDs repeat. */
  static createDisplayGroup(graphs: Iterable<PlantGraph>, options: Pick<ThreeStudioOptions,
    "vesselProfile" | "vesselAppearance" | "botanicalTones"> & { stemFibers?: boolean } = {}) {
    const builder = new ThreeStudio(null, { ...options, photography: true });
    const group = new THREE.Group();
    group.name = "kept-arrangement";
    try {
      builder.setStemFibers(options.stemFibers ?? false);
      builder.setGraphs(graphs);
      // Hidden affordances and invisible hit proxies stay with their builder for
      // disposal, but never participate in display bounds or ray selection.
      for (const plant of builder.plants.values()) {
        for (const branch of plant.branches.values()) branch.hit.visible = false;
        for (const organ of plant.organs.values()) organ.hit.visible = false;
      }
      const decoration = new Set<THREE.Object3D>([builder.pendingRoot,
        builder.baseHandle.group, builder.bendHandle.group, builder.touchCue,
        builder.cutCollar, builder.kenzanGlow]);
      for (const child of [...builder.scene.children]) if (!decoration.has(child)) group.add(child);
      let disposed = false;
      return { group, dispose() {
        if (disposed) return;
        disposed = true;
        group.removeFromParent();
        builder.scene.add(group);
        builder.dispose();
        group.clear();
      } };
    } catch (error) {
      // Some successfully derived children may already have moved into group.
      builder.scene.add(group); builder.dispose(); throw error;
    }
  }

  private buildStudio() {
    const profile = this.options.vesselProfile ?? ORIGINAL_VESSEL;
    this.scene.background = new THREE.Color(0xeee9dd);
    this.scene.fog = new THREE.Fog(0xeee9dd, 13, 27);

    if (this.canvas) {
      const hemisphere = new THREE.HemisphereLight(0xfffaec, 0x657064, 1.95);
      this.scene.add(hemisphere);
      // A steep, slightly frontal key keeps stem shadows short enough to land on
      // the water and vessel rather than as a second silhouette on the floor.
      const key = new THREE.DirectionalLight(0xfff3d8, 3.0);
      key.position.set(-3.2, 12.5, 4.4);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -6;
      key.shadow.camera.right = 6;
      key.shadow.camera.top = 6;
      key.shadow.camera.bottom = -6;
      key.shadow.camera.near = 4;
      key.shadow.camera.far = 24;
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
      this.scene.add(key);

      const fill = new THREE.DirectionalLight(0xcddce0, 0.8);
      fill.position.set(6, 4, -5);
      this.scene.add(fill);
      this.photoLightRig = { hemisphere, key, fill };

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(20, 96),
        new THREE.MeshStandardMaterial({ color: 0xe3dccf, roughness: 1 }),
      );
      floor.name = "studio-floor";
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.02;
      floor.receiveShadow = true;
      this.scene.add(floor);
    }

    for (const part of vesselParts(profile)) {
      const vessel = new THREE.Mesh(
        createVesselGeometry(),
        new THREE.MeshPhysicalMaterial({ color: 0xbcb09b, roughness: 0.38, clearcoat: 0.65 }),
      );
      vessel.scale.set(part.scaleX, 1, part.scaleZ);
      vessel.position.set(part.x, 0, part.z);
      vessel.name = `vessel:${part.partId}`;
      vessel.castShadow = true;
      vessel.receiveShadow = true;
      this.scene.add(vessel);

      // The water fills the basin to just below the lip and covers the kenzan
      // top, so stems are read from the waterline. Graph insertion height is unchanged.
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(innerWallRadiusAt(WATER_Y), 96),
        new THREE.MeshPhysicalMaterial({
          color: 0x2f5d60,
          opacity: 0.84,
          transparent: true,
          depthWrite: false,
          roughness: 0.12,
          clearcoat: 1,
          clearcoatRoughness: 0.08,
        }),
      );
      water.scale.set(part.scaleX, part.scaleZ, 1);
      water.name = `vessel-water:${part.partId}`;
      applyWaterFresnel(water.material);
      water.rotation.x = -Math.PI / 2;
      water.position.set(part.x, WATER_Y, part.z);
      water.receiveShadow = true;
      water.renderOrder = 1;
      this.scene.add(water);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(2.48, 0.035, 10, 72),
        new THREE.MeshStandardMaterial({ color: 0xd2c7b3, roughness: 0.35 }),
      );
      rim.scale.set(part.scaleX, part.scaleZ, 1);
      rim.name = `vessel-rim:${part.partId}`;
      rim.rotation.x = Math.PI / 2;
      rim.position.set(part.x, 0.635, part.z);
      this.scene.add(rim);

      (this.vesselSurfaces ??= []).push({ body: vessel.material, rim: rim.material });
      const front = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.24, 3),
        new THREE.MeshStandardMaterial({ color: 0x9e5844, roughness: 0.8 }),
      );
      front.visible = !this.options.photography;
      front.rotation.x = Math.PI / 2;
      front.position.set(part.x, 0.48, part.z + 2.57 * part.scaleZ);
      this.scene.add(front);
    }
    this.setVesselAppearance(this.options.vesselAppearance ?? DEFAULT_VESSEL_APPEARANCE);

    // A quiet, submerged pin frog: matte and low, seen through the water as
    // the seating field rather than as the darkest object in the composition.
    // With the planting cue, the dark cylinder stops at the accepted ellipse
    // and the wider annulus is a stone rim, so the plate does not read as pins.
    const showRim = this.options.placeCue === true;
    const plate = supportPlateRadii(showRim);
    for (const area of profile.areas) {
      const kenzan = new THREE.Mesh(
        new THREE.CylinderGeometry(plate.top, plate.bottom, 0.36, 64),
        new THREE.MeshStandardMaterial({ color: 0x20221f, roughness: 0.9, metalness: 0.1 }),
      );
      kenzan.scale.set(area.rx / PLANTING_BED_RADIUS, 1, area.rz / PLANTING_BED_RADIUS);
      kenzan.position.set(area.x, KENZAN_TOP_Y - 0.18, area.z);
      kenzan.receiveShadow = true;
      if (showRim) kenzan.name = "planting-bed";
      this.scene.add(kenzan);
      if (showRim) {
        const rim = new THREE.Mesh(
          new THREE.RingGeometry(PLANTING_BED_RADIUS, PLANTING_PLATE_TOP_RADIUS, 64),
          new THREE.MeshStandardMaterial({
            color: 0xc4b49a,
            roughness: 0.72,
            metalness: 0.02,
            side: THREE.DoubleSide,
          }),
        );
        rim.name = "planting-rim";
        rim.rotation.x = -Math.PI / 2;
        rim.scale.set(area.rx / PLANTING_BED_RADIUS, area.rz / PLANTING_BED_RADIUS, 1);
        rim.position.set(area.x, KENZAN_TOP_Y + 0.006, area.z);
        rim.renderOrder = 2;
        this.scene.add(rim);
      }
    }

    const pinCoordinates = plantingPins(profile);
    const pinHeight = WATER_Y - 0.018 - KENZAN_TOP_Y;
    const pins = new THREE.InstancedMesh(
      // Open four-sided pins: seen only through water, so caps and facets add nothing.
      new THREE.CylinderGeometry(0.008, 0.012, pinHeight, 4, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x55544d, metalness: 0.35, roughness: 0.55 }),
      pinCoordinates.length,
    );
    const pinMatrix = new THREE.Matrix4();
    pinCoordinates.forEach(([x, z], index) => {
      pinMatrix.makeTranslation(x, KENZAN_TOP_Y + pinHeight / 2, z);
      pins.setMatrixAt(index, pinMatrix);
    });
    pins.instanceMatrix.needsUpdate = true;
    this.scene.add(pins);

    const kenzanGlow = new THREE.Mesh(
      plantingOutline(profile, 0.035),
      new THREE.MeshBasicMaterial({
        color: 0xc47a4c,
        opacity: 0.86,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    // Draw through the water at the actual insertion plane: the centre of this
    // line is the usable boundary, rather than a larger, misleading bowl target.
    const underOutline = new THREE.Mesh(
      plantingOutline(profile, 0.065),
      new THREE.MeshBasicMaterial({ color: 0xfff9e9, transparent: true, opacity: 0.95,
        depthTest: false, depthWrite: false }),
    );
    underOutline.renderOrder = 4;
    kenzanGlow.add(underOutline);
    kenzanGlow.rotation.x = Math.PI / 2;
    kenzanGlow.position.y = KENZAN_Y;
    kenzanGlow.renderOrder = 5;
    kenzanGlow.visible = false;
    this.scene.add(kenzanGlow);
    this.plantingCue = null;
    if (showRim) {
      const cue = new THREE.Mesh(
        plantingOutline(profile, 0.02),
        new THREE.MeshBasicMaterial({
          color: 0xd9c7a4,
          opacity: 0.38,
          transparent: true,
          depthTest: false,
          depthWrite: false,
        }),
      );
      const under = new THREE.Mesh(
        plantingOutline(profile, 0.012),
        new THREE.MeshBasicMaterial({
          color: 0xfff9e9,
          transparent: true,
          opacity: 0.2,
          depthTest: false,
          depthWrite: false,
        }),
      );
      under.renderOrder = 3;
      cue.add(under);
      cue.name = "planting-cue";
      cue.rotation.x = Math.PI / 2;
      cue.position.y = KENZAN_Y;
      cue.renderOrder = 4;
      cue.visible = false;
      this.scene.add(cue);
      this.plantingCue = cue;
    }
    return { kenzanGlow };
  }

  /**
   * Idle Arrange keeps a thin line on the accepted ellipses. Ready makes that
   * line stronger. Off hides it (Step Back, Photograph, and ordinary play).
   * A live drag still uses the separate validity outline.
   */
  setPlantingCue(mode: "off" | "quiet" | "strong") {
    const cue = this.plantingCue;
    if (!cue) return;
    if (mode === "off") {
      cue.visible = false;
    } else {
      const strong = mode === "strong";
      cue.visible = true;
      cue.material.opacity = strong ? 0.94 : 0.38;
      cue.material.color.setHex(strong ? 0xc47a4c : 0xd9c7a4);
      const under = cue.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | undefined;
      if (under?.material && "opacity" in under.material) under.material.opacity = strong ? 0.85 : 0.2;
    }
    this.requestRender();
  }

  /** Presentation-only; callers cancel any active gesture before changing UI settings. */
  setVesselAppearance(choice: VesselAppearanceChoice) {
    const settings = resolveVesselAppearance(choice);
    this.vesselAppearance = settings.choice;
    if (settings.choice.finishId === "stoneware") this.vesselGrain ??= createVesselGrain();
    const finishes = this.vesselFinishTextures ??= new Map();
    if (!finishes.has(settings.choice.finishId)) {
      const textures = createVesselFinishTextures(settings.choice.finishId);
      if (textures) finishes.set(settings.choice.finishId, textures);
    }
    for (const surface of this.vesselSurfaces ?? []) applyVesselAppearance(surface.body, surface.rim, settings.choice, this.vesselGrain, finishes.get(settings.choice.finishId));
    this.requestRender();
  }

  getVesselPresentation() {
    return resolveVesselPresentation(this.options.vesselProfile ?? ORIGINAL_VESSEL, this.vesselAppearance ?? DEFAULT_VESSEL_APPEARANCE);
  }

  private buildBaseHandle(): HandleVisual {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.31, 0.028, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xc47a49, depthTest: false, transparent: true, opacity: 0.9 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.renderOrder = 8;
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 0.18, 32),
      invisibleHitMaterial(this.options.debugHitTargets, 0x3a87bc),
    );
    hit.userData.handleKind = "base";
    group.add(ring, hit);
    group.visible = false;
    return { group, hit };
  }

  private buildBendHandle(): HandleVisual {
    const group = new THREE.Group();
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xf5efdf, depthTest: false }),
    );
    bead.name = "bend-bead";
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.018, 7, 40),
      new THREE.MeshBasicMaterial({ color: 0x7d6a54, depthTest: false, transparent: true, opacity: 0.78 }),
    );
    halo.name = "bend-halo";
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 14, 10),
      invisibleHitMaterial(this.options.debugHitTargets, 0xc08f3d),
    );
    hit.userData.handleKind = "bend";
    group.add(bead, halo, hit);
    group.visible = false;
    group.renderOrder = 9;
    return { group, hit };
  }

  private buildTouchCue() {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 14, 10),
      new THREE.MeshBasicMaterial({
        color: 0xf4ead4,
        transparent: true,
        opacity: 0.78,
        depthTest: false,
      }),
    );
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.13, 0.19, 32),
      new THREE.MeshBasicMaterial({
        color: 0x88745d,
        transparent: true,
        opacity: 0.46,
        depthTest: false,
        side: THREE.DoubleSide,
      }),
    );
    group.add(core, halo);
    group.visible = false;
    group.renderOrder = 10;
    return group;
  }

  private buildCutCollar() {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.025, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xa76a0a, depthTest: false }),
    );
    collar.visible = false;
    collar.renderOrder = 11;
    // A pale under-ring keeps the cut station legible without hue recognition.
    const underRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.045, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xfff9e9, depthTest: false }),
    );
    underRing.renderOrder = 10;
    collar.add(underRing);
    return collar;
  }

  private botanicalAppearance(generatorVersion: string) {
    return resolveBotanicalAppearance(generatorVersion, getMaterialAppearance(generatorVersion), this.botanicalTones);
  }

  /** Reuse material/geometry identities; no graph rebuild, re-seeding or proxy changes. */
  setBotanicalTones(value?: BotanicalTones) {
    this.botanicalTones = validateBotanicalTones(value);
    const visuals = [...this.plants.values(), ...(this.pendingPlant ? [this.pendingPlant] : [])];
    for (const visual of visuals) {
      const appearance = this.botanicalAppearance(visual.graph.generatorVersion);
      for (const [id, branch] of visual.branches) {
        const kind = visual.graph.branches.get(id)!.kind;
        if (branch.bark) branch.bark.value = barkMode(visual.graph, this.botanicalTones);
        branch.mesh.material.color.setHex(appearance.branchColors[kind]);
        branch.doomed.material.color.setHex(appearance.branchColors[kind]);
        if (branch.blade) {
          branch.blade.mesh.material.color.setHex(appearance.leaf.color);
          branch.blade.doomed.material.color.setHex(appearance.leaf.color);
        }
      }
      for (const organ of visual.organs.values()) organ.applyTone(appearance);
    }
    this.requestRender();
  }

  private createBranchVisual(graph: PlantGraph, branch: Branch, pending: boolean, legacyLength?: number): BranchVisual {
    const appearance = this.botanicalAppearance(graph.generatorVersion);
    const material = new THREE.MeshStandardMaterial({
      color: appearance.branchColors[branch.kind],
      vertexColors: true,
      roughness: appearance.stemRoughness,
      transparent: pending,
      opacity: pending ? 0.44 : 1,
      depthWrite: !pending,
    });
    const bark = isBarkBranch(graph, branch) || graph.generatorVersion === "bare-branch-v1"
      || (this.naturalSurfaces() && isTimber(graph, branch))
      ? { value: barkMode(graph, this.botanicalTones) } : undefined;
    if (["trunk", "lateral", "twig"].includes(branch.kind)) {
      (this.fiberSetters ??= new WeakMap()).set(material, installStemSurface(material, this.stemFibers, Boolean(bark) || isGreenStem(graph.generatorVersion)));
    }
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.castShadow = !pending;
    mesh.receiveShadow = !pending;
    mesh.userData = { plantId: graph.id, branchId: branch.id };

    const hitRadius = Math.max(
      branch.radius * 2.8,
      branch.kind === "trunk" ? 0.22 : 0.16,
    );
    const hit = new THREE.Mesh(
      new THREE.BufferGeometry(),
      invisibleHitMaterial(this.options.debugHitTargets),
    );
    hit.userData = { plantId: graph.id, branchId: branch.id, targetKind: "branch" };
    updateTubeGeometry(hit.geometry, branch.points, hitRadius, branch.referenceNormal);

    const selection = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({
        color: 0xf1bd7e,
        opacity: 0.76,
        transparent: true,
        depthTest: false,
      }),
    );
    selection.visible = false;
    selection.renderOrder = 7;

    const doomed = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshStandardMaterial({
        color: appearance.branchColors[branch.kind],
        vertexColors: true,
        roughness: appearance.stemRoughness,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
      }),
    );
    doomed.visible = false;
    doomed.renderOrder = 3;
    if (bark) {
      const length = graph.specimen?.lengths[branch.id] ?? legacyLength ?? branch.activeLength;
      for (const surface of [material, doomed.material]) {
        dressBark(surface, botanicalSeed(branch.id, graph.seed), branch.radius, length, bark, oldCut(graph, branch), !!pineLeader(graph, branch));
      }
    }

    if (isGreenStem(graph.generatorVersion)) {
      for (const surface of [material, doomed.material]) {
        dressGreenStem(surface, botanicalSeed(branch.id, graph.seed), branch.radius,
          graph.specimen!.lengths[branch.id], graph.generatorVersion);
      }
    }
    let blade: BroadBladeVisual | undefined;
    if (isBroadBlade(graph, branch)) {
      const bladeMaterial = new THREE.MeshStandardMaterial({
        color: appearance.leaf.color, roughness: appearance.leaf.roughness,
        side: THREE.DoubleSide, vertexColors: true,
        transparent: pending, opacity: pending ? 0.44 : 1, depthWrite: !pending,
      });
      const bladeMesh = new THREE.Mesh(new THREE.BufferGeometry(), bladeMaterial);
      bladeMesh.castShadow = !pending;
      bladeMesh.receiveShadow = !pending;
      bladeMesh.userData = { plantId: graph.id, branchId: branch.id, targetKind: "branch", broadBlade: true };
      const removedMaterial = bladeMaterial.clone();
      removedMaterial.transparent = true;
      removedMaterial.opacity = 0.15;
      removedMaterial.depthWrite = false;
      const removedMesh = new THREE.Mesh(new THREE.BufferGeometry(), removedMaterial);
      removedMesh.userData = { ...bladeMesh.userData };
      removedMesh.renderOrder = 3;
      removedMesh.visible = false;
      blade = { mesh: bladeMesh, doomed: removedMesh };
    }
    return { mesh, hit, selection, doomed, blade, bark, geometrySignature: "", mainSignature: "" };
  }

  private naturalSurfaces(): boolean {
    return (this.options?.surfaceDraw ?? ACCEPTED_SURFACE_DRAW) === "natural";
  }

  private createOrganVisual(graph: PlantGraph, organ: Organ, pending: boolean): OrganVisual {
    const appearance = this.botanicalAppearance(graph.generatorVersion);
    const group = new THREE.Group();
    const seed = botanicalSeed(organ.id, graph.seed);
    const bodyMaterials: THREE.MeshStandardMaterial[] = [];
    const toneUpdates: Array<(appearance: BotanicalAppearance) => void> = [];
    const bodyMaterial = (color: number, roughness = 0.76, vertexColors = false, role?: (appearance: BotanicalAppearance) => number) => {
      const material = new THREE.MeshStandardMaterial({
        color,
        roughness,
        vertexColors,
        transparent: pending,
        opacity: pending ? 0.44 : 1,
        depthWrite: !pending,
        side: THREE.DoubleSide,
      });
      bodyMaterials.push(material);
      if (role) toneUpdates.push(next => material.color.setHex(role(next)));
      return material;
    };

    let hitRadius: number;
    let exactHitGeometry: THREE.BufferGeometry | undefined;
    const surface = graph.generatorVersion === LEAFY_V2 ? leafyBlade(seed, organ.scale)
      : graph.generatorVersion === FERN_V3 ? fernFeather(seed, organ.scale)
      : graph.generatorVersion === SILVER_V2 ? silverPaper(seed) : undefined;
    if (surface) {
      const paper = organ.kind === "seedpod";
      const color = (a: BotanicalAppearance) => paper ? a.seedpod!.color : a.leaf.color;
      const edge = (a: BotanicalAppearance) => paper ? a.seedpod!.rimColor : a.leaf.veinColor;
      const blade = bodyMaterial(color(appearance),
        paper ? appearance.seedpod!.roughness : appearance.leaf.roughness, true, color);
      surface.dress?.(blade);
      const body = new THREE.Mesh(surface.body, blade);
      const detail = new THREE.Mesh(surface.detail, bodyMaterial(edge(appearance), .8, true, edge));
      body.castShadow = detail.castShadow = !pending;
      group.add(body, detail);
      // One exact picking surface per stalk. Water between divided leaflets
      // remains reachable, and gaps stay open in a Scrapbook cutout.
      exactHitGeometry = mergeGeometries([surface.body, surface.detail])!;
      hitRadius = 0;
    } else if (organ.kind === "leaf" && appearance.leaf.form !== "needle-tuft") {
      const draw: LeafDrawOptions = {
        pinnate: this.options.pinnateDraw,
        fanLeaf: graph.generatorVersion === "foliage-fan-v1"
          ? (this.options.fanLeafDraw ?? appearance.leaf.profile)
          : undefined,
      };
      const leaf = new THREE.Mesh(
        createLeafGeometry(seed, appearance.leaf.form, draw),
        bodyMaterial(appearance.leaf.color, appearance.leaf.roughness, true, next => next.leaf.color),
      );
      leaf.castShadow = !pending;
      // Violet carries the same divided blade at a smaller scale; Starry's
      // foliage keeps its existing surface. The petioles do not move.
      const natural = this.naturalSurfaces();
      const relief = natural && graph.generatorVersion === "lobed-leaf-v1" ? 1
        : natural && graph.generatorVersion === "violet-sprig-v1" ? .55 : 0;
      const sourceVeins = relief ? undefined : createLeafVeinGeometry(seed, appearance.leaf.form, draw);
      // Sphere-acquired leaves keep every curl inside their proxy; exact
      // leaves are copied for picking only after the last surface edit.
      if (natural) naturalizeLeaf(sourceVeins ? [leaf.geometry, sourceVeins] : [leaf.geometry], seed, appearance.leaf.form,
        appearance.leaf.surfacePicking ? undefined
          : { center: new THREE.Vector3(0, appearance.leaf.hitCenterY, 0), radius: appearance.leaf.hitRadius });
      if (relief) cupPalmateLobes(leaf.geometry, seed, relief);
      const fitted = relief ? seatedPalmateVeins(leaf.geometry, seed) : undefined;
      const vein = new THREE.Mesh(fitted?.front ?? sourceVeins!, bodyMaterial(appearance.leaf.veinColor, 0.8, true, next => next.leaf.veinColor));
      group.add(leaf, vein);
      let reverseVein: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
      if (appearance.leaf.form === "lobed") {
        const updateReverse = installLobedLeafReverse(leaf.material, appearance.leaf.color);
        toneUpdates.push(next => updateReverse(next.leaf.color));
        // Opposite culling keeps raised veins on their own face, including while
        // the leaf is translucent for a pending placement or doomed prune.
        vein.material.side = THREE.FrontSide;
        reverseVein = new THREE.Mesh(fitted?.reverse ?? createLobedLeafReverseVeinGeometry(seed, leaf.geometry),
          bodyMaterial(lobedLeafReverseVeinColor(appearance.leaf.color, appearance.leaf.veinColor), 0.9, true,
            next => lobedLeafReverseVeinColor(next.leaf.color, next.leaf.veinColor)));
        reverseVein.material.side = THREE.BackSide;
        group.add(reverseVein);
      }
      if (appearance.leaf.surfacePicking) {
        // A separate owned copy of the actual lamina and its fine veins. Empty
        // lobe notches are empty for acquisition as well as for rendering.
        exactHitGeometry = mergeGeometries([leaf.geometry, vein.geometry, ...(reverseVein ? [reverseVein.geometry] : [])])!;
      }
      hitRadius = appearance.leaf.hitRadius;
    } else if (organ.kind === "leaf") {
      const brush = new THREE.Mesh(createWhitePineTuftGeometry(seed),
        bodyMaterial(appearance.leaf.color, appearance.leaf.roughness, true, next => next.leaf.color));
      brush.castShadow = !pending;
      group.add(brush);
      // The gaps between needles stay empty; every real hit goes to the
      // supporting shoot and whole pad, with no separately editable needles.
      exactHitGeometry = brush.geometry.clone();
      hitRadius = 0;
    } else if (organ.kind === "bloom") {
      const firstBloomChild = group.children.length;
      const bloom = appearance.bloom;
      const originalBloom = getMaterialAppearance(graph.generatorVersion).bloom;
      const bellPalette = bloom.form === "bell" && originalBloom.collarColor !== undefined
        ? { petal: originalBloom.color, collar: originalBloom.collarColor } : undefined;
      const petalMaterial = bodyMaterial(bellPalette ? 0xffffff : bloom.color, bloom.roughness, true, next => bellPalette ? 0xffffff : next.bloom.color);
      if (bloom.form === "starry-head") {
        const head = new THREE.Mesh(createStarryHeadGeometry(seed), petalMaterial);
        head.castShadow = !pending;
        group.add(head);
        const calyx = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6),
          bodyMaterial(appearance.branchColors.pedicel, 0.88, false, next => next.branchColors.pedicel));
        calyx.scale.z = 0.45;
        calyx.position.z = -0.015;
        group.add(calyx);
      } else if (bloom.form === "lantern") {
        const lantern = new THREE.Mesh(createLanternBellGeometry(seed), petalMaterial);
        lantern.castShadow = !pending;
        group.add(lantern);
        const calyx = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 6),
          bodyMaterial(appearance.branchColors.pedicel, 0.86, false, next => next.branchColors.pedicel));
        calyx.scale.set(1.15, 0.55, 1.15);
        calyx.position.y = 0.016;
        group.add(calyx);
      } else if (bloom.form === "violet-floret" || bloom.form === "indigo-floret") {
        const violet = bloom.form === "violet-floret";
        const corolla = new THREE.Mesh(violet ? createVioletFloretGeometry(seed) : createIndigoFloretGeometry(seed), petalMaterial);
        corolla.castShadow = !pending;
        group.add(corolla);
        const calyx = new THREE.Mesh(violet ? createClaspingCalyx(seed, "violet") : new THREE.SphereGeometry(.057, 8, 6),
          bodyMaterial(appearance.branchColors.pedicel, 0.88, violet, next => next.branchColors.pedicel));
        if (!violet) { calyx.scale.y = 1.4; calyx.position.y = -.018; }
        group.add(calyx);
        if (violet) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.039, 8, 6), bodyMaterial(0xd8bf7f, 0.83));
          eye.scale.z = 0.45;
          eye.position.z = 0.032;
          group.add(eye);
        }
      } else if (bloom.form === "bell") {
        // One shell. Its mouth follows local +Y, the supporting tangent.
        // Cupped, open-face, and tufted blooms keep the radial path below.
        const bell = new THREE.Mesh(createBellGeometry(seed, bellPalette), petalMaterial);
        if (bellPalette) {
          const update = createBellToneUpdater(bell.geometry, bellPalette);
          toneUpdates.push(next => update(next.bloom.color));
          update(bloom.color);
        }
        bell.castShadow = !pending;
        group.add(bell);
      } else {
        const profile = bloomSurfaceProfile(bloom.form);
        const authored = bloom.form === "compact-cup" || bloom.form === "spray-cup";
        if (bloom.form === "compact-cup" || bloom.form === "spray-cup") {
          const petals = new THREE.Mesh(createAuthoredFlowerCorollaGeometry(seed, bloom.form), petalMaterial);
          petals.castShadow = !pending;
          group.add(petals);
        } else if (bloom.form === "open-cup") {
          const petals = new THREE.Mesh(createOpenCupCorollaGeometry(seed), petalMaterial);
          petals.castShadow = !pending;
          group.add(petals);
        } else if (bloom.form === "tufted") {
          // One instanced tuft, still owned by this organ and its supporting branch.
          const petals = new THREE.InstancedMesh(
            createBloomPetalGeometry(seed, bloom.form),
            petalMaterial,
            profile.petalCount,
          );
          const petalMatrix = new THREE.Matrix4();
          const petalQuaternion = new THREE.Quaternion();
          const tiltQuaternion = new THREE.Quaternion();
          for (let index = 0; index < profile.petalCount; index += 1) {
            const pose = tuftInstancePose(seed, index, profile.petalCount, bloom.tuftScatter);
            petalQuaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), pose.azimuth);
            tiltQuaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), pose.tilt);
            petalQuaternion.multiply(tiltQuaternion);
            petalMatrix.compose(
              new THREE.Vector3(),
              petalQuaternion,
              new THREE.Vector3(pose.scale, pose.scale, pose.scale),
            );
            petals.setMatrixAt(index, petalMatrix);
          }
          petals.instanceMatrix.needsUpdate = true;
          petals.castShadow = !pending;
          group.add(petals);
        } else {
          for (let index = 0; index < profile.petalCount; index += 1) {
            const angle = (index / profile.petalCount) * Math.PI * 2;
            const petal = new THREE.Mesh(
              createBloomPetalGeometry(botanicalSeed(`${organ.id}:petal-${index}`, seed), bloom.form),
              petalMaterial,
            );
            petal.rotation.z = angle;
            petal.castShadow = !pending;
            group.add(petal);
          }
        }
        group.add(new THREE.Mesh(
          bloom.form === "compact-cup" || bloom.form === "spray-cup"
            ? createAuthoredFlowerCalyxGeometry(seed, bloom.form)
            : bloom.form === "open-cup" ? createOpenCupCalyxGeometry(seed)
            : bloom.form === "cupped" ? createClaspingCalyx(seed, "flowering") : createCalyxGeometry(seed, bloom.form),
          bodyMaterial(0x57734d, 0.82, !authored && bloom.form !== "open-cup"),
        ));
        const center = new THREE.Mesh(
          new THREE.SphereGeometry(profile.centerRadius, 12, 8),
          bodyMaterial(profile.centerColor, 0.78),
        );
        center.scale.z = profile.centerScaleZ;
        center.position.z = profile.centerZ;
        group.add(center);
        if (bloom.form === "open-cup") {
          group.add(new THREE.Mesh(createOpenCupFilamentGeometry(), bodyMaterial(0xc49b56, 0.82)));
        }
        const loose = bloom.form === "spray-cup" || bloom.form === "cupped"
          ? blossomStamens(seed, profile.antherCount, profile.antherRing, profile.antherZ) : undefined;
        if (loose) {
          group.add(new THREE.Mesh(createBlossomFilaments(loose), bodyMaterial(0xb79a63, 0.84)));
        } else if (authored) {
          group.add(new THREE.Mesh(createAuthoredFlowerFilamentGeometry(), bodyMaterial(0xc4aa68, 0.84)));
        }
        // One instanced mesh adds a quiet ring of anthers, owned by this bloom.
        const anthers = new THREE.InstancedMesh(
          new THREE.SphereGeometry(profile.antherRadius, 6, 4), bodyMaterial(loose ? 0xcaa565 : 0xe0bd72, 0.8), profile.antherCount,
        );
        const antherMatrix = new THREE.Matrix4();
        for (let index = 0; index < profile.antherCount; index += 1) {
          const angle = (index / profile.antherCount) * Math.PI * 2;
          if (loose) {
            const stamen = loose[index];
            antherMatrix.makeRotationZ(stamen.angle + Math.PI / 2);
            antherMatrix.scale(new THREE.Vector3(.64, 1.12, .71).multiplyScalar(stamen.size));
            antherMatrix.setPosition(stamen.tip);
          } else antherMatrix.makeTranslation(
            Math.cos(angle) * profile.antherRing,
            Math.sin(angle) * profile.antherRing,
            profile.antherZ,
          );
          anthers.setMatrixAt(index, antherMatrix);
        }
        anthers.instanceMatrix.needsUpdate = true;
        group.add(anthers);
      }
      if (this.naturalSurfaces() && bloom.form !== "bell") {
        // Repeated heads differ a little in colour. Bells keep their exact
        // natural buffer for tone reset; shapes and acquisition are untouched.
        for (const child of group.children.slice(firstBloomChild)) {
          if (child instanceof THREE.Mesh && (child.material as THREE.MeshStandardMaterial).vertexColors) tintBloom(child.geometry, seed);
        }
      }
      hitRadius = bloom.hitRadius;
    } else if (organ.kind === "seedpod") {
      const pod = appearance.seedpod;
      if (!pod) throw new Error(`Missing seedpod appearance: ${graph.generatorVersion}`);
      const membrane = new THREE.Mesh(createSeedDiscGeometry(seed),
        bodyMaterial(pod.color, pod.roughness, true, next => next.seedpod!.color));
      const rim = new THREE.Mesh(createSeedDiscRimGeometry(seed),
        bodyMaterial(pod.rimColor, .96, true, next => next.seedpod!.rimColor));
      membrane.castShadow = !pending; rim.castShadow = !pending;
      if (this.naturalSurfaces()) {
        naturalizeSeedDisc([membrane.geometry, rim.geometry], seed);
        // A dry septum is satin, not chalk: a soft sheen lets its twist read.
        membrane.material.roughness = Math.min(pod.roughness, 0.62);
      }
      group.add(membrane, rim);
      // Exact surface copy, including the thin edge. Empty corners stay empty;
      // both sides route to this disc's own supporting stalk, never a flower.
      exactHitGeometry = mergeGeometries([membrane.geometry, rim.geometry])!;
      hitRadius = 0;
    } else if (organ.kind === "berry" && graph.generatorVersion === BERRY_V2) {
      const berry = appearance.berry!;
      const {skin,tissue,ripe} = berryFruit(seed,berry.radius);
      const ripeSkin = bodyMaterial(berry.color,berry.roughness,true,next=>next.berry!.color);
      dressFruit(ripeSkin,seed,ripe);
      const fruit = new THREE.Mesh(skin,ripeSkin);
      const caps = new THREE.Mesh(tissue,bodyMaterial(0xffffff,.83,true));
      fruit.position.y = caps.position.y = berry.centerY;
      fruit.castShadow = caps.castShadow = !pending;
      group.add(fruit,caps);
      hitRadius = berry.hitRadius;
    } else if (organ.kind === "berry") {
      const berry = appearance.berry;
      if (!berry) throw new Error(`Missing berry appearance: ${graph.generatorVersion}`);
      const fruit = new THREE.Mesh(
        createBerryGeometry(seed, berry.radius),
        bodyMaterial(berry.color, berry.roughness, true, next => next.berry!.color),
      );
      fruit.position.y = berry.centerY;
      if (this.naturalSurfaces()) {
        const size = 0.9 + 0.2 * ((botanicalSeed(`${organ.id}:size`, graph.seed) % 1000) / 1000);
        fruit.scale.set(size, size * 0.96, size);
      }
      fruit.castShadow = !pending;
      group.add(fruit);
      hitRadius = berry.hitRadius;
    } else if (appearance.bud?.form === "furled-leaf") {
      // A leaf that has not opened: it follows the leaf colour role, and only
      // its own rolled surface acquires its supporting stalk.
      const furl = new THREE.Mesh(createParasolFurlGeometry(seed),
        bodyMaterial(appearance.leaf.color, appearance.bud.roughness, true, next => next.leaf.color));
      furl.castShadow = !pending;
      group.add(furl);
      exactHitGeometry = furl.geometry.clone();
      hitRadius = 0;
    } else {
      const bud = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 13, 9),
        bodyMaterial(appearance.budColor, 0.76, false, next => next.budColor),
      );
      bud.scale.set(0.85, 1.3, 0.85);
      bud.position.y = 0.05;
      bud.castShadow = !pending;
      group.add(bud);
      hitRadius = 0.28;
    }

    const hit = new THREE.Mesh(
      exactHitGeometry ?? new THREE.SphereGeometry(hitRadius, 10, 8),
      invisibleHitMaterial(this.options.debugHitTargets, 0xa96ab3),
    );
    if (organ.kind === "leaf" && !exactHitGeometry) hit.position.y = appearance.leaf.hitCenterY;
    else if (organ.kind === "bloom" && appearance.bloom.hitCenterY) {
      hit.position.y = appearance.bloom.hitCenterY;
    } else if (organ.kind === "berry" && appearance.berry) {
      hit.position.y = appearance.berry.centerY;
    }
    hit.userData = {
      plantId: graph.id,
      branchId: organ.branchId,
      organId: organ.id,
      targetKind: "organ",
    };
    group.add(hit);
    return { group, hit, bodyMaterials, applyTone: next => toneUpdates.forEach(update => update(next)) };
  }

  private createPlantVisual(graph: PlantGraph, pending: boolean) {
    const visual: PlantVisual = {
      graph,
      group: new THREE.Group(),
      branches: new Map(),
      organs: new Map(),
      pending,
    };
    visual.group.name = pending ? `pending:${graph.id}` : `plant:${graph.id}`;
    (pending ? this.pendingRoot : this.botanicalRoot).add(visual.group);
    this.syncPlantVisual(visual);
    return visual;
  }

  private previewForPlant(plantId: string) {
    return this.cutPreview?.plantId === plantId ? this.cutPreview.plan : null;
  }

  private syncPlantVisual(visual: PlantVisual, _hints: GraphUpdateHints = {}) {
    const { graph, pending } = visual;
    const plan = pending ? null : this.previewForPlant(graph.id);
    const removedBranches = new Set(plan?.removedBranchIds ?? []);
    const removedOrgans = new Set(plan?.removedOrganIds ?? []);
    // Built lazily: only when some branch's tube actually needs a rebuild.
    let shapes: ReturnType<typeof stemShapes> | undefined;

    for (const [branchId, branch] of graph.branches) {
      let branchVisual = visual.branches.get(branchId);
      if (!branchVisual) {
        const legacyLength = graph.generatorVersion === "bare-branch-v1" || (this.naturalSurfaces() && isTimber(graph, branch))
          ? (shapes ??= stemShapes(graph)).get(branch.id)?.stockLength : undefined;
        branchVisual = this.createBranchVisual(graph, branch, pending, legacyLength);
        visual.branches.set(branchId, branchVisual);
        visual.group.add(
          branchVisual.mesh,
          branchVisual.hit,
          branchVisual.selection,
          branchVisual.doomed,
        );
        if (branchVisual.blade) visual.group.add(branchVisual.blade.mesh, branchVisual.blade.doomed);
      }

      const active = branch.active && branch.points.length >= 2;
      branchVisual.mesh.visible = active;
      branchVisual.hit.visible = active && !pending;
      branchVisual.selection.visible = false;
      branchVisual.doomed.visible = false;
      if (branchVisual.blade) {
        branchVisual.blade.mesh.visible = active;
        branchVisual.blade.doomed.visible = false;
      }
      if (!active) continue;

      const geometrySignature = branchGeometrySignature(branch);
      if (geometrySignature !== branchVisual.geometrySignature) {
        const hitRadius = Math.max(
          branch.radius * 2.8,
          branch.kind === "trunk" ? 0.22 : 0.16,
        );
        updateTubeGeometry(branchVisual.hit.geometry, branch.points, hitRadius, branch.referenceNormal);
        updateLineGeometry(branchVisual.selection.geometry, branch.points);
        branchVisual.geometrySignature = geometrySignature;
      }

      const isCutBranch = Boolean(plan && plan.branchId === branch.id);
      const leader = pineLeader(graph, branch);
      const parentSignature = leader ? branchGeometrySignature(leader) : "";
      const mainSignature = `${parentSignature}|${geometrySignature}|${isCutBranch ? plan!.distance.toPrecision(12) : "full"}`;
      if (mainSignature !== branchVisual.mainSignature) {
        // Stock-coordinate skin: taper and tone never move under bend or prune.
        const shape = this.naturalSurfaces() ? (shapes ??= stemShapes(graph)).get(branch.id) : undefined;
        const updateWood = (geometry: THREE.BufferGeometry, points: typeof branch.points,
          distances: number[], cut: boolean) => {
          const growth = (leader || isBarkBranch(graph, branch)) && shape ? grownWood(graph,branch,shape,distances,cut) : undefined;
          const sides = growth ? WOOD_SIDES : isGreenStem(graph.generatorVersion) ? 14 : 10;
          const skin = growth?.skin ?? (shape && tubeSkin(shape,distances,cut?"cut":"natural"));
          updateTubeGeometry(geometry,growth?.points ?? points,branch.radius,branch.referenceNormal,sides,true,skin);
          if (growth && leader) {
            joinPineShoot(geometry,leader,shapes!.get(leader.id)!,branch,graph.seed,growth.skin.distances,sides);
          }
          if (branchVisual.bark || isGreenStem(graph.generatorVersion)) barkCoords(geometry,skin?.distances ?? distances,cut || shape?.tip === "cut",sides);
        };
        if (isCutBranch) {
          const split = splitBranchAtMaterialDistance(branch, plan!.distance);
          updateWood(branchVisual.mesh.geometry,split.proximal,split.proximalDistances,true);
          if (split.distal.length >= 2) updateWood(branchVisual.doomed.geometry,split.distal,split.distalDistances,false);
        } else {
          updateWood(branchVisual.mesh.geometry,branch.points,pointDistances(branch.restLengths,branch.points.length),false);
          if (!branchVisual.bark && !isGreenStem(graph.generatorVersion)) attachStemSurface(branchVisual.mesh.geometry, branch);
        }
        if (branchVisual.blade) {
          updateBroadBladeGeometry(branchVisual.blade.mesh.geometry, branch, graph.seed,
            0, isCutBranch ? plan!.distance : branch.activeLength, this.naturalSurfaces());
          if (isCutBranch) updateBroadBladeGeometry(branchVisual.blade.doomed.geometry,
            branch, graph.seed, plan!.distance, branch.activeLength, this.naturalSurfaces());
        }
        branchVisual.mainSignature = mainSignature;
      }

      if (pending) {
        const opacity = this.pendingValidity === false ? 0.25 : 0.45;
        setOpacity(branchVisual.mesh.material, opacity);
        branchVisual.mesh.material.emissive.setHex(this.pendingValidity === false ? 0x3a1210 : 0x102116);
      } else {
        const doomed = removedBranches.has(branch.id);
        setOpacity(branchVisual.mesh.material, doomed ? 0.14 : 1);
        branchVisual.mesh.castShadow = !doomed;
        const selected = this.selection?.plantId === graph.id && this.selection.branchId === branch.id;
        branchVisual.mesh.material.emissive.setHex(selected ? 0x171009 : 0x000000);
        branchVisual.doomed.visible = isCutBranch && plan!.distance < branch.activeLength - EPSILON;
      }
      if (branchVisual.blade) {
        const blade = branchVisual.blade;
        setOpacity(blade.mesh.material, branchVisual.mesh.material.opacity);
        blade.mesh.material.emissive.copy(branchVisual.mesh.material.emissive);
        blade.mesh.castShadow = branchVisual.mesh.castShadow;
        blade.doomed.visible = branchVisual.doomed.visible;
      }
    }

    for (const [branchId, branchVisual] of [...visual.branches]) {
      if (graph.branches.has(branchId)) continue;
      visual.group.remove(branchVisual.mesh, branchVisual.hit, branchVisual.selection, branchVisual.doomed);
      disposeObject(branchVisual.mesh);
      disposeObject(branchVisual.hit);
      disposeObject(branchVisual.selection);
      disposeObject(branchVisual.doomed);
      if (branchVisual.blade) {
        visual.group.remove(branchVisual.blade.mesh, branchVisual.blade.doomed);
        disposeObject(branchVisual.blade.mesh);
        disposeObject(branchVisual.blade.doomed);
      }
      visual.branches.delete(branchId);
    }

    for (const [organId, organ] of graph.organs) {
      let organVisual = visual.organs.get(organId);
      if (!organVisual) {
        organVisual = this.createOrganVisual(graph, organ, pending);
        visual.organs.set(organId, organVisual);
        visual.group.add(organVisual.group);
      }

      const branch = graph.branches.get(organ.branchId);
      const active = Boolean(organ.active && branch?.active);
      organVisual.group.visible = active;
      organVisual.hit.visible = active && !pending;
      if (!active || !branch) continue;

      const frame = sampleMaterialFrame(branch, Math.min(organ.distance, branch.activeLength));
      organVisual.group.position.copy(toThree(frame.position));
      const tangent = toThree(frame.tangent).normalize();
      const normal = toThree(frame.normal).normalize();
      const binormal = toThree(frame.binormal).normalize();
      const basis = new THREE.Matrix4().makeBasis(binormal, tangent, normal);
      organVisual.group.quaternion.setFromRotationMatrix(basis);
      organVisual.group.rotateY(organ.spin);
      organVisual.group.scale.setScalar(organ.scale);

      const opacity = pending
        ? this.pendingValidity === false ? 0.25 : 0.45
        : removedOrgans.has(organ.id) ? 0.14 : 1;
      const organDoomed = !pending && removedOrgans.has(organ.id);
      for (const material of organVisual.bodyMaterials) {
        setOpacity(material, opacity);
        material.emissive.setHex(
          pending && this.pendingValidity === false ? 0x351112
            : pending ? 0x0e1f15
              : 0x000000,
        );
      }
      organVisual.group.traverse((object) => {
        if (object instanceof THREE.Mesh && object !== organVisual.hit) {
          object.castShadow = !pending && !organDoomed;
        }
      });
    }

    for (const [organId, organVisual] of [...visual.organs]) {
      if (graph.organs.has(organId)) continue;
      visual.group.remove(organVisual.group);
      disposeObject(organVisual.group);
      visual.organs.delete(organId);
    }

    this.syncWaterline(visual);
    this.updateAffordances();
    this.updateCutCollar();
    this.requestRender();
  }

  /**
   * One meniscus where each active branch meets the water. Derived from the
   * current graph (or live preview) on every sync; it never feeds back.
   */
  private syncWaterline(visual: PlantVisual) {
    this.waterline ??= { marks: new Map(), parts: createWaterlineParts() };
    const { marks, parts } = this.waterline;
    const key = `${visual.pending ? "pending" : "plant"}:${visual.graph.id}`;
    let group = marks.get(key);
    if (!group) {
      group = new THREE.Group();
      group.name = `waterline:${key}`;
      marks.set(key, group);
      (visual.pending ? this.pendingRoot : this.botanicalRoot).add(group);
    }
    const profile = this.options.vesselProfile ?? ORIGINAL_VESSEL;
    const waterRadius = innerWallRadiusAt(WATER_Y);
    const crossings = waterlineCrossings(visual.graph, WATER_Y, point => inVesselWater(point, profile, waterRadius));
    while (group.children.length > crossings.length) group.remove(group.children[group.children.length - 1]);
    while (group.children.length < crossings.length) {
      const mark = new THREE.Group();
      const meniscus = new THREE.Mesh(parts.geometry, parts.meniscus);
      const ripple = new THREE.Mesh(parts.geometry, parts.ripple);
      meniscus.renderOrder = 3;
      ripple.renderOrder = 2;
      mark.add(ripple, meniscus);
      group.add(mark);
    }
    const plan = visual.pending ? null : this.previewForPlant(visual.graph.id);
    const removed = new Set(plan?.removedBranchIds ?? []);
    crossings.forEach((crossing, index) => {
      const mark = group!.children[index] as THREE.Group;
      const [ripple, meniscus] = mark.children as THREE.Mesh[];
      mark.position.set(crossing.point.x, WATER_Y + 0.002, crossing.point.z);
      // A tilted stem cuts the surface in an ellipse stretched along its lean.
      const lean = Math.atan2(crossing.tangent.z, crossing.tangent.x);
      mark.rotation.set(0, -lean, 0);
      const stretch = 1 / Math.max(0.4, Math.abs(crossing.tangent.y));
      const meniscusRadius = crossing.radius + 0.055;
      meniscus.scale.set(meniscusRadius * stretch, 1, meniscusRadius);
      const rippleRadius = crossing.radius + 0.16;
      ripple.scale.set(rippleRadius * stretch, 1, rippleRadius);
      const doomed = removed.has(crossing.branchId)
        || (plan?.branchId === crossing.branchId && crossing.distance > plan.distance);
      mark.visible = visual.pending ? this.pendingValidity !== false : !doomed;
    });
    group.visible = visual.group.visible;
  }

  private removeWaterline(plantId: string, pending: boolean) {
    const key = `${pending ? "pending" : "plant"}:${plantId}`;
    const group = this.waterline?.marks.get(key);
    if (!group) return;
    group.parent?.remove(group);
    this.waterline!.marks.delete(key);
  }

  upsertGraph(graph: PlantGraph, hints: GraphUpdateHints = {}) {
    if (this.shadowWall) this.wallBoundsDirty = true;
    let visual = this.plants.get(graph.id);
    if (visual && !sameCutting(visual.graph, graph)) {
      this.removeGraph(graph.id);
      visual = undefined;
    }
    if (!visual) {
      visual = this.createPlantVisual(graph, false);
      this.plants.set(graph.id, visual);
    } else {
      visual.graph = graph;
      this.syncPlantVisual(visual, hints);
    }
    this.updateAffordances();
    this.requestRender();
    return visual.group;
  }

  setGraphs(graphs: Iterable<PlantGraph>) {
    const retained = new Set<string>();
    for (const graph of graphs) {
      retained.add(graph.id);
      // This batch API consumes read-only presentation graphs: the coordinator
      // replaces an edited graph and retains all unrelated graph references.
      // upsertGraph remains an explicit resync for callers with mutable graphs.
      if (this.plants.get(graph.id)?.graph !== graph) this.upsertGraph(graph);
    }
    for (const plantId of [...this.plants.keys()]) {
      if (!retained.has(plantId)) this.removeGraph(plantId);
    }
  }

  setVerticalFieldOfView(degrees: number) {
    if (!Number.isFinite(degrees) || degrees <= 1 || degrees >= 179) return;
    if (this.baseVerticalFov === degrees) return;
    this.baseVerticalFov = degrees;
    this.updateProjection();
    this.requestRender();
  }

  /** The reference field of view; the stage lens (if any) derives from it. */
  getVerticalFieldOfView() {
    return this.baseVerticalFov;
  }

  /**
   * CSS pixels at the top of the canvas covered by persistent controls. The
   * caller updates it only on viewport/layout changes, never during an edit.
   */
  setStageTopInset(pixels: number) {
    const inset = sanitizeInset(pixels);
    if (Math.abs(inset - this.stageTopInset) < 0.5) return;
    this.stageTopInset = inset;
    this.updateProjection();
    this.requestRender();
  }

  /**
   * True when applying this inset would change the camera projection (field
   * of view, frame, centre shift or zoom limit). The caller must cancel any
   * live gesture before applying such a change. An unchanged measurement, or
   * an inset that stays within the reference share, returns false.
   */
  stageTopInsetChangesProjection(pixels: number) {
    if (!this.options.stageLens) return false;
    const inset = sanitizeInset(pixels);
    if (Math.abs(inset - this.stageTopInset) < 0.5) return false;
    const { width, height } = this.canvasCssSize();
    const next = computeStageLens({
      width, height, topInset: inset, squareFrame: this.options.stageLens === "square",
      baseVerticalFov: this.baseVerticalFov, baseMaxRadius: CAMERA_RADIUS_MAX,
    });
    const current = this.lens;
    if (!current) return true;
    const differs = (a: number, b: number) => Math.abs(a - b) > 1e-9;
    return differs(next.verticalFov, current.verticalFov)
      || differs(next.virtualHeight, current.virtualHeight)
      || differs(next.shift, current.shift)
      || differs(next.maxRadius, current.maxRadius);
  }

  /** The projection pan must use: pixels of the virtual frame and its field of view. */
  getPanProjection() {
    return { viewportHeight: this.lens?.virtualHeight ?? this.canvasCssSize().height, verticalFov: this.camera.fov };
  }

  getCameraRadiusLimits() {
    return { min: CAMERA_RADIUS_MIN, max: this.lens?.maxRadius ?? CAMERA_RADIUS_MAX };
  }

  getStageLens() {
    const size = this.canvasCssSize();
    return {
      enabled: Boolean(this.options.stageLens),
      topInset: this.stageTopInset,
      canvas: size,
      ...(this.lens ?? {
        shift: 0, stageHeight: size.height, zoom: 1, virtualHeight: size.height,
        verticalFov: this.camera.fov, maxRadius: CAMERA_RADIUS_MAX,
      }),
    };
  }

  private canvasCssSize() {
    if (!this.canvas) throw new Error("A display group has no canvas.");
    // Render at layout size even during a temporary CSS transform. Pointer
    // projection still uses the displayed rect when mapping client positions.
    const rect = this.canvas.getBoundingClientRect();
    return {
      width: Math.max(1, Math.round(this.canvas.clientWidth || rect.width || 1)),
      height: Math.max(1, Math.round(this.canvas.clientHeight || rect.height || 1)),
    };
  }

  /** Camera projection from canvas size, reference FOV and (optionally) the stage lens. */
  private updateProjection() {
    const { width, height } = this.canvasCssSize();
    if (!this.options.stageLens) {
      this.lens = null;
      this.camera.clearViewOffset();
      this.camera.fov = this.baseVerticalFov;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      return;
    }
    const lens = computeStageLens({
      width, height, topInset: this.stageTopInset, squareFrame: this.options.stageLens === "square",
      baseVerticalFov: this.baseVerticalFov, baseMaxRadius: CAMERA_RADIUS_MAX,
    });
    this.lens = lens;
    this.camera.fov = lens.verticalFov;
    this.camera.aspect = width / lens.virtualHeight;
    if (lens.shift > 0) this.camera.setViewOffset(width, lens.virtualHeight, 0, 0, width, height);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** Comparison passes 1 so neither arrangement is fit or rescaled to its pane. */
  setBotanicalWorldScale(scale: number) {
    if (this.shadowWall) this.wallBoundsDirty = true;
    if (!Number.isFinite(scale) || scale <= 0) return;
    this.botanicalRoot.scale.setScalar(scale);
    this.requestRender();
  }

  getBotanicalWorldScale() {
    return this.botanicalRoot.scale.x;
  }

  removeGraph(plantId: string) {
    if (this.shadowWall) this.wallBoundsDirty = true;
    const visual = this.plants.get(plantId);
    if (!visual) return;
    this.botanicalRoot.remove(visual.group);
    disposeObject(visual.group);
    this.removeWaterline(plantId, false);
    this.plants.delete(plantId);
    if (this.selection?.plantId === plantId) this.selection = null;
    if (this.cutPreview?.plantId === plantId) this.cutPreview = null;
    this.updateAffordances();
    this.updateCutCollar();
    this.requestRender();
  }

  clearGraphs() {
    for (const plantId of [...this.plants.keys()]) this.removeGraph(plantId);
  }

  setPendingGraph(graph: PlantGraph | null, presentation: PendingPresentation = { valid: null }) {
    this.pendingValidity = presentation.valid;
    if (!graph) {
      if (this.pendingPlant) {
        this.pendingRoot.remove(this.pendingPlant.group);
        disposeObject(this.pendingPlant.group);
        this.removeWaterline(this.pendingPlant.graph.id, true);
      }
      this.pendingPlant = null;
      this.kenzanGlow.visible = false;
      this.requestRender();
      return;
    }

    if (!this.pendingPlant || !sameCutting(this.pendingPlant.graph, graph)) {
      if (this.pendingPlant) {
        this.pendingRoot.remove(this.pendingPlant.group);
        disposeObject(this.pendingPlant.group);
        this.removeWaterline(this.pendingPlant.graph.id, true);
      }
      this.pendingPlant = this.createPlantVisual(graph, true);
    } else {
      this.pendingPlant.graph = graph;
      this.syncPlantVisual(this.pendingPlant);
    }
    this.pendingPlant.group.visible = presentation.visible ?? true;
    this.syncWaterline(this.pendingPlant);
    // The ghost can be hidden while its owner is still over the source rail or
    // above the ground-plane horizon. Its destination must already be visible.
    this.kenzanGlow.visible = true;
    const cueValidity = presentation.visible === false ? null : presentation.valid;
    this.kenzanGlow.material.color.setHex(
      cueValidity === true ? 0x73906d
        : cueValidity === false ? 0xb85f4e
          : 0xc47a4c,
    );
    this.requestRender();
  }

  setInsertionFeedback(active: boolean, valid: boolean | null = null) {
    this.pendingValidity = valid;
    this.kenzanGlow.visible = active;
    this.kenzanGlow.material.color.setHex(
      valid === true ? 0x73906d : valid === false ? 0xb85f4e : 0xc47a4c,
    );
    if (this.pendingPlant) this.syncPlantVisual(this.pendingPlant);
    this.requestRender();
  }

  setSelection(selection: PlantSelection | null) {
    if (this.selection?.plantId === selection?.plantId && this.selection?.branchId === selection?.branchId) return;
    const previous = this.selection;
    this.selection = selection ? { ...selection } : null;
    // Selection only changes one branch's tint and the shared affordances. It
    // does not change tube geometry, organ frames, opacity or water contacts.
    for (const target of [previous, this.selection]) {
      if (!target) continue;
      const branch = this.plants.get(target.plantId)?.branches.get(target.branchId);
      if (!branch) continue;
      const selected = this.selection?.plantId === target.plantId && this.selection.branchId === target.branchId;
      branch.mesh.material.emissive.setHex(selected ? 0x171009 : 0x000000);
      if (branch.blade) branch.blade.mesh.material.emissive.copy(branch.mesh.material.emissive);
    }
    this.updateAffordances();
    this.requestRender();
  }

  getSelection() {
    return this.selection ? { ...this.selection } : null;
  }

  setShapeAffordances(state: ShapeAffordanceState) {
    this.shapeAffordances = {
      ...state,
      touchCueDistance: state.touchCueDistance ?? null,
      showSelection: state.showSelection ?? true,
    };
    this.updateAffordances();
    this.requestRender();
  }

  private selectedBranch() {
    if (!this.selection) return null;
    const plant = this.plants.get(this.selection.plantId);
    const branch = plant?.graph.branches.get(this.selection.branchId);
    return plant && branch?.active ? { plant, branch } : null;
  }

  private updateAffordances() {
    for (const plant of this.plants.values()) {
      for (const branch of plant.branches.values()) branch.selection.visible = false;
    }
    this.baseHandle.group.visible = false;
    this.bendHandle.group.visible = false;
    if (this.outerBendHandle) this.outerBendHandle.group.visible = false;
    this.touchCue.visible = false;
    this.fixedBendDistance = null;

    const selected = this.selectedBranch();
    if (!selected || !this.shapeAffordances.visible) return;
    const branchVisual = selected.plant.branches.get(selected.branch.id);
    if (branchVisual && this.shapeAffordances.showSelection !== false) {
      branchVisual.selection.visible = true;
    }

    if (!this.shapeAffordances.transactionActive) {
      const root = selected.plant.graph.branches.get(selected.plant.graph.rootBranchId);
      if (root?.active) {
        this.baseHandle.group.position.copy(toThree(root.points[0]));
        this.baseHandle.group.visible = true;
      }
      if (this.shapeAffordances.bendVariant === "bead") {
        const requested = this.shapeAffordances.beadStationDistance;
        this.fixedBendDistance = requested === undefined
          ? bendStationAtFraction(selected.branch, 0.54)
          : requested === null
            ? null
            : legalBendStation(selected.branch, requested);
        if (this.fixedBendDistance != null) {
          const sample = sampleBranch(selected.branch, this.fixedBendDistance);
          this.bendHandle.group.position.copy(toThree(sample.position));
          this.bendHandle.group.quaternion.copy(this.camera.quaternion);
          this.bendHandle.group.visible = true;
          this.updateBendCueScale(this.bendHandle);
          const outer = this.shapeAffordances.outerBeadDistance;
          if (outer !== undefined) {
            if (!this.outerBendHandle) {
              this.outerBendHandle = this.buildBendHandle();
              this.scene.add(this.outerBendHandle.group);
            }
            const handle = this.outerBendHandle;
            handle.group.position.copy(toThree(sampleBranch(selected.branch, outer).position));
            handle.group.quaternion.copy(this.camera.quaternion);
            handle.group.visible = true;
            this.updateBendCueScale(handle);
          }
        }
      }
    }

    const touchDistance = this.shapeAffordances.touchCueDistance;
    if (touchDistance != null && this.shapeAffordances.bendVariant === "touch") {
      const legalDistance = legalBendStation(selected.branch, touchDistance);
      if (legalDistance != null) {
        const sample = sampleBranch(selected.branch, legalDistance);
        this.touchCue.position.copy(toThree(sample.position));
        this.touchCue.quaternion.copy(this.camera.quaternion);
        this.touchCue.visible = true;
      }
    }
  }

  /** Inspect the projected centres of the actual visible handles. */
  visibleBendTargets() {
    return [this.bendHandle, this.outerBendHandle].flatMap((handle, index) => {
      if (!handle?.group.visible || !this.selection) return [];
      const p = this.projectPoint(toVec3(handle.group.position));
      return [{ ...this.selection, role: "bend", x: p.clientX, y: p.clientY,
        materialDistance: index ? this.shapeAffordances.outerBeadDistance : this.fixedBendDistance }];
    });
  }

  private updateBendCueScale(handle: HandleVisual) {
    const group = handle.group;
    const bead = group.getObjectByName("bend-bead");
    const halo = group.getObjectByName("bend-halo");
    if (!group.visible || !bead || !halo) return;
    const centre = this.projectPoint(toVec3(group.position));
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const edge = this.projectPoint(toVec3(group.position.clone().addScaledVector(right, 0.105)));
    const radiusPx = Math.hypot(edge.clientX - centre.clientX, edge.clientY - centre.clientY);
    const scale = radiusPx > EPSILON ? Math.max(1, BEND_BEAD_MIN_RADIUS_PX / radiusPx) : 1;
    // Only decoration scales; the hit proxy keeps its original world geometry.
    bead.scale.setScalar(scale);
    halo.scale.setScalar(scale);
  }

  setCutPreview(preview: CutPreviewPresentation | null) {
    const priorPlantId = this.cutPreview?.plantId;
    this.cutPreview = preview;
    const affected = new Set([priorPlantId, preview?.plantId].filter(Boolean) as string[]);
    for (const plantId of affected) {
      const visual = this.plants.get(plantId);
      if (visual) this.syncPlantVisual(visual);
    }
    this.updateCutCollar();
    this.requestRender();
  }

  private updateCutCollar() {
    this.cutCollar.visible = false;
    if (!this.cutPreview) return;
    const visual = this.plants.get(this.cutPreview.plantId);
    const branch = visual?.graph.branches.get(this.cutPreview.plan.branchId);
    if (!branch?.active) return;
    const sample = sampleBranch(branch, this.cutPreview.plan.distance);
    this.cutCollar.position.copy(toThree(sample.position));
    this.cutCollar.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      toThree(sample.tangent).normalize(),
    );
    this.cutCollar.visible = true;
  }

  getView() {
    return this.view;
  }

  setCanonicalView(view: CanonicalView, announce = true) {
    const pose = CANONICAL_CAMERA[view];
    this.camera.position.copy(toThree(pose.position));
    this.cameraTarget.copy(toThree(pose.target));
    this.camera.up.copy(toThree(pose.up));
    this.camera.lookAt(this.cameraTarget);
    this.camera.updateMatrixWorld(true);
    this.view = view;
    this.updateAffordances();
    if (announce) this.options.onViewChange?.(view);
    this.requestRender();
  }

  captureCameraOrbit(): CameraOrbitSnapshot {
    const delta = this.camera.position.clone().sub(this.cameraTarget);
    const spherical = new THREE.Spherical().setFromVector3(delta);
    return {
      target: toVec3(this.cameraTarget),
      position: toVec3(this.camera.position),
      up: toVec3(this.camera.up),
      theta: spherical.theta,
      phi: spherical.phi,
      radius: spherical.radius,
    };
  }

  getCameraPose(): StudioCameraPose {
    return {
      position: toVec3(this.camera.position),
      target: toVec3(this.cameraTarget),
      up: toVec3(this.camera.up),
    };
  }

  applyCameraPose(
    pose: StudioCameraPose,
    view: StudioView = "orbit",
    announce = true,
  ) {
    this.camera.position.copy(toThree(pose.position));
    this.cameraTarget.copy(toThree(pose.target));
    this.camera.up.copy(toThree(pose.up)).normalize();
    this.camera.lookAt(this.cameraTarget);
    this.camera.updateMatrixWorld(true);
    this.view = view;
    this.updateAffordances();
    if (announce) this.options.onViewChange?.(view);
    this.requestRender();
  }

  setCameraPose(
    pose: StudioCameraPose,
    view: StudioView = "orbit",
    announce = true,
  ) {
    this.applyCameraPose(pose, view, announce);
  }

  /** Exact snapshot application for coordinator-owned camera previews/rollback. */
  applyCameraSnapshot(
    snapshot: CameraOrbitSnapshot,
    view: StudioView = "orbit",
    announce = true,
  ) {
    this.applyCameraPose(snapshot, view, announce);
  }

  applyInspectOrbit(
    snapshot: CameraOrbitSnapshot,
    deltaClientX: number,
    deltaClientY: number,
  ) {
    const spherical = new THREE.Spherical(
      snapshot.radius,
      THREE.MathUtils.clamp(snapshot.phi + deltaClientY * 0.0025, CAMERA_PHI_MIN, CAMERA_PHI_MAX),
      snapshot.theta - deltaClientX * 0.006,
    );
    this.cameraTarget.copy(toThree(snapshot.target));
    this.camera.up.set(0, 1, 0);
    this.camera.position.copy(this.cameraTarget).add(new THREE.Vector3().setFromSpherical(spherical));
    this.camera.lookAt(this.cameraTarget);
    this.camera.updateMatrixWorld(true);
    this.view = "orbit";
    this.updateAffordances();
    this.options.onViewChange?.("orbit");
    this.requestRender();
  }

  applyInspectDolly(snapshot: CameraOrbitSnapshot, distanceScale: number) {
    const radius = THREE.MathUtils.clamp(
      snapshot.radius * distanceScale,
      CAMERA_RADIUS_MIN,
      Math.max(this.getCameraRadiusLimits().max, snapshot.radius),
    );
    const direction = toThree(snapshot.position).sub(toThree(snapshot.target));
    if (direction.lengthSq() <= EPSILON) direction.set(0, 0, 1);
    direction.normalize();
    this.cameraTarget.copy(toThree(snapshot.target));
    this.camera.up.copy(toThree(snapshot.up));
    this.camera.position.copy(this.cameraTarget).addScaledVector(direction, radius);
    this.camera.lookAt(this.cameraTarget);
    this.camera.updateMatrixWorld(true);
    this.view = "orbit";
    this.updateAffordances();
    this.options.onViewChange?.("orbit");
    this.requestRender();
  }

  rayFromClient(clientX: number, clientY: number): SpatialRay {
    this.setRaycaster(clientX, clientY);
    return {
      origin: toVec3(this.raycaster.ray.origin),
      direction: toVec3(this.raycaster.ray.direction),
    };
  }

  cameraFacingPlaneThrough(point: Vec3): SpatialPlane {
    const normal = this.camera.getWorldDirection(new THREE.Vector3()).normalize();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, toThree(point));
    return { normal: toVec3(plane.normal), constant: plane.constant };
  }

  kenzanPlane(): SpatialPlane {
    return { normal: { x: 0, y: 1, z: 0 }, constant: -KENZAN_Y };
  }

  intersectClientPlane(clientX: number, clientY: number, plane: SpatialPlane): Vec3 | null {
    this.setRaycaster(clientX, clientY);
    const threePlane = new THREE.Plane(toThree(plane.normal).normalize(), plane.constant);
    const intersection = this.raycaster.ray.intersectPlane(threePlane, new THREE.Vector3());
    return intersection ? toVec3(intersection) : null;
  }

  intersectKenzanPlane(clientX: number, clientY: number): KenzanIntersection | null {
    const point = this.intersectClientPlane(clientX, clientY, this.kenzanPlane());
    if (!point) return null;
    const profile = this.options.vesselProfile ?? ORIGINAL_VESSEL;
    return {
      point,
      clampedPoint: nearestPlantingPoint(point, profile),
      valid: inPlantingArea(point, profile),
    };
  }

  getCameraAxes() {
    this.camera.updateMatrixWorld(true);
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    const forward = this.camera.getWorldDirection(new THREE.Vector3()).normalize();
    return { right: toVec3(right), up: toVec3(up), forward: toVec3(forward) };
  }

  projectPoint(point: Vec3): ProjectedPoint {
    if (!this.canvas) throw new Error("A display group has no canvas.");
    const rect = this.canvas!.getBoundingClientRect();
    const projected = toThree(point).project(this.camera);
    const ray = this.rayFromClient(
      rect.left + (projected.x * 0.5 + 0.5) * rect.width,
      rect.top + (-projected.y * 0.5 + 0.5) * rect.height,
    );
    const delta = toThree(point).sub(toThree(ray.origin));
    return {
      clientX: rect.left + (projected.x * 0.5 + 0.5) * rect.width,
      clientY: rect.top + (-projected.y * 0.5 + 0.5) * rect.height,
      ndcDepth: projected.z,
      rayDepth: delta.dot(toThree(ray.direction)),
      visible: projected.z >= -1 && projected.z <= 1,
    };
  }

  closestProjectedPointOnBranch(
    plantId: string,
    branchId: string,
    clientX: number,
    clientY: number,
  ): ProjectedBranchPoint | null {
    const plant = this.plants.get(plantId);
    const branch = plant?.graph.branches.get(branchId);
    if (!branch) return null;
    const blade = plant?.branches.get(branchId)?.blade;
    if (blade) {
      // While sliding a prune across the same acquired blade, retain exact
      // surface stations even when the pointer is away from its midrib.
      this.setRaycaster(clientX, clientY);
      const hit = this.raycaster.intersectObjects(
        [blade.mesh, blade.doomed].filter(mesh => mesh.visible), false,
      )[0];
      const distance = hit ? broadBladeSurfaceDistance(hit, branch) : null;
      if (distance !== null && hit) return {
        materialDistance: distance, worldPoint: sampleBranch(branch, distance).position,
        screenDistancePx: 0, rayDepth: hit.distance,
      };
    }
    return this.closestProjectedOnBranch(branch, clientX, clientY);
  }

  private closestProjectedOnBranch(
    branch: Branch,
    clientX: number,
    clientY: number,
    acquiredRay?: SpatialRay,
  ): ProjectedBranchPoint {
    const rect = this.canvas!.getBoundingClientRect();
    const touch = new THREE.Vector2(clientX - rect.left, clientY - rect.top);
    const pointerRay = acquiredRay ?? this.rayFromClient(clientX, clientY);
    let best: ProjectedBranchPoint | null = null;
    let cursor = 0;

    for (let index = 0; index < branch.points.length - 1; index += 1) {
      // Matrices are already current for this acquisition. Projecting each
      // endpoint directly avoids a full scene-matrix update per point during
      // the bounded screen-space fallback across a mixed bowl.
      const startPoint = branch.points[index];
      const endPoint = branch.points[index + 1];
      // Retain clip W: a screen-space fraction is not a world/rest-arc
      // fraction when a segment changes depth under a perspective camera.
      const startProjection = new THREE.Vector4(startPoint.x, startPoint.y, startPoint.z, 1)
        .applyMatrix4(this.camera.matrixWorldInverse).applyMatrix4(this.camera.projectionMatrix);
      const endProjection = new THREE.Vector4(endPoint.x, endPoint.y, endPoint.z, 1)
        .applyMatrix4(this.camera.matrixWorldInverse).applyMatrix4(this.camera.projectionMatrix);
      const start = new THREE.Vector2(
        (startProjection.x / startProjection.w * 0.5 + 0.5) * rect.width,
        (-startProjection.y / startProjection.w * 0.5 + 0.5) * rect.height,
      );
      const end = new THREE.Vector2(
        (endProjection.x / endProjection.w * 0.5 + 0.5) * rect.width,
        (-endProjection.y / endProjection.w * 0.5 + 0.5) * rect.height,
      );
      const segment = end.clone().sub(start);
      const screenT = segment.lengthSq() <= EPSILON
        ? 0
        : THREE.MathUtils.clamp(touch.clone().sub(start).dot(segment) / segment.lengthSq(), 0, 1);
      const screenPoint = start.clone().addScaledVector(segment, screenT);
      const weightedW = (1 - screenT) * endProjection.w + screenT * startProjection.w;
      const t = Math.abs(weightedW) <= EPSILON ? screenT
        : THREE.MathUtils.clamp(screenT * startProjection.w / weightedW, 0, 1);
      const worldPoint = toThree(branch.points[index]).lerp(toThree(branch.points[index + 1]), t);
      const rayDepth = worldPoint.clone().sub(toThree(pointerRay.origin)).dot(toThree(pointerRay.direction));
      const candidate: ProjectedBranchPoint = {
        materialDistance: cursor + branch.restLengths[index] * t,
        worldPoint: toVec3(worldPoint),
        screenDistancePx: screenPoint.distanceTo(touch),
        rayDepth,
      };
      if (!best || candidate.screenDistancePx < best.screenDistancePx) best = candidate;
      cursor += branch.restLengths[index];
    }

    return best ?? {
      materialDistance: 0,
      worldPoint: { ...branch.points[0] },
      screenDistancePx: Number.POSITIVE_INFINITY,
      rayDepth: Number.POSITIVE_INFINITY,
    };
  }

  collectHitCandidates(clientX: number, clientY: number): HitCandidate[] {
    this.setRaycaster(clientX, clientY);
    const acquisitionRay = this.raycaster.ray.clone();
    const targets: THREE.Object3D[] = [];
    if (this.baseHandle.group.visible) targets.push(this.baseHandle.hit);
    if (this.bendHandle.group.visible) targets.push(this.bendHandle.hit);
    if (this.outerBendHandle?.group.visible) targets.push(this.outerBendHandle.hit);
    for (const plant of this.plants.values()) {
      for (const branch of plant.graph.branches.values()) {
        if (branch.active) {
          const visual = plant.branches.get(branch.id)!;
          targets.push(visual.hit);
          // Exact visible lamina, no broad proxy around its empty outline.
          if (visual.blade?.mesh.visible) targets.push(visual.blade.mesh);
          if (visual.blade?.doomed.visible) targets.push(visual.blade.doomed);
        }
      }
      for (const organ of plant.graph.organs.values()) {
        const branch = plant.graph.branches.get(organ.branchId);
        if (organ.active && branch?.active) targets.push(plant.organs.get(organ.id)!.hit);
      }
    }

    const candidates = new Map<string, HitCandidate>();
    let directMaterialHit = false;
    const intersections = this.raycaster.intersectObjects(targets, false);
    for (const intersection of intersections) {
      const data = intersection.object.userData as {
        handleKind?: "base" | "bend";
        targetKind?: "branch" | "organ";
        plantId?: string;
        branchId?: string;
        organId?: string;
      };

      if (data.handleKind) {
        const selected = this.selectedBranch();
        if (!selected) continue;
        const outer = this.outerBendHandle && intersection.object === this.outerBendHandle.hit;
        const group = intersection.object.parent!; // Each proxy is a direct child of its handle.
        const projected = this.projectPoint(toVec3(group.position));
        const stableId = `${selected.plant.graph.id}:handle-${data.handleKind}${outer ? "-outer" : ""}`;
        const pointerDepth = group.position.clone()
          .sub(acquisitionRay.origin)
          .dot(acquisitionRay.direction);
        const candidate: HitCandidate = {
          kind: data.handleKind,
          priorityTier: 0,
          plantId: selected.plant.graph.id,
          branchId: selected.branch.id,
          materialDistance: outer ? this.shapeAffordances.outerBeadDistance! : data.handleKind === "bend" ? this.fixedBendDistance ?? 0 : 0,
          worldPoint: toVec3(group.position),
          screenDistancePx: Math.hypot(projected.clientX - clientX, projected.clientY - clientY),
          rayDepth: pointerDepth,
          stableId,
        };
        const prior = candidates.get(stableId);
        if (!prior || candidate.rayDepth < prior.rayDepth) candidates.set(stableId, candidate);
        continue;
      }

      if (!data.plantId || !data.branchId || !data.targetKind) continue;
      const plant = this.plants.get(data.plantId);
      const branch = plant?.graph.branches.get(data.branchId);
      if (!plant || !branch?.active) continue;
      const selectedPlant = this.selection?.plantId === plant.graph.id;
      const priorityTier: 1 | 2 = selectedPlant ? 1 : 2;

      if (data.targetKind === "organ" && data.organId) {
        const organ = plant.graph.organs.get(data.organId);
        if (!organ?.active) continue;
        if (candidates.has(organ.id)) continue;
        const visual = plant.organs.get(organ.id)!;
        const position = toVec3(visual.group.position);
        const projected = this.projectPoint(position);
        const stableId = organ.id;
        const pointerDepth = toThree(position)
          .sub(acquisitionRay.origin)
          .dot(acquisitionRay.direction);
        // The enlarged proxy admits near misses. A press on the actual blade or
        // petals has zero distance to projected material, even when its graph
        // attachment lies behind a stem. Keep that attachment as the acquired
        // graph/prune station; Aim can also freeze the actual surface grip.
        // Projection helpers also use this raycaster, so restore the pointer ray.
        this.raycaster.ray.copy(acquisitionRay);
        const surfaces = visual.group.visible
          ? this.raycaster.intersectObjects(
            visual.group.children.filter((child) => child !== visual.hit && child.visible),
            false,
          )
          : [];
        const surface = surfaces.reduce<THREE.Intersection | undefined>(
          (nearest, hit) => !nearest || hit.distance < nearest.distance ? hit : nearest,
          undefined,
        );
        directMaterialHit ||= Boolean(surface);
        const candidate: HitCandidate = {
          kind: "organ",
          priorityTier,
          plantId: plant.graph.id,
          branchId: branch.id,
          organId: organ.id,
          materialDistance: organ.distance,
          worldPoint: position,
          aimPoint: surface ? toVec3(surface.point) : undefined,
          screenDistancePx: surface ? 0 : Math.hypot(projected.clientX - clientX, projected.clientY - clientY),
          rayDepth: surface ? surface.distance : pointerDepth,
          stableId,
        };
        const prior = candidates.get(stableId);
        if (!prior || candidate.rayDepth < prior.rayDepth) candidates.set(stableId, candidate);
      } else {
        const stableId = branch.id;
        if (candidates.has(stableId)) continue;
        const projected = this.closestProjectedOnBranch(branch, clientX, clientY);
        const visual = plant.branches.get(branch.id)!;
        // Branches receive the same visible-material distance as organs. An
        // actual foreground stem must beat a leaf behind it, even if the press
        // is slightly beside that stem's projected centerline.
        this.raycaster.ray.copy(acquisitionRay);
        const surfaces = this.raycaster.intersectObjects(
          [visual.mesh, visual.doomed, ...(visual.blade ? [visual.blade.mesh, visual.blade.doomed] : [])]
            .filter((mesh) => mesh.visible),
          false,
        );
        const surface = surfaces.reduce<THREE.Intersection | undefined>(
          (nearest, hit) => !nearest || hit.distance < nearest.distance ? hit : nearest,
          undefined,
        );
        directMaterialHit ||= Boolean(surface);
        const bladeDistance = surface ? broadBladeSurfaceDistance(surface, branch) : null;
        const bladeSample = bladeDistance !== null ? sampleBranch(branch, bladeDistance) : null;
        const candidate: HitCandidate = {
          kind: "branch",
          priorityTier,
          plantId: plant.graph.id,
          branchId: branch.id,
          materialDistance: bladeDistance ?? projected.materialDistance,
          worldPoint: bladeSample?.position ?? projected.worldPoint,
          aimPoint: bladeSample && surface ? toVec3(surface.point) : undefined,
          screenDistancePx: surface ? 0 : projected.screenDistancePx,
          rayDepth: surface ? surface.distance : projected.rayDepth,
          stableId,
        };
        const prior = candidates.get(stableId);
        if (!prior || candidate.rayDepth < prior.rayDepth) candidates.set(stableId, candidate);
      }
    }

    // This is a bounded near-miss fallback, not a replacement raycast. Never
    // introduce an enlarged handle/stem that steals a real visible surface hit.
    if (!directMaterialHit) {
      for (const candidate of this.screenProximityCandidates(clientX, clientY, acquisitionRay)) {
        if (!candidates.has(candidate.stableId)) candidates.set(candidate.stableId, candidate);
      }
    }

    return [...candidates.values()].sort(candidateComparator);
  }

  private screenProximityCandidates(clientX: number, clientY: number, ray: THREE.Ray): HitCandidate[] {
    const rect = this.canvas!.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.left + rect.width
      || clientY < rect.top || clientY > rect.top + rect.height) return [];
    const result: HitCandidate[] = [];
    const acquiredRay = { origin: toVec3(ray.origin), direction: toVec3(ray.direction) };
    const selected = this.selectedBranch();
    if (selected) {
      for (const handle of [this.baseHandle, this.bendHandle, this.outerBendHandle]) {
        if (!handle) continue;
        const kind = handle === this.baseHandle ? "base" : "bend";
        const outer = handle === this.outerBendHandle;
        const group = handle.group;
        if (!group.visible) continue;
        const point = toVec3(group.position);
        const projected = this.projectPoint(point);
        const distance = Math.hypot(projected.clientX - clientX, projected.clientY - clientY);
        const rayDepth = group.position.clone().sub(ray.origin).dot(ray.direction);
        if (!projected.visible || rayDepth <= 0 || distance > HANDLE_ACQUISITION_RADIUS_PX) continue;
        result.push({
          kind, priorityTier: 0, plantId: selected.plant.graph.id, branchId: selected.branch.id,
          materialDistance: outer ? this.shapeAffordances.outerBeadDistance! : kind === "bend" ? this.fixedBendDistance ?? 0 : 0,
          worldPoint: point, screenDistancePx: distance, rayDepth,
          stableId: `${selected.plant.graph.id}:handle-${kind}${outer ? "-outer" : ""}`,
        });
      }
    }
    for (const plant of this.plants.values()) {
      for (const branch of plant.graph.branches.values()) {
        // Do not add a new halo to short leaf/flower stalks. Their existing
        // proxies and direct organ surfaces already provide acquisition.
        if (!branch.active || !["trunk", "lateral", "twig"].includes(branch.kind)) continue;
        const projected = this.closestProjectedOnBranch(branch, clientX, clientY, acquiredRay);
        if (projected.screenDistancePx > STEM_ACQUISITION_RADIUS_PX || projected.rayDepth <= 0) continue;
        const ndc = toThree(projected.worldPoint).project(this.camera);
        if (ndc.z < -1 || ndc.z > 1) continue;
        result.push({
          kind: "branch", priorityTier: this.selection?.plantId === plant.graph.id ? 1 : 2,
          plantId: plant.graph.id, branchId: branch.id, materialDistance: projected.materialDistance,
          worldPoint: projected.worldPoint, screenDistancePx: projected.screenDistancePx,
          rayDepth: projected.rayDepth, stableId: branch.id,
        });
      }
    }
    return result;
  }

  private setRaycaster(clientX: number, clientY: number) {
    if (!this.canvas) throw new Error("A display group has no canvas.");
    const rect = this.canvas!.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const pointer = new THREE.Vector2(
      ((clientX - rect.left) / width) * 2 - 1,
      -((clientY - rect.top) / height) * 2 + 1,
    );
    this.camera.updateMatrixWorld(true);
    this.scene.updateMatrixWorld(true);
    this.raycaster.setFromCamera(pointer, this.camera);
  }

  private resize() {
    if (!this.canvas || !this.renderer || this.disposed) return;
    const { width, height } = this.canvasCssSize();
    const previous = this.lastCanvasSize;
    this.lastCanvasSize = { width, height };
    if (previous && (previous.width !== width || previous.height !== height)) this.options.onCanvasResize?.();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, this.options.maxPixelRatio);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.updateProjection();
    this.requestRender();
  }

  requestRender() {
    if (!this.canvas || this.disposed || this.renderFrame != null) return;
    this.renderFrame = requestAnimationFrame(() => {
      this.renderFrame = null;
      this.renderNow();
    });
  }

  /** Session-only scene dressing. The vessel and all plants keep world coordinates. */
  setPhotoStage(backdrop: PhotoBackdrop, perch: PhotoPerch, nearWall = false) {
    this.clearPhotoShadowWall();
    const floor = this.scene.getObjectByName("studio-floor") as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (this.photoPerch) { this.scene.remove(this.photoPerch); disposePhotoPerch(this.photoPerch); }
    const created = createPhotoPerch(backdrop === "transparent" ? "ground" : perch, this.getVesselPresentation().vessels); this.photoPerch = created.group;
    this.scene.add(created.group); created.group.visible = backdrop !== "transparent";
    floor.visible = backdrop !== "transparent"; floor.position.y = created.floorY;
    if (this.paintedBackdrop && this.paintedBackdrop.id !== backdrop) {
      this.paintedBackdrop.texture.dispose(); this.paintedBackdrop = null;
    }
    if (isPaintedBackdrop(backdrop) && !this.paintedBackdrop) {
      this.paintedBackdrop = { id: backdrop, texture: createPaintedBackdrop(backdrop) };
    }
    if (backdrop === "transparent") {
      this.scene.background = null; this.scene.fog = null; this.renderer?.setClearColor(0x000000, 0);
    } else {
      const colors = PHOTO_COLORS[backdrop];
      this.scene.background = this.paintedBackdrop?.texture ?? new THREE.Color(colors.wall);
      this.scene.fog = new THREE.Fog(colors.wall, 13, 27);
      if (nearWall && supportsWallShadow(backdrop)) {
        this.shadowWall = createPhotoShadowWall(colors.wall, this.paintedBackdrop?.texture);
        const rear = this.getVesselPresentation().vessels.map(support => support.footprintXZ.minZ);
        const perchBounds = new THREE.Box3().setFromObject(created.group);
        this.wallSupportRear = Math.min(...rear, perchBounds.min.z);
        this.shadowWall.position.y = created.floorY;
        this.wallBoundsDirty = true; this.scene.add(this.shadowWall);
      }
      floor.material.color.setHex(colors.floor); this.renderer?.setClearColor(colors.wall, 1);
    }
    this.requestRender();
  }

  private clearPhotoShadowWall() {
    if (!this.shadowWall) return;
    this.shadowWall.removeFromParent();
    this.shadowWall.geometry.dispose(); this.shadowWall.material.dispose();
    this.shadowWall = null; this.wallBoundsDirty = false;
  }

  /** Saved photographic appearance. Reuses the existing owned light rig; graph,
   * stage/background alpha, tone mapping and camera are unaffected. */
  setPhotoLighting(value?: PhotoLightingId, placement?: PhotoLightDirection) {
    const preset = validatePhotoLighting(value), direction = validatePhotoLightDirection(placement);
    if (this.photoLightRig) applyPhotoLighting(this.photoLightRig, preset, direction);
    this.requestRender();
  }

  setPhotoAdjustments(value?: PhotoAdjustments) {
    if (!this.photoGrade && neutralPhotoAdjustments(value)) return;
    this.photoGrade ??= new PhotoGrade();
    this.photoGrade.set(value); this.requestRender();
  }

  setStemFibers(enabled: boolean) {
    this.stemFibers = enabled;
    for (const plant of this.plants.values()) for (const visual of plant.branches.values()) {
      this.fiberSetters.get(visual.mesh.material)?.(enabled);
    }
    this.requestRender();
  }

  /** Exact photo pixels, independent of device DPR. Copy immediately before
   * restoring the preview renderer/projection, including on export failure. */
  capturePhotoFrame(width: number, height: number, cutout = false): HTMLCanvasElement {
    if (!this.canvas || !this.renderer || !this.options.photography || !Number.isInteger(width) || !Number.isInteger(height)
      || width < 1 || height < 1 || width > MAX_PHOTO_EDGE || height > MAX_PHOTO_EDGE) throw new Error("Invalid photo size.");
    const gl = this.renderer.getContext();
    if (gl.isContextLost()) throw new Error("Graphics are unavailable. Close Photograph and reopen it.");
    const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    const edge = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE));
    if (Math.max(width, height) > edge || width > viewport[0] || height > viewport[1]) throw new Error("This image exceeds the graphics limit of this device.");
    const size = this.renderer.getSize(new THREE.Vector2());
    const ratio = this.renderer.getPixelRatio(); const aspect = this.camera.aspect;
    const projection = this.camera.projectionMatrix.clone();
    const inverse = this.camera.projectionMatrixInverse.clone();
    // Temporarily remove scene dressing from this exposure only. Retain the
    // actual objects, so textured walls, illumination, and framing restore exactly.
    const dressing = cutout ? [this.scene.getObjectByName("studio-floor"), this.photoPerch, this.shadowWall]
      .flatMap(object => object ? [{ object, visible: object.visible }] : []) : [];
    const background = cutout ? { color: this.renderer.getClearColor(new THREE.Color()), alpha: this.renderer.getClearAlpha(),
      background: this.scene.background, fog: this.scene.fog } : null;
    try {
      if (background) {
        for (const { object } of dressing) object.visible = false;
        this.scene.background = null; this.scene.fog = null; this.renderer.setClearColor(0, 0);
      }
      // Change DPR and dimensions together. Restoring 2×/3× DPR while the
      // print dimensions were still active could allocate an enormous buffer.
      this.renderer.setDrawingBufferSize(width, height, 1);
      if (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height) throw new Error("This device could not allocate the requested image.");
      this.camera.aspect = width / height; this.camera.updateProjectionMatrix(); this.renderNow();
      if (gl.isContextLost()) throw new Error("Graphics are unavailable. Close Photograph and reopen it.");
      const output = document.createElement("canvas"); output.width = width; output.height = height;
      const context = output.getContext("2d"); if (!context) throw new Error("This browser cannot prepare a photo.");
      context.drawImage(this.canvas, 0, 0); return output;
    } finally {
      if (background) {
        for (const { object, visible } of dressing) object.visible = visible;
        this.scene.background = background.background; this.scene.fog = background.fog;
        this.renderer.setClearColor(background.color, background.alpha);
      }
      this.renderer.setDrawingBufferSize(size.x, size.y, ratio);
      this.camera.aspect = aspect; this.camera.projectionMatrix.copy(projection); this.camera.projectionMatrixInverse.copy(inverse);
      this.renderNow();
    }
  }

  /** Small actual-view JPEG; thumbnail failure never prevents keeping the graph. */
  captureThumbnail(): string | null {
    const selection = this.getSelection();
    const overlapsVisible = this.stemOverlaps?.group.visible ?? false;
    try {
      if (this.stemOverlaps) this.stemOverlaps.group.visible = false;
      this.setSelection(null);
      this.renderNow();
      // Thumbnail capture is best-effort. A derivation-only builder has no
      // canvas and must obey the same null-on-failure contract as a lost GPU.
      if (!this.canvas) return null;
      const thumbnail = document.createElement("canvas");
      thumbnail.width = 360; thumbnail.height = 270;
      const context = thumbnail.getContext("2d");
      if (!context || !this.canvas.width || !this.canvas.height) return null;
      context.fillStyle = "#e8e3d7"; context.fillRect(0, 0, 360, 270);
      const scale = Math.min(360 / this.canvas.width, 270 / this.canvas.height);
      const width = this.canvas.width * scale, height = this.canvas.height * scale;
      context.drawImage(this.canvas, (360 - width) / 2, (270 - height) / 2, width, height);
      const data = thumbnail.toDataURL("image/jpeg", 0.78);
      return data.length <= 80_000 ? data : null;
    } catch { return null; }
    finally {
      if (this.stemOverlaps) this.stemOverlaps.group.visible = overlapsVisible;
      this.setSelection(selection);
    }
  }

  getRendererStats() {
    if (!this.canvas || !this.renderer) throw new Error("A display group has no canvas or renderer.");
    this.renderNow();
    const { render, memory } = this.renderer.info;
    return { calls: render.calls, triangles: render.triangles, lines: render.lines,
      geometries: memory.geometries, textures: memory.textures, programs: this.renderer.info.programs?.length ?? 0,
      drawingBuffer: { width: this.canvas.width, height: this.canvas.height },
      pixelRatio: this.renderer.getPixelRatio(),
      pixelRatioCap: this.options.maxPixelRatio,
      note: "Draw calls, triangles, geometries, textures and programs are resource counts from one render. They are not FPS, frame time, or phone-performance measurements." };
  }

  /** Derived inspection only. Null removes cues and avoids detection work. */
  setStemOverlapGraphs(graphs: Iterable<PlantGraph> | null, barriers: StemOverlap[] = []): number {
    if (!this.stemOverlaps && (graphs !== null || barriers.length > 0)) {
      this.stemOverlaps = new StemOverlapOverlay();
      this.scene.add(this.stemOverlaps.group);
    }
    const count = this.stemOverlaps?.setGraphs(graphs, barriers) ?? 0;
    this.requestRender();
    return count;
  }

  renderNow() {
    if (!this.canvas || !this.renderer || this.disposed) return;
    for (const handle of [this.bendHandle, this.outerBendHandle]) {
      if (!handle?.group.visible) continue;
      handle.group.quaternion.copy(this.camera.quaternion);
      this.updateBendCueScale(handle);
    }
    if (this.touchCue.visible) this.touchCue.quaternion.copy(this.camera.quaternion);
    if (this.scene.fog instanceof THREE.Fog) {
      const fog = fogRangeForDistance(this.camera.position.distanceTo(this.cameraTarget), CAMERA_RADIUS_MAX);
      this.scene.fog.near = fog.near;
      this.scene.fog.far = fog.far;
    }
    this.stemOverlaps?.update(this.camera, this.canvas!.getBoundingClientRect().height);
    if (this.shadowWall && this.wallBoundsDirty) {
      this.shadowWall.position.z = shadowWallPlaneZ(this.wallSupportRear, this.botanicalRoot);
      this.wallBoundsDirty = false;
    }
    if (this.paintedBackdrop) fitAtmosphericBackdrop(this.paintedBackdrop.texture, this.camera.aspect);
    this.renderer.render(this.scene, this.camera);
    this.photoGrade?.apply(this.renderer);
  }

  getPresentationInventory() {
    let branchVisualCount = 0;
    let organVisualCount = 0;
    for (const plant of this.plants.values()) {
      branchVisualCount += plant.branches.size;
      organVisualCount += plant.organs.size;
    }
    return {
      plantIds: [...this.plants.keys()].sort(),
      pendingPlantId: this.pendingPlant?.graph.id ?? null,
      pendingBranchVisualCount: this.pendingPlant?.branches.size ?? 0,
      pendingOrganVisualCount: this.pendingPlant?.organs.size ?? 0,
      branchVisualCount,
      organVisualCount,
    };
  }

  getRenderInventory() {
    const inventory: Array<{
      scope: "committed" | "pending";
      plantId: string;
      branchIds: string[];
      organIds: string[];
      /** Visible derived waterline marks; presentation only. */
      waterlineMarks: number;
    }> = [];
    const visibleMarks = (key: string) => {
      const group = this.waterline?.marks.get(key);
      return group?.visible ? group.children.filter((mark) => mark.visible).length : 0;
    };
    for (const plant of this.plants.values()) {
      inventory.push({
        scope: "committed",
        plantId: plant.graph.id,
        branchIds: [...plant.graph.branches.values()]
          .filter((branch) => branch.active && plant.branches.has(branch.id))
          .map((branch) => branch.id)
          .sort(),
        organIds: [...plant.graph.organs.values()]
          .filter((organ) => organ.active && plant.organs.has(organ.id))
          .map((organ) => organ.id)
          .sort(),
        waterlineMarks: visibleMarks(`plant:${plant.graph.id}`),
      });
    }
    if (this.pendingPlant) {
      inventory.push({
        scope: "pending",
        plantId: this.pendingPlant.graph.id,
        branchIds: [...this.pendingPlant.graph.branches.values()]
          .filter((branch) => branch.active && this.pendingPlant!.branches.has(branch.id))
          .map((branch) => branch.id)
          .sort(),
        organIds: [...this.pendingPlant.graph.organs.values()]
          .filter((organ) => organ.active && this.pendingPlant!.organs.has(organ.id))
          .map((organ) => organ.id)
          .sort(),
        waterlineMarks: visibleMarks(`pending:${this.pendingPlant.graph.id}`),
      });
    }
    return inventory.sort((left, right) =>
      left.scope.localeCompare(right.scope) || left.plantId.localeCompare(right.plantId));
  }

  /** Development-only hook used to verify the graph survives WebGL loss. */
  debugForceContextLoss() {
    if (!this.canvas || !this.renderer) throw new Error("A display group has no canvas or renderer.");
    const supported = Boolean(this.renderer.extensions.get("WEBGL_lose_context"));
    if (!supported) return false;
    this.renderer.forceContextLoss();
    return true;
  }

  debugForceContextRestore() {
    if (!this.canvas || !this.renderer) throw new Error("A display group has no canvas or renderer.");
    const supported = Boolean(this.renderer.extensions.get("WEBGL_lose_context"));
    if (!supported) return false;
    this.renderer.forceContextRestore();
    this.requestRender();
    return true;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.renderFrame != null) cancelAnimationFrame(this.renderFrame);
    this.renderFrame = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.photoGrade?.dispose();
    this.clearPhotoShadowWall();
    if (this.photoLightRig) disposePhotoLighting(this.photoLightRig);
    if (this.paintedBackdrop) {
      this.paintedBackdrop.texture.dispose(); this.paintedBackdrop = null; this.scene.background = null;
    }
    this.vesselGrain?.dispose();
    for (const textures of this.vesselFinishTextures?.values() ?? []) textures.dispose();
    this.vesselFinishTextures?.clear();
    this.stemOverlaps?.dispose();
    if (this.photoPerch) {
      this.scene.remove(this.photoPerch); disposePhotoPerch(this.photoPerch); this.photoPerch = null;
    }
    disposeObject(this.scene);
    this.renderer?.dispose();
    this.plants.clear();
    this.pendingPlant = null;
  }
}
