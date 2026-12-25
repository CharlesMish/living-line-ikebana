import { reserveReed, takeReed } from "./reedTray.ts";
import { TRAY_REED } from "../core/trayReed.ts";
import { WoodStudy, woodName } from "./woodStudy.ts";
import { BLOSSOM_V3 } from "../core/specimen.ts";
import { FlowerSheet } from "./flowerSheet.ts";
import { freshFlowers, reserveFlower, takeFlower, type FlowerTray } from "./flowerTray.ts";
import { flowerStudy, greensStudy, berryStudy, woodStudy } from "./whitePineStudy.ts";
import { bindStudioTour } from "./studioTour.ts";
import { pairedRings, acquireRing } from "../core/pairedBend.ts";
import { bindReedLesson, type ReedPrompt } from "./reedLesson.ts";
import { createReed } from "../core/reed.ts";
import { withBotanicalTones } from "./scene.ts";
import { BotanicalTonesUI } from "./botanicalTonesUI.ts";
import { DEFAULT_SCENE, sceneProfile, validateScene, withPhotoWallShadow, type SceneSettings } from "./scene.ts";
import { SceneCommittedStore, SceneGardenStore, sceneStorageKeys } from "./scenePersistence.ts";
import { Photograph } from "./photograph.ts";
import { reedStockState } from "./reedStockCard.ts";
import { WorkingBackdropUI } from "./workingBackdropUI.ts";
import { twistableOrgan, twistOrgan } from "../core/organTwist.ts";
import { captureFlowerHeadTilt, flowerHeadTiltRotation, singleFlowerHead, type FlowerHeadTiltFrame } from "./flowerHeadAim.ts";
import { VesselAppearanceUI } from "../study/vesselAppearanceUI.ts";
import { readVesselAppearance, type VesselAppearanceChoice } from "../study/vesselAppearance.ts";
import { keyboardPlantingPoint } from "../study/vesselProfiles.ts";
import { StemPrevention } from "./stemPrevention.ts";
import { stemOverlapPreview } from "./stemOverlapPreview.ts";
import {
  add,
  addScaled,
  assertValidPlantGraph,
  bendStationAtFraction,
  fromCanonicalPlantGraph,
  getMaterialDefinitions,
  legalBendStation,
  normalize,
  nextMixedReed,
  prepareReedStockInsertion,
  previewPrune,
  sampleBranch,
  toCanonicalPlantGraph,
  type Branch,
  type CanonicalPlantGraph,
  type CutPlan,
  type PlantGraph,
  type Vec3,
} from "../core/index.ts";
import { WHITE_PINE_ID } from "../core/japaneseWhitePine.ts";
import {
  TransactionCoordinator,
  type CancelReason,
  type CoordinatorDebugState,
} from "../input/index.ts";
import {
  ThreeStudio,
  compareHitCandidates,
  type HitCandidate,
  type KenzanIntersection,
  type SpatialPlane,
  type StudioView,
} from "../presentation/index.ts";
import {
  canonicalCameraPose,
  cloneCameraPose,
  dollyCameraPose,
  orbitCameraPose,
  panCameraPose,
  type CameraPose,
  type CameraRadiusLimits,
} from "./camera.ts";
import {
  DEFAULT_BEND_STATION,
  bendStationsMode,
  planBendStationChange,
  preferenceAfterBranchChange,
  recordsFixedTouchStudy,
  resolveBendStations,
  selectBendStation,
  type BendStationId,
  type BendStationsMode,
} from "./bendStations.ts";
import {
  readExperimentConfig,
  urlForBendVariant,
  urlWithoutClearStudyData,
  type BendVariant,
} from "./config.ts";
import {
  createDomainAdapters,
  type StudioContextMap,
  type StudioInputMap,
} from "./domainAdapters.ts";
import {
  KENZAN_BASE,
  prepareMaterialInsertionForApp,
  selectedBranchIdForSeatedGraph,
} from "./materialInsertion.ts";
import {
  createSessionId,
  SessionMetrics,
  screenRegion,
  type AcquisitionRecord,
  type TransactionOutcome,
} from "./metrics.ts";
import { validateArrangement, type ArrangementSnapshot, type GardenEntry } from "./garden.ts";
import {
  applyMatchedCamera,
  beginGardenComparison,
  presentComparison,
  withSharedCamera,
  type ComparisonViewport,
  type GardenComparison,
} from "./gardenCompare.ts";
import { createStudioComparisonViewport } from "./gardenCompareView.ts";
import type { GuestArrangement } from "./guestArrangements.ts";
import { GardenUI } from "./gardenUI.ts";
import { clearLastWorkbenchFixtureLoad, fixtureLoadIdentitiesMatch, getLastWorkbenchFixtureLoad } from "./workbench.ts";
import { createWorkbenchReport, describeWorkbenchCaptureEnvironment } from "./workbenchReport.ts";

import { installWhitePineCard } from "./whitePineStudy.ts";
import { placePointerKind, placePointerTravel } from "./placeTap.ts";
import { CraftSound } from "./sound.ts";
import { cutCue, shapeCue } from "./craftCues.ts";
import { TelemetryStore, TELEMETRY_INSTRUMENT_VERSION, type PersistedTelemetry } from "./telemetry.ts";
import { summarizeBendAcquisitions } from "./telemetrySummary.ts";
import {
  createUIBindings,
  type BendVariant as UIBendVariant,
  type CameraMode,
  type UICommand,
  type UIState,
  type UIBindings,
} from "./ui.ts";

type Coordinator = TransactionCoordinator<
  PlantGraph,
  CameraPose,
  CutPlan,
  StudioInputMap,
  StudioContextMap
>;

type PointerBase = {
  owner: number;
  capture: HTMLElement;
  acquisitionHash: string;
};

type InsertGesture = PointerBase & {
  kind: "insert";
  materialId: string;
  plantId: string;
  pendingVisible: boolean;
};

type FacingTarget = { plantId: string; organId: string };

type AimGesture = PointerBase & {
  kind: "aim";
  facing?: FacingTarget;
  plane: SpatialPlane;
  startPlaneHit: Vec3;
  grabbedPoint: Vec3;
  headTilt?: { frame: FlowerHeadTiltFrame; startClientX: number; startClientY: number };
};

type BendGesture = PointerBase & {
  kind: "bend";
  plane: SpatialPlane;
  startPlaneHit: Vec3;
  stationPoint: Vec3;
  stationDistance: number;
};

type BaseGesture = PointerBase & {
  kind: "base";
  startBase: Vec3;
  startPlaneHit: Vec3 | null;
  startClientX: number;
  startClientY: number;
};

type PruneGesture = PointerBase & {
  kind: "prune";
  plantId: string;
  branchId: string;
};

type CameraGesture = PointerBase & {
  kind: "camera";
  mode: CameraMode;
  /** Frozen at acquisition: the pan projection and zoom limits of this stage. */
  viewportHeight: number;
  verticalFov: number;
  radiusLimits: CameraRadiusLimits;
  startedFree: boolean;
  pointers: Map<number, { x: number; y: number }>;
  startClientX: number;
  startClientY: number;
  startPose: CameraPose;
  pinchStartDistance: number | null;
  pinchStartPose: CameraPose | null;
};

type Gesture = InsertGesture | AimGesture | BendGesture | BaseGesture | PruneGesture | CameraGesture;

type AutosaveAuditRecord = {
  commitSequence: number;
  canonicalHash: string;
  transactionActive: boolean;
  reason: "commit" | "undo" | "remove";
};

type TestHitCandidate = {
  stableId: string;
  tier: "selected-handle" | "selected-plant" | "other-plant";
  screenDistance: number;
  rayDepth: number;
};

interface IkebanaTestBridge {
  version: 1;
  ready: Promise<void>;
  getState(): unknown;
  getCanonicalSnapshot(): unknown;
  getRenderInventory(): unknown[];
  getStageLens(): unknown;
  getVesselPresentation(): unknown;
  getScreenTargets(): unknown[];
  resolveHitForTest(candidates: TestHitCandidate[]): { stableId: string } | null;
  getMetrics(): unknown;
  resetMetrics(): void;
  getAutosaveAudit(): { writes: AutosaveAuditRecord[] };
  getPersistedTelemetry(): PersistedTelemetry;
  getTelemetryExportPayload(): unknown;
  resetForTest(options: {
    clearAutosave: boolean;
    /** Deliberately separate from clearAutosave: a specimen reset never implies wiping study data. */
    clearTelemetry: boolean;
    bendVariant?: "fixed" | "touch" | string;
  }): Promise<void>;
  interruptForTest(reason: string): void;
  loseContextForTest(): Promise<boolean>;
  restoreContextForTest(): Promise<boolean>;
}

declare global {
  interface Window {
    __IKEBANA_TEST__?: IkebanaTestBridge;
  }
}

const TOUCH_BEND_START = 0.24;
const TOUCH_BEND_END = 0.72;
const PREVENTION_MESSAGES = {
  contact: "Prevent overlaps stopped this move. Try another direction, or turn it off in Angles.",
  budget: "Prevent overlaps paused this move. Try a smaller move, or turn it off in Angles.",
  insertion: "Prevent overlaps blocked this seat. Choose another pin, or turn it off in Angles.",
};

export function placementInputFromIntersection(intersection: KenzanIntersection | null) {
  return intersection
    ? { base: intersection.point, valid: intersection.valid }
    : { base: { ...KENZAN_BASE }, valid: false };
}

function uiVariant(variant: BendVariant): UIBendVariant {
  return variant === "touch" ? "touch-located" : "fixed-bead";
}

function domainVariant(variant: UIBendVariant): BendVariant {
  return variant === "touch-located" ? "touch" : "bead";
}

function fnv1a(text: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function pointerDistance(
  left: { x: number; y: number },
  right: { x: number; y: number },
) {
  return Math.hypot(left.x - right.x, left.y - right.y);
}

function clonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}


export class IkebanaApp {
  private readonly root: HTMLElement;
  private readonly ui: UIBindings;
  private readonly wood?: WoodStudy;
  private readonly flowers?: FlowerSheet;
  private readonly openingGuest = (globalThis as { __LL_OPEN_GUEST__?: string }).__LL_OPEN_GUEST__;
  private tray?: FlowerTray;
  private lastTrayInsertion?: { plantId: string; before: FlowerTray };
  private readonly canvas: HTMLCanvasElement;
  private studio: ThreeStudio;
  private readonly config = readExperimentConfig();
  private scene: SceneSettings = { ...DEFAULT_SCENE, layoutId: this.config.vesselProfile?.id ?? "original", ...readVesselAppearance(new URL(window.location.href)) };
  private vesselAppearance: VesselAppearanceChoice = this.scene;
  private readonly storageKeys = sceneStorageKeys(new URL(location.href), this.config.workbench, this.config.vesselProfile?.id);
  private suppressSave = false;
  private vesselAppearanceUI?: VesselAppearanceUI;
  private workingBackdropUI?: WorkingBackdropUI;
  private botanicalTonesUI?: BotanicalTonesUI;
  private readonly store = new SceneCommittedStore(this.storageKeys.studio, this.storageKeys.legacyStudio, () => ({ scene: this.scene, camera: this.coordinator?.getDocumentSnapshot().camera ?? canonicalCameraPose("front") }), undefined, flowerStudy(new URL(location.href)));
  private readonly initialSaved = this.store.load();
  private readonly sound = new CraftSound();
  private readonly sessionId = createSessionId();
  private readonly metrics = new SessionMetrics(this.sessionId, this.config.bendVariant);
  private readonly telemetryStore = new TelemetryStore(this.storageKeys.telemetry);
  private readonly autosaveWrites: AutosaveAuditRecord[] = [];
  private readonly abortController = new AbortController();

  private coordinator!: Coordinator;
  private gesture: Gesture | null = null;
  private selectedBranchId: string | null = null;
  private bendVariant: BendVariant;
  private readonly bendStationsRequested: boolean;
  private bendStationsMode: BendStationsMode;
  /** Temporary selector state. Not persisted. Resets to Middle when the branch changes. */
  private bendStationPreference: BendStationId = DEFAULT_BEND_STATION;
  /** The hit that opened the transaction currently pending commit/cancel/decline. */
  private pendingAcquisitionRecord: AcquisitionRecord | null = null;
  private cameraIsFree = false;
  private started = false;
  private disposed = false;
  private stageMeasureFrame: number | null = null;
  private gestureCanvasSize: { width: number; height: number } | null = null;
  private gestureProjection: { viewportHeight: number; verticalFov: number } | null = null;
  private restored = false;
  private loadWarning = false;
  private lastSaveSucceeded = true;
  /** Committed working changes that have not reached storage. Never serialized. */
  private workingSavePending = false;
  private removeUIListener: (() => void) | null = null;
  private hovering = false;
  // A part selection is local to this working/view/practice session and never saved.
  private facingByCoordinator = new WeakMap<Coordinator, FacingTarget>();
  private preventionByCoordinator = new WeakMap<Coordinator, StemPrevention>();
  private gardenUI!: GardenUI;
  private photograph: Photograph | null = null;
  /** Stable across edits; only explicit document replacement starts a new photo setup. */
  private photoDraftContext = 0;
  private workingSession: { coordinator: Coordinator; selectedBranchId: string | null; cameraIsFree: boolean; scene: SceneSettings } | null = null;
  private readonly reedLessonUI: ReturnType<typeof bindReedLesson>;
  /** Keep the actual working coordinator, including its single Undo checkpoint. */
  private reedPractice: {
    working: Coordinator; branch: string | null; cameraIsFree: boolean;
    bendVariant: BendVariant; stations: BendStationsMode; station: BendStationId;
    ui: Readonly<UIState>; lastSaveSucceeded: boolean;
  } | null = null;
  private gardenComparison: { session: GardenComparison; viewports: [ComparisonViewport, ComparisonViewport] } | null = null;
  private placeArm: {
    pointerId: number;
    origin: "card" | "scene";
    materialId: string;
    x: number;
    y: number;
    capture: HTMLElement;
    exceeded: boolean;
    canvasSize: { width: number; height: number } | null;
    projection: { viewportHeight: number; verticalFov: number } | null;
  } | null = null;
  private placeReadyMaterialId: string | null = null;
  /** Photograph, Garden, and Vessel cover the arranging view, so the cue stays quiet. */
  private suppressPlantingCue = false;
  /** Set in the window capture phase, before menus close on the same press. */
  private chromeDismissPress = false;

  constructor(root: HTMLElement, guestArrangements: readonly GuestArrangement[] = []) {
    this.root = root;
    if (this.openingGuest) root.dataset.guestEdition = "true";
    if (!this.config.fresh && this.initialSaved) this.scene = this.initialSaved.scene;
    else if (woodStudy(new URL(location.href))) this.scene = withBotanicalTones(this.scene, { "bare-branch": "wild-cherry" });
    this.config.vesselProfile = sceneProfile(this.scene);
    this.vesselAppearance = this.scene;
    this.loadWarning = this.store.error;
    if (this.config.vesselProfile) {
      root.dataset.vesselStudy = this.config.vesselProfile.id;
      document.title = `Living Line · ${this.config.vesselProfile.label}`;
    }
    this.bendVariant = this.config.bendVariant;
    this.bendStationsRequested = this.config.bendStationsRequested;
    this.bendStationsMode = this.config.bendStationsMode;
    // A fresh specimen (?fresh=1) never implies clearing study data; that is
    // a distinct, explicit action (?clearStudyData=1). See config.ts. It is
    // also one-shot: act on it once, then strip it from the URL so an
    // ordinary reload of that same address never re-clears study data.
    if (this.config.clearStudyData) {
      this.telemetryStore.clear();
      history.replaceState(null, "", urlWithoutClearStudyData());
    }
    // Prime (hydrate) telemetry now, during initialization, so the first
    // real acquisition — inside a pointer interaction frame — never
    // performs the one-time localStorage.getItem/JSON.parse/canonicalization
    // pass itself. clear() above already leaves the cache primed (empty);
    // this call is what primes it from storage on an ordinary load.
    this.telemetryStore.prime();
    if (this.config.materialStudy === "white-pine") {
      document.title = "Living Line · Japanese white pine study";
      installWhitePineCard(root);
    }
    const initial = this.loadInitialDocument(this.initialSaved);
    if (woodStudy(new URL(location.href))) {
      const fruiting = berryStudy(new URL(location.href));
      const greens = greensStudy(new URL(location.href));
      document.title = greens ? "Living Line · Quiet greens" : fruiting ? "Living Line · Berry twig" : "Living Line · Winter bark";
      this.wood = new WoodStudy(root, this.abortController.signal,
        () => this.pauseForGarden(), selectedMaterialId => {
          this.ui.setState({ selectedMaterialId, materialMenuOpen: false });
          this.ui.setStatus("Drag the cutting to the pins, or tap it to place.");
        }, fruiting, greens);
      this.wood.stock.follow(initial.plants.values());
    }
    if (flowerStudy(new URL(location.href))) {
      document.title = "Living Line · Florist’s tray";
      this.tray = (!this.config.fresh && this.initialSaved?.flowerTray) || freshFlowers();
      this.flowers = new FlowerSheet(root, this.abortController.signal, () => this.tray!, () => this.scene.botanicalTones,
        () => this.pauseForGarden(), selectedMaterialId => {
          this.ui.setState({ selectedMaterialId, materialMenuOpen: false });
          this.ui.setStatus("Drag the cutting to the pins, or tap to place.");
        });
    }
    this.ui = createUIBindings({
      flowers: this.flowers,
      wood: this.wood,
      root,
      placeTap: this.config.placeTap,
      initialState: {
        bendVariant: uiVariant(this.bendVariant),
        bendStationsMode: this.bendStationsMode,
        selectedMaterialId: this.flowers ? "blossom-spray" : this.wood ? this.wood.initialMaterial : this.config.materialStudy === "white-pine" ? WHITE_PINE_ID : getMaterialDefinitions()[0]?.materialId ?? "flowering-branch",
      },
    });
    bindStudioTour(root, this.abortController.signal, () => { this.pauseForGarden(); this.ui.setState({ moreMenuOpen: false }); }, () => this.startReedPractice());
    this.reedLessonUI = bindReedLesson(root, this.abortController.signal, {
      start: () => this.startReedPractice(),
      prompt: step => this.setReedPrompt(step),
      leave: () => this.leaveReedPractice(),
      station: station => {
        if (!this.reedPractice || this.bendStationsMode !== "on") return;
        this.chooseBendStation(station);
        this.reedLessonUI.show("bend", this.bendStationPreference);
      },
      reset: () => this.resetPracticeBend(),
    });
    this.canvas = document.createElement("canvas");
    this.canvas.className = "scene-canvas";
    this.canvas.dataset.testid = "scene-canvas";
    this.canvas.setAttribute("aria-label", "Ikebana arrangement");
    this.ui.studio.append(this.canvas);
    this.studio = this.createStudio();

    this.replaceCoordinator(initial.plants, initial.successfulPlantOrdinal);
    if (!this.config.fresh && this.initialSaved) { this.restoreCamera(this.initialSaved.camera); this.cameraIsFree = true; }
    this.gardenUI = new GardenUI(root, new SceneGardenStore(this.storageKeys.garden, this.storageKeys.legacyGarden, undefined, this.config.materialStudy), {
      pause: () => this.pauseForGarden(),
      snapshot: () => this.arrangementSnapshot(),
      thumbnail: () => this.studio.captureThumbnail(),
      isViewing: () => Boolean(this.workingSession),
      view: (entry) => this.viewGardenEntry(entry),
      returnToWork: () => this.returnToWorkingBowl(),
      replace: (snapshot) => this.replaceWorkingBowl(snapshot),
      beginComparison: (left, right, canvases) => this.beginGardenComparisonView(left, right, canvases),
      syncComparison: (session) => this.syncGardenComparisonView(session),
      endComparison: () => this.endGardenComparisonView(),
      report: () => this.workbenchReport(),
    }, this.config.workbench, `${this.storageKeys.garden}:display-v1`, guestArrangements);
    {
      this.photograph = new Photograph(root, {
        pause: () => { this.pauseForGarden(); this.ui.setState({ moreMenuOpen: false }); },
        snapshot: () => this.arrangementSnapshot(),
        context: () => this.workingSession ? null : this.photoDraftContext,
        returnToArrange: () => { if (!this.workingSession) this.handleUICommand({ kind: "set-posture", posture: "arrange" }, new Event("photo-return")); },
        canKeep: () => !this.workingSession,
        keep: (snapshot, thumbnail, title) => this.gardenUI.keepPhotograph(snapshot, thumbnail, title),
      });
    }
    this.setupVesselUI();

  }

  private createStudio() {
    const studio = new ThreeStudio(this.canvas, {
      debugHitTargets: this.config.debug, pinnateDraw: this.config.pinnateDraw, fanLeafDraw: this.config.fanLeafDraw, surfaceDraw: this.config.surfaceDraw,
      vesselProfile: sceneProfile(this.scene), vesselAppearance: this.scene, botanicalTones: this.scene.botanicalTones, photoAdjustments: this.scene.photoAdjustments, photoLighting: this.scene.photoLighting, photoLightDirection: this.scene.photoLightDirection, stageLens: this.openingGuest ? "square" : true,
      placeCue: this.config.placeCue,
      onCanvasResize: () => this.onViewportChanged(),
    });
    studio.setPhotoStage(this.scene.backdropId, this.scene.perchId, this.scene.photoWallShadow);
    studio.setStemFibers(this.scene.stemFibers);
    return studio;
  }
  private applyScene(value: SceneSettings) {
    const next = validateScene(value), rebuild = next.layoutId !== this.scene.layoutId;
    this.scene = next; this.vesselAppearance = next; this.config.vesselProfile = sceneProfile(next);
    this.root.dataset.vesselStudy = next.layoutId;
    if (rebuild) { this.studio.dispose(); this.studio = this.createStudio(); this.measureStage(); }
    else { this.studio.setPhotoLighting(next.photoLighting, next.photoLightDirection); this.studio.setPhotoAdjustments(next.photoAdjustments); this.studio.setBotanicalTones(next.botanicalTones); this.studio.setVesselAppearance(next); this.studio.setPhotoStage(next.backdropId, next.perchId, next.photoWallShadow); this.studio.setStemFibers(next.stemFibers); }
    this.setupVesselUI();
  }
  private setupVesselUI() {
    if (this.workingBackdropUI) this.workingBackdropUI.update(this.scene.backdropId, !this.workingSession);
    else this.workingBackdropUI = new WorkingBackdropUI(this.root, this.scene.backdropId,
      () => { this.pauseForGarden(); this.ui.setState({ moreMenuOpen: false }); },
      backdropId => {
        const saved = this.changeScene(withPhotoWallShadow({ ...this.scene, backdropId }, !!this.scene.photoWallShadow));
        this.workingBackdropUI?.message(saved ? "Backdrop saved for this bowl." : "Could not save. Your previous backdrop is unchanged.");
      });
    if (this.botanicalTonesUI) this.botanicalTonesUI.update(this.scene.botanicalTones, !this.workingSession);
    else this.botanicalTonesUI = new BotanicalTonesUI(this.root, this.scene.botanicalTones,
      () => { this.pauseForGarden(); this.ui.setState({ moreMenuOpen: false }); },
      botanicalTones => this.changeScene(withBotanicalTones(this.scene, botanicalTones)),
      () => [...this.coordinator.getPresentationState().document.plants.values()].map(graph => graph.generatorVersion), Boolean(this.wood));
    if (this.vesselAppearanceUI) {
      this.vesselAppearanceUI.update(sceneProfile(this.scene).label, this.scene, this.scene.layoutId, !this.workingSession);
      return;
    }
    this.vesselAppearanceUI = new VesselAppearanceUI(this.root, sceneProfile(this.scene).label, this.scene,
      () => { this.pauseForGarden(); this.ui.setState({ moreMenuOpen: false }); },
      choice => this.changeScene({ ...this.scene, ...choice }),
      this.scene.layoutId, layoutId => this.changeScene({ ...this.scene, layoutId }));
    this.root.querySelector<HTMLButtonElement>("#vessel-appearance-open")!.disabled = Boolean(this.workingSession);
  }
  private changeScene(scene: SceneSettings) {
    if (this.workingSession) return false;
    this.pauseForGarden();
    const snapshot = this.arrangementSnapshot();
    if (!this.store.save(snapshot.successfulPlantOrdinal + 1, snapshot.plants, { scene, camera: snapshot.camera }, this.tray)) {
      this.ui.setStatus("Could not save the scene. Your previous setting is unchanged.", "warning");
      this.setupVesselUI(); return false;
    }
    this.markWorkingSaved();
    this.applyScene(scene); this.syncPresentation();
    return true;
  }
  private restoreCamera(camera: CameraPose) {
    this.suppressSave = true;
    try { this.coordinator.commandView("front", camera); } finally { this.suppressSave = false; }
  }

  start() {
    if (this.started || this.disposed) return;
    this.started = true;
    const options = { signal: this.abortController.signal };
    this.removeUIListener = this.ui.onCommand((command, event) => this.handleUICommand(command, event));
    this.canvas.addEventListener("pointerdown", (event) => this.handleCanvasPointerDown(event), options);
    this.canvas.addEventListener("pointerleave", () => { if (!this.gesture) this.clearHover(); }, options);
    this.canvas.addEventListener("wheel", this.onWheel, { ...options, passive: false });
    this.canvas.addEventListener("contextmenu", this.preventDefault, options);
    this.canvas.addEventListener("webglcontextlost", this.onContextLost, options);
    this.canvas.addEventListener("webglcontextrestored", this.onContextRestored, options);
    window.addEventListener("pointermove", this.onPointerMove, { ...options, passive: false, capture: true });
    window.addEventListener("pointerup", this.onPointerUp, { ...options, capture: true });
    window.addEventListener("pointercancel", this.onPointerCancel, { ...options, capture: true });
    window.addEventListener("lostpointercapture", this.onLostPointerCapture, { ...options, capture: true });
    document.addEventListener("visibilitychange", this.onVisibilityChange, options);
    window.addEventListener("pagehide", this.onPageHide, options);
    window.addEventListener("resize", this.onViewportChanged, options);
    window.addEventListener("orientationchange", this.onViewportChanged, options);
    window.addEventListener("keydown", (event) => this.handleKeyDown(event), options);
    window.addEventListener("blur", () => this.handleWindowBlur(), options);
    window.addEventListener("pointerdown", this.onWindowPointerDown, { ...options, capture: true });
    document.addEventListener("close", this.onDialogClose, { ...options, capture: true });
    window.visualViewport?.addEventListener("resize", this.onVisualViewportChanged, options);

    this.ui.setStatus(
      this.loadWarning
        ? "Saved work could not be opened."
        : this.bendStationsMode === "excluded"
          ? "Bend stations stay off while touch bend is active."
          : this.flowers ? (this.restored ? "Your study bowl is here." : "Choose a spray or place the cutting.")
          : this.wood ? (this.restored ? "Your study bowl is here." : "Choose a form or place the cutting.")
          : this.config.materialStudy === "white-pine"
            ? (this.restored ? "Your pine study bowl is here." : "White pine study · Place a cutting in this separate bowl.")
            : this.restored ? "Your arrangement is here." : "Place a cutting.",
      this.loadWarning ? "warning" : "quiet",
    );
    this.measureStage();
    // Web fonts can change the rail's height once; measure again then.
    void document.fonts?.ready.then(() => this.scheduleStageMeasure());
    this.syncPresentation();
    this.root.dataset.ready = "true";
    const entry = new URL(location.href);
    if (entry.searchParams.get("gallery") === "guests") this.gardenUI.openGuests();
    else if (!this.loadWarning && this.bendStationsMode === "on" && entry.hash === "#practice-bend") {
      // A deliberate link opens an isolated exercise once. Reload still returns to the working bowl.
      entry.hash = "";
      history.replaceState(history.state, "", entry);
      this.startReedPractice();
      this.setReedPrompt("bend");
    }
    if (this.wood && !this.config.workbench && !this.restored && !this.loadWarning && !this.reedPractice && !document.querySelector("dialog[open]")) {
      if (this.flowers && this.openingGuest && !this.initialSaved && this.gardenUI.openGuest(this.openingGuest)) {
        document.title = "Living Line · " + this.root.querySelector("#kept-title")!.textContent;
      } else if (this.flowers) this.flowers.open();
      else this.wood.open();
    }
    if (new URL(location.href).searchParams.get("test") === "1") this.installTestBridge();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.interruptActive("system-interruption", false);
    // Not the craft-critical commit path: a synchronous flush here is safe
    // and reduces the chance of losing a just-buffered telemetry write.
    this.telemetryStore.flush();
    this.abortController.abort();
    if (this.stageMeasureFrame != null) cancelAnimationFrame(this.stageMeasureFrame);
    this.stageMeasureFrame = null;
    this.removeUIListener?.();
    this.removeUIListener = null;
    this.endGardenComparisonView();
    this.photograph?.destroy();
    this.gardenUI?.destroy();
    this.vesselAppearanceUI?.destroy();
    this.workingBackdropUI?.destroy();
    this.botanicalTonesUI?.destroy();
    this.ui.destroy();
    this.studio.dispose();
    if (window.__IKEBANA_TEST__) delete window.__IKEBANA_TEST__;
  }

  private loadInitialDocument(saved = this.store.load()) {
    const empty = { plants: new Map<string, PlantGraph>(), successfulPlantOrdinal: 0 };
    if (this.config.fresh) return empty;
    if (!saved) return empty;
    try {
      const plants = new Map<string, PlantGraph>();
      for (const document of saved.plants) {
        const graph = fromCanonicalPlantGraph(document);
        assertValidPlantGraph(graph);
        if (plants.has(graph.id)) throw new Error(`Duplicate saved plant ${graph.id}`);
        plants.set(graph.id, graph);
      }
      const successfulPlantOrdinal = saved.nextSuccessfulOrdinal - 1;
      if (successfulPlantOrdinal < 0) throw new Error("Invalid saved plant ordinal");
      this.restored = plants.size > 0;
      return { plants, successfulPlantOrdinal };
    } catch {
      this.loadWarning = true;
      return empty;
    }
  }

  private replaceCoordinator(plants: ReadonlyMap<string, PlantGraph>, successfulPlantOrdinal: number, ownership: "working" | "practice" = "working") {
    let coordinator: Coordinator;
    const prevention = new StemPrevention(
      () => Boolean(this.ui.state?.preventStemOverlaps) && !this.workingSession,
      () => coordinator.getPresentationState().document.plants.values(),
    );
    coordinator = new TransactionCoordinator(
      createDomainAdapters(prevention, () => this.config.vesselProfile),
      {
        plants,
        camera: canonicalCameraPose("front"),
        selectedPlantId: null,
        successfulPlantOrdinal,
      },
      {
        autosaveCameraCommits: true,
        posture: "arrange",
        tool: "shape",
        view: "front",
        bendVariant: this.bendVariant,
        onChange: () => this.syncPresentation(),
        onCancel: (event) => {
          this.resolvePendingAcquisition("cancelled", event.reason);
        },
        beforeRecoveryCommit: (event) => {
          if (ownership === "practice") return true; // Practice checkpoints are memory-only.
          if (this.workingSession) return false;
          // Only Undo of the insertion returns the uncut offer. Removing a
          // cutting deliberately leaves its replacement on the tray.
          const prior = this.lastTrayInsertion;
          const tray = event.operation === "undo" && prior && !event.document.plants.has(prior.plantId)
            ? prior.before : this.tray;
          if (!this.saveWorkingPlants(event.document.plants, event.document.successfulPlantOrdinal, "proposal", tray)) return false;
          this.tray = tray;
          this.lastTrayInsertion = undefined;
          return true;
        },
        onAutosave: (event) => {
          if (ownership === "practice" || this.workingSession || this.suppressSave) return; // Garden viewing can never write the working bowl.
          if (this.tray && event.operation === "insert" && event.plantId) {
            const plant = event.document.plants.get(event.plantId)!;
            this.lastTrayInsertion = undefined;
            if (plant.generatorVersion === BLOSSOM_V3 || plant.generatorVersion === TRAY_REED) {
              this.lastTrayInsertion = { plantId: plant.id, before: this.tray };
              const bowl = event.document.plants.values();
              if (plant.generatorVersion === TRAY_REED) {
                this.tray = { ...this.tray, reeds: takeReed(this.tray.reeds, plant, bowl) };
                this.flowers?.afterReed();
              } else this.tray = takeFlower(this.tray, plant, bowl);
            }
          }
          const canonicalHash = this.hashDocument(event.document.plants, event.document.successfulPlantOrdinal);
          this.autosaveWrites.push({
            commitSequence: event.sequence,
            canonicalHash,
            transactionActive: this.coordinator.getDebugState().active !== null,
            reason: event.operation === "undo" || event.operation === "remove" ? event.operation : "commit",
          });
          // The committed botanical graph is the authority and must be
          // attempted first. Study telemetry is subordinate: if the graph
          // save fails (e.g. the shared per-origin quota is exhausted, in
          // part by accumulated telemetry), telemetry yields storage —
          // evict it and retry the graph save exactly once — before ever
          // reporting a save failure to the tester.
          // Recovery was persisted before replacing memory. Do not write it twice.
          if (event.operation !== "undo" && event.operation !== "remove" && event.operation !== "turn" && event.operation !== "twist") {
            this.saveWorkingPlants(event.document.plants, event.document.successfulPlantOrdinal);
          }
          // Recorded only after the graph save (and any eviction/retry) has
          // been fully attempted, and never allowed to block, delay, or fail it.
          if (event.domain === "graph") this.resolvePendingAcquisition("committed");
        },
      },
    );
    this.coordinator = coordinator;
    (this.preventionByCoordinator ??= new WeakMap()).set(coordinator, prevention);
  }

  private startReedPractice() {
    if (this.workingSession || this.reedPractice) return;
    this.cancelPlaceReadiness("interrupt");
    this.interruptActive("experiment-command", false);
    this.metrics.resetAttempt();
    this.ui.setState({ experimentPanelOpen: false, moreMenuOpen: false, editMenuOpen: false, materialMenuOpen: false, viewMenuOpen: false });
    this.reedPractice = {
      working: this.coordinator, branch: this.selectedBranchId, cameraIsFree: this.cameraIsFree,
      bendVariant: this.bendVariant, stations: this.bendStationsMode, station: this.bendStationPreference,
      ui: { ...this.ui.state }, lastSaveSucceeded: this.lastSaveSucceeded,
    };
    this.cameraIsFree = false;
    this.bendVariant = "bead";
    this.bendStationsMode = "off";
    this.bendStationPreference = DEFAULT_BEND_STATION;
    this.seatPracticeReed();
    this.ui.setState({ posture: "arrange", tool: "shape", cameraMode: "orbit", bendVariant: "fixed-bead",
      selectedMaterialId: "reed", trayEnabled: false, workingSavePending: false, canRetryWorkingSave: false });
    this.ui.setStatus("Practice bowl · nothing is saved.");
    this.reedLessonUI.show("lean");
    this.reedLessonUI.open();
    this.syncPresentation();
    this.measureStage();
  }

  private seatPracticeReed() {
    const reed = createReed("practice-reed", 8278, keyboardPlantingPoint(1, this.config.vesselProfile));
    this.assignSelectedBranch(reed.rootBranchId);
    this.replaceCoordinator(new Map([[reed.id, reed]]), 1, "practice");
    this.coordinator.commandSelection(reed.id);
  }

  private resetPracticeBend() {
    if (!this.reedPractice || this.bendStationsMode !== "on") return;
    this.interruptActive("experiment-command", false);
    // Replace only the disposable coordinator. Same seed, same vessel, same front camera.
    this.cameraIsFree = false;
    this.seatPracticeReed();
    this.setReedPrompt("bend");
    this.ui.setStatus("Practice reed reset.");
  }

  private setReedPrompt(step: ReedPrompt) {
    if (!this.reedPractice) return;
    this.interruptActive("posture-command", false);
    const study = step === "bend" && this.reedPractice.stations === "on";
    this.bendStationsMode = study ? "on" : "off";
    const posture = step === "look" ? "step-back" : "arrange";
    this.coordinator.commandPosture(posture);
    this.ui.setState({ posture });
    this.reedLessonUI.show(step, study ? this.bendStationPreference : undefined);
    this.syncPresentation();
    this.measureStage();
  }

  private leaveReedPractice() {
    const saved = this.reedPractice;
    if (!saved) return;
    this.interruptActive("experiment-command", false);
    this.coordinator = saved.working;
    this.selectedBranchId = saved.branch;
    this.cameraIsFree = saved.cameraIsFree;
    this.bendVariant = saved.bendVariant;
    this.bendStationsMode = saved.stations;
    this.bendStationPreference = saved.station;
    this.lastSaveSucceeded = saved.lastSaveSucceeded;
    this.reedPractice = null;
    this.ui.setState(saved.ui);
    this.reedLessonUI.close();
    this.ui.setStatus("Back at your bowl.");
    this.syncPresentation();
    this.measureStage();
  }

  private saveWorkingPlants(plants: ReadonlyMap<string, PlantGraph>, ordinal: number, phase: "committed" | "proposal" = "committed", tray = this.tray) {
    const canonical = [...plants.values()]
      .sort((left, right) => left.id.localeCompare(right.id)).map(toCanonicalPlantGraph);
    this.lastSaveSucceeded = this.store.save(ordinal + 1, canonical, undefined, tray);
    if (!this.lastSaveSucceeded) {
      this.telemetryStore.clear();
      this.lastSaveSucceeded = this.store.save(ordinal + 1, canonical, undefined, tray);
    }
    if (this.lastSaveSucceeded) this.markWorkingSaved();
    else {
      // A rejected save-first proposal did not change memory. It must neither
      // invent an unsaved change nor forget an earlier failed autosave.
      if (phase === "committed") this.workingSavePending = true;
      this.syncWorkingSaveFeedback();
      this.ui.setStatus(phase === "proposal" ? "Could not save this change." : "Change kept in this session.", phase === "proposal" ? "warning" : "quiet");
    }
    return this.lastSaveSucceeded;
  }

  private syncWorkingSaveFeedback() {
    this.ui.setState({ workingSavePending: Boolean(this.workingSavePending), canRetryWorkingSave: Boolean(this.workingSavePending) && !this.workingSession });
  }

  private markWorkingSaved() {
    this.lastSaveSucceeded = true;
    this.workingSavePending = false;
    this.syncWorkingSaveFeedback();
  }

  private retryWorkingSave() {
    if (this.workingSession) {
      this.ui.setStatus("Return to your working bowl before retrying its save.", "warning");
      return;
    }
    if (!this.workingSavePending) return;
    this.cancelPlaceReadiness("interrupt");
    this.interruptActive("view-command", false);
    const document = this.coordinator.getDocumentSnapshot();
    if (this.saveWorkingPlants(document.plants, document.successfulPlantOrdinal)) {
      this.ui.setStatus("Working bowl saved on this device.");
      if (typeof this.ui.focusStatus === "function") this.ui.focusStatus();
    }
  }

  private recoverWorkingEdit(operation: "undo" | "remove") {
    if (this.workingSession) return;
    this.cancelPlaceReadiness("interrupt");
    this.interruptActive("view-command", false);
    this.metrics.resetAttempt();
    this.ui.setState({ editMenuOpen: false, materialMenuOpen: false, viewMenuOpen: false });
    const result = operation === "undo"
      ? this.coordinator.commandUndo()
      : this.coordinator.commandRemoveSelected();
    if (!result.ok) {
      if (result.reason === "save-failed") this.ui.setStatus("Could not save this change. Your bowl is unchanged.", "warning");
      return;
    }
    const document = this.coordinator.getDocumentSnapshot();
    const selected = document.selectedPlantId ? document.plants.get(document.selectedPlantId) : undefined;
    const branch = this.selectedBranchId ? selected?.branches.get(this.selectedBranchId) : undefined;
    this.assignSelectedBranch(branch?.active ? branch.id : selected?.rootBranchId ?? null);
    if (!this.facingPart(selected)) this.facingByCoordinator?.delete(this.coordinator);
    this.ui.setStatus(operation === "undo" ? "Last edit undone." : "Cutting removed. Undo can bring it back.");
    this.syncPresentation();
  }

  private facingPart(graph: PlantGraph | undefined | null) {
    const target = this.facingByCoordinator?.get(this.coordinator);
    if (!graph || target?.plantId !== graph.id) return null;
    const organ = twistableOrgan(graph, target.organId);
    return organ && organ.branchId === this.selectedBranchId ? organ : null;
  }

  private twistWorkingPart(direction: "left" | "right") {
    if (this.workingSession || this.gesture || this.coordinator.getDebugState().active) return;
    this.cancelPlaceReadiness("interrupt");
    const doc = this.coordinator.getDocumentSnapshot();
    const part = this.facingPart(doc.selectedPlantId ? doc.plants.get(doc.selectedPlantId) : null);
    if (!part) return;
    const result = this.coordinator.commandTwistSelected(snapshot =>
      twistOrgan(snapshot, part.id, (direction === "left" ? -1 : 1) * Math.PI / 12));
    if (!result.ok) {
      if (result.reason === "save-failed") this.ui.setStatus("Could not save this twist. Your bowl is unchanged.", "warning");
      return;
    }
    this.ui.setStatus("Twisted on its stalk. Undo reverses this step.");
    this.syncPresentation();
  }

  private turnWorkingCutting(direction: "left" | "right") {
    if (this.workingSession) return;
    this.cancelPlaceReadiness("interrupt");
    this.interruptActive("view-command", false);
    this.metrics.resetAttempt();
    const prevention = this.preventionByCoordinator.get(this.coordinator);
    if (!prevention) return;
    const sequence = this.coordinator.getDebugState().commitSequence;
    const radians = (direction === "left" ? -1 : 1) * Math.PI / 12;
    const result = this.coordinator.commandTurnSelected(snapshot => prevention.turn(snapshot, radians));
    if (!result.ok) {
      if (result.reason === "save-failed") this.ui.setStatus("Could not save this change. Your bowl is unchanged.", "warning");
      return;
    }
    const changed = this.coordinator.getDebugState().commitSequence !== sequence;
    const reason = prevention.feedback.reason;
    const stopped = reason !== "clear";
    this.ui.setStatus(reason !== "clear"
      ? PREVENTION_MESSAGES[reason]
      : changed ? "Cutting turned. Undo reverses this step." : "Cutting unchanged.", stopped ? "warning" : "quiet");
    this.syncPresentation();
  }

  private handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (this.reedPractice && !this.coordinator.getDebugState().active) {
        event.preventDefault();
        this.leaveReedPractice();
        return;
      }
      if (this.coordinator.getDebugState().active) this.interruptActive("explicit-cancel");
      // A menu that already consumed Escape keeps a ready cutting. Otherwise
      // Escape cancels readiness and does not seat it.
      if (!event.defaultPrevented) this.cancelPlaceReadiness("escape");
      return;
    }
    if (event.defaultPrevented || event.repeat || !(event.ctrlKey || event.metaKey)
      || event.altKey || event.shiftKey || event.key.toLowerCase() !== "z") return;
    // Leave text editing and all modal workflows to their own keyboard behavior.
    const target = event.target as HTMLElement | null;
    if (target?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox']")
      || this.workingSession || this.root.querySelector("dialog[open], [role='dialog']:not([hidden])")) return;
    if (this.coordinator.getDebugState().active) {
      event.preventDefault();
      this.interruptActive("explicit-cancel");
    } else if (this.coordinator.canUndo()) {
      event.preventDefault();
      this.recoverWorkingEdit("undo");
    }
  }

  private pauseForGarden() {
    this.interruptActive("posture-command", false);
    this.cancelPlaceReadiness("interrupt");
    this.suppressPlantingCue = true;
    this.syncPlantingCue();
    this.metrics.resetAttempt();
    // The modal interrupts editing but does not change the working posture.
    // Viewing a kept entry uses its own read-only Step Back coordinator below.
    this.ui.setState({ experimentPanelOpen: false, viewMenuOpen: false, materialMenuOpen: false, editMenuOpen: false });
    this.syncPresentation();
  }

  private arrangementSnapshot(): ArrangementSnapshot {
    const document = this.coordinator.getDocumentSnapshot();
    return validateArrangement({
      plants: [...document.plants.values()].map(toCanonicalPlantGraph),
      successfulPlantOrdinal: document.successfulPlantOrdinal,
      camera: document.camera, scene: this.scene,
    }, Infinity);
  }

  private viewGardenEntry(entry: GardenEntry) {
    const snapshot = validateArrangement(entry.arrangement);
    this.pauseForGarden();
    if (!this.workingSession) this.workingSession = {
      coordinator: this.coordinator, selectedBranchId: this.selectedBranchId, cameraIsFree: this.cameraIsFree, scene: structuredClone(this.scene),
    };
    this.applyScene(snapshot.scene ?? DEFAULT_SCENE);
    this.assignSelectedBranch(null);
    this.replaceCoordinator(new Map(snapshot.plants.map((plant) => [plant.id, fromCanonicalPlantGraph(plant)])), snapshot.successfulPlantOrdinal);
    this.coordinator.commandPosture("step-back");
    if (this.openingGuest) this.scheduleStageMeasure();
    this.cameraIsFree = true;
    this.restoreCamera(snapshot.camera);
    this.ui.setState({ posture: "step-back", tool: "shape", trayEnabled: false, materialMenuOpen: false });
    this.ui.setStatus("A kept moment. Orbit or pan to look; make a copy to change it.");
    this.syncWorkingSaveFeedback();
    this.syncPresentation();
  }

  private returnToWorkingBowl() {
    if (!this.workingSession) return;
    this.interruptActive("system-interruption", false);
    const saved = this.workingSession;
    this.workingSession = null;
    if (this.openingGuest) this.scheduleStageMeasure();
    this.applyScene(saved.scene);
    this.coordinator = saved.coordinator;
    this.assignSelectedBranch(saved.selectedBranchId);
    this.cameraIsFree = saved.cameraIsFree;
    this.ui.setState({ posture: this.coordinator.getDebugState().posture, tool: this.coordinator.getDebugState().tool, trayEnabled: true });
    this.ui.setStatus("Your working bowl is here.");
    this.syncWorkingSaveFeedback();
    this.syncPresentation();
  }

  /** Shows two kept entries under one transient camera. Does not write or replace the working bowl. */
  private beginGardenComparisonView(
    left: GardenEntry,
    right: GardenEntry,
    canvases: { left: HTMLCanvasElement; right: HTMLCanvasElement },
  ): GardenComparison {
    this.endGardenComparisonView();
    const session = beginGardenComparison([left, right], left.id, right.id);
    const viewports = this.createComparisonViewports(canvases, [left, right]);
    try {
      presentComparison(session, viewports[0], viewports[1]);
    } catch (error) {
      for (const viewport of viewports) viewport.destroy();
      throw error;
    }
    this.gardenComparison = { session, viewports };
    return session;
  }

  private syncGardenComparisonView(session: GardenComparison): GardenComparison {
    const current = this.gardenComparison;
    if (!current) throw new Error("Open a comparison before changing its view.");
    const next = withSharedCamera(current.session, session.camera);
    applyMatchedCamera(next, current.viewports[0], current.viewports[1]);
    current.session = next;
    return next;
  }

  private endGardenComparisonView() {
    const current = this.gardenComparison;
    this.gardenComparison = null;
    current?.viewports.forEach((viewport) => viewport.destroy());
  }

  private createComparisonViewports(
    canvases: { left: HTMLCanvasElement; right: HTMLCanvasElement }, entries: [GardenEntry, GardenEntry],
  ): [ComparisonViewport, ComparisonViewport] {
    const left = createStudioComparisonViewport(canvases.left, sceneProfile(entries[0].arrangement.scene), entries[0].arrangement.scene ?? DEFAULT_SCENE);
    try {
      return [left, createStudioComparisonViewport(canvases.right, sceneProfile(entries[1].arrangement.scene), entries[1].arrangement.scene ?? DEFAULT_SCENE)];
    } catch (error) {
      left.destroy();
      throw error;
    }
  }

  /** Explicit bowl replacement, separate from gesture commits. Persist first;
   * a failed write must not destroy the current in-memory working bowl. */
  private replaceWorkingBowl(value: ArrangementSnapshot | null) {
    this.interruptActive("system-interruption", false);
    const snapshot = value ? validateArrangement(value) : {
      plants: [], successfulPlantOrdinal: this.coordinator.getDebugState().successfulPlantOrdinal,
      camera: canonicalCameraPose("front"),
    };
    if (this.workingSession) throw new Error("Return to the working bowl before replacing it.");
    if (!this.config.workbench) snapshot.successfulPlantOrdinal = Math.max(snapshot.successfulPlantOrdinal, this.coordinator.getDebugState().successfulPlantOrdinal);
    const nextTray = this.tray && freshFlowers(snapshot.plants);
    if (!this.store.save(snapshot.successfulPlantOrdinal + 1, snapshot.plants, { scene: snapshot.scene ?? (value ? DEFAULT_SCENE : this.scene), camera: snapshot.camera }, nextTray)) throw new Error("The new bowl could not be saved. Your current bowl is unchanged.");
    this.tray = nextTray;
    this.lastTrayInsertion = undefined;
    this.markWorkingSaved();
    this.photoDraftContext++;
    this.applyScene(snapshot.scene ?? (value ? DEFAULT_SCENE : this.scene));
    const loaded = getLastWorkbenchFixtureLoad();
    if (!value || !loaded || !fixtureLoadIdentitiesMatch(loaded, snapshot)) clearLastWorkbenchFixtureLoad();
    this.assignSelectedBranch(null);
    this.cameraIsFree = value !== null;
    this.metrics.resetAttempt();
    this.replaceCoordinator(new Map(snapshot.plants.map((plant) => [plant.id, fromCanonicalPlantGraph(plant)])), snapshot.successfulPlantOrdinal);
    this.restoreCamera(snapshot.camera);
    this.ui.setState({ posture: "arrange", tool: "shape", trayEnabled: true, viewMenuOpen: false, materialMenuOpen: false });
    this.ui.setStatus(value ? "A working copy. Your kept arrangement stays as it was." : "A fresh bowl. Place a cutting.");
    this.syncPresentation();
  }

  private workbenchReport() {
    this.pauseForGarden();
    const snapshot = this.arrangementSnapshot();
    const rect = this.canvas.getBoundingClientRect();
    const renderer = this.studio.getRendererStats();
    const visual = typeof window !== "undefined" ? window.visualViewport : null;
    return createWorkbenchReport({
      mode: this.config.workbench ? "workbench" : "player",
      capturedAt: new Date().toISOString(),
      snapshot,
      loadedFixture: getLastWorkbenchFixtureLoad(),
      renderer,
      presentation: this.studio.getPresentationInventory(),
      capture: describeWorkbenchCaptureEnvironment({
        cssViewport: { width: rect.width, height: rect.height },
        drawingBuffer: renderer.drawingBuffer,
        devicePixelRatio: window.devicePixelRatio || 1,
        rendererPixelRatio: renderer.pixelRatio,
        rendererPixelRatioCap: renderer.pixelRatioCap,
        browserWindow: { width: window.innerWidth, height: window.innerHeight },
        visualViewport: visual
          ? { width: visual.width, height: visual.height, scale: visual.scale }
          : null,
        userAgent: navigator.userAgent,
        camera: snapshot.camera,
      }),
    });
  }

  private handleUICommand(command: UICommand, sourceEvent: Event) {
    if (this.reedPractice) return; // The practice rail owns commands; studio menus remain out of reach.
    this.sound.unlock();
    if (this.workingSession && (command.kind === "set-posture" && command.posture === "arrange"
      || ["set-tool", "begin-material-drag", "activate-material", "select-material", "set-bend-variant", "undo-edit", "remove-cutting", "turn-cutting", "twist-organ", "arm-material-pointer"].includes(command.kind))) {
      this.ui.setStatus("This is a kept arrangement. Make a working copy to change it.");
      return;
    }
    switch (command.kind) {
      case "retry-working-save": {
        this.retryWorkingSave();
        break;
      }
      case "set-more-menu": {
        this.interruptActive("view-command", false);
        this.ui.setState({ moreMenuOpen: command.open, editMenuOpen: false, viewMenuOpen: false, materialMenuOpen: false, experimentPanelOpen: false });
        break;
      }
      case "set-edit-menu": {
        this.interruptActive("view-command", false);
        this.ui.setState({ editMenuOpen: command.open, viewMenuOpen: false, materialMenuOpen: false, experimentPanelOpen: false });
        break;
      }
      case "undo-edit":
      case "remove-cutting": {
        this.recoverWorkingEdit(command.kind === "undo-edit" ? "undo" : "remove");
        break;
      }
      case "twist-organ": {
        this.twistWorkingPart(command.direction);
        break;
      }
      case "turn-cutting": {
        this.turnWorkingCutting(command.direction);
        break;
      }
      case "stop-and-look": {
        this.facingByCoordinator?.delete(this.coordinator);
        this.cancelPlaceReadiness("interrupt");
        this.interruptActive("posture-command");
        this.metrics.resetAttempt();
        this.coordinator.commandPosture("step-back");
        this.ui.setState({ posture: "step-back", experimentPanelOpen: false, viewMenuOpen: false, materialMenuOpen: false });
        this.ui.setStatus("Let it rest. What would another change add? Return to Arrange whenever you wish.");
        break;
      }
      case "set-posture": {
        this.facingByCoordinator?.delete(this.coordinator);
        this.cancelPlaceReadiness("interrupt");
        this.interruptActive("posture-command");
        // A miss recorded under the old posture must never attach to a hit
        // recorded after this boundary.
        this.metrics.resetAttempt();
        this.coordinator.commandPosture(command.posture);
        this.ui.setState({ posture: command.posture, materialMenuOpen: false });
        this.ui.setStatus(command.posture === "step-back" ? this.cameraModeHint() : "Touch the material.");
        break;
      }
      case "set-tool": {
        this.facingByCoordinator?.delete(this.coordinator);
        this.cancelPlaceReadiness("interrupt");
        this.interruptActive("tool-command");
        // Same context-boundary rule as posture, for the shape/prune tool.
        this.metrics.resetAttempt();
        this.coordinator.commandTool(command.tool);
        this.ui.setState({ tool: command.tool });
        this.ui.setStatus(command.tool === "shape" ? "Shape the line." : "Choose where to cut.");
        break;
      }
      case "set-camera-mode": {
        if (this.coordinator.getDebugState().posture !== "step-back") return;
        this.interruptActive("view-command");
        this.metrics.resetAttempt();
        this.ui.setState({ cameraMode: command.cameraMode });
        this.ui.setStatus(this.cameraModeHint());
        break;
      }
      case "set-view": {
        this.interruptActive("view-command");
        // Same context-boundary rule as posture/tool/variant: a canonical
        // view change must not let a miss from the old view attach to a
        // hit recorded after it.
        this.metrics.resetAttempt();
        this.cameraIsFree = false;
        this.coordinator.commandView(command.view, canonicalCameraPose(command.view));
        this.ui.setState({ view: command.view });
        this.ui.setStatus(command.view === "front" ? "Front." : command.view === "above" ? "Above." : "Three-quarter.");
        break;
      }
      case "set-stem-prevention": {
        this.cancelPlaceReadiness("interrupt");
        this.interruptActive("experiment-command", false);
        this.ui.setState({ preventStemOverlaps: command.enabled, viewMenuOpen: false });
        this.ui.setStatus(command.enabled
          ? "Stem protection study on. Existing overlaps can move freely."
          : "Stem protection off. Shape freely.");
        this.syncPresentation();
        break;
      }
      case "set-stem-overlaps": {
        this.interruptActive("view-command", false);
        this.ui.setState({ showStemOverlaps: command.visible, viewMenuOpen: false });
        this.ui.setStatus(command.visible
          ? "Angular brackets mark possible stem overlaps. They are not drag handles. Orbit to inspect."
          : "Stem overlap inspection off.");
        this.syncPresentation();
        break;
      }
      case "set-view-menu": {
        // A second pointer can open this while the first holds a branch.
        // Cancel before exposing camera choices; opening never moves the view.
        this.interruptActive("view-command");
        this.ui.setState({ viewMenuOpen: command.open, experimentPanelOpen: false, materialMenuOpen: false });
        break;
      }
      case "set-material-menu": {
        // Opening, changing, or closing the picker cancels first. Closing
        // never restores a cancelled preview.
        this.interruptActive("view-command");
        this.ui.setState({
          materialMenuOpen: command.open,
          viewMenuOpen: false,
          experimentPanelOpen: false,
        });
        break;
      }
      case "choose-reed-stock": {
        if (this.workingSession || !this.ui.state.trayEnabled || this.ui.state.selectedMaterialId !== "reed") break;
        this.cancelPlaceReadiness("interrupt");
        this.interruptActive("view-command", false);
        this.ui.setState({ reedStock: command.stock });
        break;
      }
      case "select-material": {
        this.cancelPlaceReadiness("interrupt");
        this.interruptActive("view-command");
        this.ui.setState({
          selectedMaterialId: command.materialId,
          materialMenuOpen: false,
          viewMenuOpen: false,
          experimentPanelOpen: false,
        });
        this.ui.setStatus("Drag the selected cutting to the pins.");
        break;
      }
      case "set-bend-variant": {
        this.cancelPlaceReadiness("interrupt");
        const transactionActive = this.coordinator.getDebugState().active !== null;
        // Cancel while bend-stations recording is still suppressed, then hide
        // station controls before the coordinator enters touch behavior.
        this.interruptActive("experiment-command");
        this.bendVariant = domainVariant(command.bendVariant);
        this.bendStationsMode = bendStationsMode(this.bendStationsRequested, this.bendVariant);
        this.ui.setState({
          bendVariant: command.bendVariant,
          bendStationsMode: this.bendStationsMode,
          bendStationChoices: [],
          bendStationSelected: null,
        });
        this.metrics.setBendVariant(this.bendVariant);
        this.coordinator.commandBendVariant(this.bendVariant);
        history.replaceState(null, "", urlForBendVariant(this.bendVariant));
        if (!transactionActive) {
          this.ui.setStatus(this.bendVariant === "touch"
            ? this.bendStationsMode === "excluded"
              ? "Bend stations stay off while touch bend is active."
              : "Bend where you touch."
            : "Use the pale bend point.");
        }
        break;
      }
      case "set-bend-station": {
        this.chooseBendStation(command.station);
        break;
      }
      case "set-experiment-panel": {
        this.cancelPlaceReadiness("interrupt");
        this.interruptActive("experiment-command");
        this.ui.setExperimentPanelOpen(command.open);
        break;
      }
      case "begin-material-drag": {
        if (!(sourceEvent instanceof PointerEvent)) return;
        this.beginMaterialDrag(command, sourceEvent);
        break;
      }
      case "arm-material-pointer": {
        if (!this.config.placeTap || !(sourceEvent instanceof PointerEvent)) return;
        if (this.gesture || this.placeArm || this.coordinator.getDebugState().posture !== "arrange") return;
        const capture = this.materialCaptureElement(sourceEvent)
          ?? this.ui.root.querySelector<HTMLElement>("[data-material-id]");
        if (!capture) return;
        this.placeArm = {
          pointerId: command.pointerId,
          origin: "card",
          materialId: command.materialId,
          x: command.clientX,
          y: command.clientY,
          capture,
          exceeded: false,
          canvasSize: this.currentCanvasSize(),
          projection: this.currentProjection(),
        };
        // Capture before the 8px decision. Otherwise the browser can take the
        // touch for scrolling and cancel the drag that follows.
        this.capturePointer(capture, command.pointerId);
        break;
      }
      case "cancel-place": {
        this.cancelPlaceReadiness("cancel");
        break;
      }
      case "activate-material": {
        const ordinalBeforeKeyboard = this.coordinator.getDebugState().successfulPlantOrdinal;
        this.activateMaterial(command.materialId);
        if (this.coordinator.getDebugState().successfulPlantOrdinal !== ordinalBeforeKeyboard) {
          this.endPlaceReadiness();
        }
        break;
      }
      case "export-telemetry": {
        this.cancelPlaceReadiness("interrupt");
        // Export is persistent chrome, exactly like the other experiment-panel
        // commands: it cancels any active transaction first (which resolves
        // that acquisition as "cancelled", never leaving it as a silent
        // in-progress commit) and only then proceeds.
        this.interruptActive("experiment-command");
        void this.exportTelemetry();
        break;
      }
    }
  }

  private beginMaterialDrag(
    command: Extract<UICommand, { kind: "begin-material-drag" }>,
    event: PointerEvent,
    captureOverride?: HTMLElement,
  ) {
    if (this.gesture || this.coordinator.getDebugState().posture !== "arrange") return;
    const prepared = this.prepareMaterialInsertion(command.materialId);
    if (!prepared) return;
    const reservation = {
      ordinal: prepared.ordinal,
      plantId: prepared.plantId,
      seed: prepared.seed,
      graph: prepared.graph,
    };
    const intersection = this.studio.intersectKenzanPlane(command.clientX, command.clientY);
    const input = placementInputFromIntersection(intersection);
    const capture = captureOverride ?? this.materialCaptureElement(event);
    if (!capture) return;
    const gesture: InsertGesture = {
      kind: "insert",
      materialId: command.materialId,
      owner: command.pointerId,
      capture,
      acquisitionHash: this.canonicalHash(),
      plantId: prepared.plantId,
      pendingVisible: intersection !== null,
    };
    this.setGesture(gesture);
    this.capturePointer(capture, command.pointerId);
    const result = this.coordinator.beginInsert(
      command.pointerId,
      reservation,
      {},
      input,
    );
    if (!result.ok) {
      this.gesture = null;
      this.releasePointer(capture, command.pointerId);
      return;
    }
    this.trackAcquisition({
      posture: "arrange",
      tool: "shape",
      result: "hit",
      operation: "insert",
      materialId: command.materialId,
      inputMethod: "pointer",
      region: screenRegion(command.clientY),
    });
    this.ui.setStatus(this.placementStatus(input.valid));
  }

  private activateMaterial(materialId: string) {
    if (this.gesture || this.placeArm || this.coordinator.getDebugState().posture !== "arrange") return;
    const prepared = this.prepareMaterialInsertion(materialId);
    if (!prepared) return;
    const reservation = {
      ordinal: prepared.ordinal,
      plantId: prepared.plantId,
      seed: prepared.seed,
      graph: prepared.graph,
    };
    const angle = (prepared.ordinal - 1) * 2.399963;
    const radius = Math.min(0.86, Math.sqrt(Math.max(0, prepared.ordinal - 1)) * 0.28);
    const base = this.config.vesselProfile ? keyboardPlantingPoint(prepared.ordinal, this.config.vesselProfile)
      : { x: Math.sin(angle) * radius, y: 0.55, z: Math.cos(angle) * radius };
    const owner = `keyboard-${prepared.ordinal}`;
    const started = this.coordinator.beginInsert(
      owner,
      reservation,
      {},
      { base, valid: true },
    );
    if (!started.ok) return;
    this.trackAcquisition({
      posture: "arrange",
      tool: "shape",
      result: "hit",
      operation: "insert",
      materialId,
      inputMethod: "keyboard",
      region: "top",
    });
    this.lastSaveSucceeded = true;
    const blockedByProtection = this.activePreventionFeedback()?.reason === "insertion";
    const released = this.coordinator.release(owner);
    if (!released.ok) return;
    const seatedGraph = this.coordinator.getDocumentSnapshot().plants.get(prepared.plantId);
    if (!seatedGraph) {
      this.resolvePendingAcquisition("declined");
      this.ui.setStatus(blockedByProtection ? PREVENTION_MESSAGES.insertion : "No clear seat here. Drag the cutting to another pin.");
      return;
    }
    this.facingByCoordinator?.delete(this.coordinator);
    this.assignSelectedBranch(seatedGraph ? selectedBranchIdForSeatedGraph(seatedGraph) : null);
    this.sound.seat();
    if (this.lastSaveSucceeded) this.ui.setStatus(this.seatingHint(seatedGraph));
    this.syncPresentation();
  }

  private seatingHint(graph?: PlantGraph) {
    if (this.bendVariant === "touch") return "Drag to aim. Bend the middle of a selected branch.";
    const root = graph?.branches.get(graph.rootBranchId);
    if (graph && root && this.bendStationsMode === "off" && pairedRings(graph, root).length) {
      return "Drag either ring to bend. The outer ring shapes just the end.";
    }
    return "Drag a branch to aim. Use the pale point to bend.";
  }

  private onCanvasPointerDown = (event: PointerEvent) => {
    this.handleCanvasPointerDown(event);
  };

  private handleCanvasPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    event.preventDefault();
    this.sound.unlock();
    if (this.gesture) {
      if (this.gesture.kind === "camera") this.addCameraPointer(event);
      return;
    }
    // A held card/scene tap has the same single-owner rule as an edit.
    if (this.placeArm) return;
    if (this.placeReadyMaterialId && this.config.placeTap) {
      // A press that is only closing a menu must not seat the ready cutting.
      if (this.chromeDismissPress || this.coordinator.getDebugState().posture !== "arrange" || this.workingSession) return;
      event.preventDefault();
      this.placeArm = {
        pointerId: event.pointerId,
        origin: "scene",
        materialId: this.placeReadyMaterialId,
        x: event.clientX,
        y: event.clientY,
        capture: this.canvas,
        exceeded: false,
        canvasSize: this.currentCanvasSize(),
        projection: this.currentProjection(),
      };
      this.capturePointer(this.canvas, event.pointerId);
      return;
    }
    this.clearHover();
    const debug = this.coordinator.getDebugState();
    if (debug.posture === "step-back") {
      this.beginCamera(event);
      return;
    }

    const candidate = this.studio.collectHitCandidates(event.clientX, event.clientY)[0] ?? null;
    if (!candidate) {
      this.trackAcquisition({
        posture: "arrange",
        tool: debug.tool,
        result: "miss",
        region: screenRegion(event.clientY),
      });
      this.ui.setStatus(debug.tool === "prune"
        ? "Touch a stem or flower to preview a cut."
        : "Touch a stem to aim, or its pale point to bend. Step Back moves the view.");
      return;
    }

    const operation = this.operationForCandidate(candidate);
    if (operation === "cut") {
      this.beginPrune(event, candidate);
      return;
    }
    if (operation === "base") {
      this.beginBase(event, candidate);
      return;
    }
    if (operation === "bend") {
      this.beginBend(event, candidate, candidate.materialDistance);
      return;
    }
    this.beginAim(event, candidate);
  };

  private operationForCandidate(candidate: HitCandidate): "aim" | "bend" | "base" | "cut" {
    if (this.coordinator.getDebugState().tool === "prune") return "cut";
    if (candidate.kind === "base") return "base";
    return candidate.kind === "bend" || this.shouldTouchBend(candidate) ? "bend" : "aim";
  }

  private clearHover() {
    if (!this.hovering) return;
    this.hovering = false;
    this.studio.setCutPreview(null);
    this.ui.setCraftCue(null);
    if (this.ui.state.showStemOverlaps) this.syncStemOverlaps();
  }

  /** Hover is observational: no selection, acquisition, telemetry or save. */
  private updateHover(event: PointerEvent) {
    const debug = this.coordinator.getDebugState();
    if (event.pointerType === "touch" || event.buttons !== 0 || event.target !== this.canvas
      || debug.posture !== "arrange" || this.ui.state.experimentPanelOpen || this.ui.state.viewMenuOpen
      || this.ui.state.materialMenuOpen || this.ui.state.editMenuOpen) {
      this.clearHover();
      return;
    }
    const candidate = this.studio.collectHitCandidates(event.clientX, event.clientY)[0];
    const graph = candidate ? this.coordinator.getDocumentSnapshot().plants.get(candidate.plantId) : null;
    const branch = graph?.branches.get(candidate?.branchId ?? "");
    if (!candidate || !graph || !branch?.active) {
      this.clearHover();
      return;
    }
    this.hovering = true;
    const operation = this.operationForCandidate(candidate);
    if (operation === "cut") {
      const plan = previewPrune(graph, branch.id, candidate.materialDistance);
      this.studio.setCutPreview({ plantId: graph.id, plan });
      this.ui.setCraftCue(cutCue(graph, plan, false));
      if (this.ui.state.showStemOverlaps) this.syncStemOverlaps({ plantId: graph.id, plan });
    } else {
      this.studio.setCutPreview(null);
      this.ui.setCraftCue(shapeCue(branch, operation, false, graph));
      if (this.ui.state.showStemOverlaps) this.syncStemOverlaps();
    }
  }

  private beginAim(event: PointerEvent, candidate: HitCandidate) {
    const graph = this.coordinator.getDocumentSnapshot().plants.get(candidate.plantId);
    const branch = graph?.branches.get(candidate.branchId);
    if (!graph || !branch?.active) return;
    // A visible organ or branch-bound blade supplies the part actually touched,
    // not its hidden attachment/centreline lever. Ordinary tubes omit aimPoint.
    const surfaceGrip = candidate.aimPoint
      ? Object.freeze({ ...candidate.aimPoint }) : undefined;
    const grabbedPoint = surfaceGrip ?? sampleBranch(branch, candidate.materialDistance).position;
    const headTilt = surfaceGrip && singleFlowerHead(graph, branch.id, candidate.organId)
      ? { frame: captureFlowerHeadTilt(this.studio.getCameraAxes()), startClientX: event.clientX, startClientY: event.clientY }
      : undefined;
    const plane = this.studio.cameraFacingPlaneThrough(grabbedPoint);
    const startPlaneHit = this.studio.intersectClientPlane(event.clientX, event.clientY, plane) ?? grabbedPoint;
    const gesture: AimGesture = {
      kind: "aim",
      facing: candidate.organId && twistableOrgan(graph, candidate.organId)
        ? { plantId: graph.id, organId: candidate.organId } : undefined,
      owner: event.pointerId,
      capture: this.canvas,
      acquisitionHash: this.canonicalHash(),
      plane,
      startPlaneHit,
      grabbedPoint,
      headTilt,
    };
    this.assignSelectedBranch(branch.id);
    this.setGesture(gesture);
    this.capturePointer(this.canvas, event.pointerId);
    const result = this.coordinator.beginAim(
      event.pointerId,
      {
        plantId: graph.id,
        branchId: branch.id,
        grabbedMaterialDistance: candidate.materialDistance,
        context: Object.freeze({ surfaceGrip, headTilt: Boolean(headTilt) }),
      },
      { target: grabbedPoint },
    );
    if (!result.ok) return this.abortFailedBegin(gesture);
    this.recordHit(event, "aim");
    this.ui.setStatus(headTilt ? "Turn the flower face." : "Shape the line.");
  }

  private assignSelectedBranch(branchId: string | null) {
    this.bendStationPreference = preferenceAfterBranchChange(
      this.selectedBranchId,
      branchId,
      this.bendStationPreference,
    );
    this.selectedBranchId = branchId;
  }

  private committedSelectedBranch() {
    const selectedPlantId = this.coordinator.getDocumentSnapshot().selectedPlantId;
    const graph = selectedPlantId
      ? this.coordinator.getDocumentSnapshot().plants.get(selectedPlantId)
      : null;
    const branch = this.selectedBranchId ? graph?.branches.get(this.selectedBranchId) : undefined;
    return branch?.active ? branch : null;
  }

  private chooseBendStation(station: BendStationId) {
    const branch = this.committedSelectedBranch();
    const plan = planBendStationChange({
      mode: this.bendStationsMode,
      transactionActive: this.coordinator.getDebugState().active !== null,
      branch,
      current: this.bendStationPreference,
      requested: station,
    });
    if (!plan.cancelFirst && plan.preference === this.bendStationPreference) return;
    if (plan.cancelFirst) this.interruptActive("experiment-command");
    this.bendStationPreference = plan.preference;
    this.syncPresentation();
    if (!plan.cancelFirst) this.ui.setStatus(`Bend from the ${plan.preference} point.`);
  }

  /** Same distance the idle bead renders, frozen into the acquisition snapshot. */
  private acquiredBeadDistance(branch: Branch) {
    if (this.bendStationsMode === "on") {
      return selectBendStation(branch, this.bendStationPreference)?.distance ?? null;
    }
    return bendStationAtFraction(branch);
  }

  private beginBend(event: PointerEvent, candidate: HitCandidate, requestedStation: number) {
    const graph = this.coordinator.getDocumentSnapshot().plants.get(candidate.plantId);
    const branch = graph?.branches.get(candidate.branchId);
    if (!graph || !branch?.active) return;
    const pairEnabled = candidate.kind === "bend" && this.bendVariant === "bead" && this.bendStationsMode === "off";
    const chosenRing = pairEnabled && pairedRings(graph, branch).find(ring => ring.distance === requestedStation);
    const beadDistance = chosenRing ? requestedStation : this.acquiredBeadDistance(branch);
    const touchDistance = legalBendStation(branch, requestedStation);
    if (beadDistance === null || touchDistance === null) return;
    const stationDistance = this.bendVariant === "touch" ? touchDistance : beadDistance;
    const stationPoint = sampleBranch(branch, stationDistance).position;
    const plane = this.studio.cameraFacingPlaneThrough(stationPoint);
    const startPlaneHit = this.studio.intersectClientPlane(event.clientX, event.clientY, plane) ?? stationPoint;
    const gesture: BendGesture = {
      kind: "bend",
      owner: event.pointerId,
      capture: this.canvas,
      acquisitionHash: this.canonicalHash(),
      plane,
      startPlaneHit,
      stationPoint,
      stationDistance,
    };
    this.setGesture(gesture);
    this.capturePointer(this.canvas, event.pointerId);
    const result = this.coordinator.beginBend(
      event.pointerId,
      {
        plantId: graph.id,
        branchId: branch.id,
        beadStationDistance: beadDistance,
        touchMaterialDistance: touchDistance,
        context: chosenRing ? { ring: acquireRing(graph, branch, requestedStation, plane.normal) } : {},
      },
      { target: stationPoint },
    );
    if (!result.ok) return this.abortFailedBegin(gesture);
    if (!chosenRing) this.recordHit(event, "bend"); // Keep paired rings out of the fixed-vs-touch study.
    this.ui.setStatus("Bend the line.");
  }

  private beginBase(event: PointerEvent, candidate: HitCandidate) {
    const graph = this.coordinator.getDocumentSnapshot().plants.get(candidate.plantId);
    const root = graph?.branches.get(graph.rootBranchId);
    if (!graph || !root?.active) return;
    const startBase = { ...root.points[0] };
    const gesture: BaseGesture = {
      kind: "base",
      owner: event.pointerId,
      capture: this.canvas,
      acquisitionHash: this.canonicalHash(),
      startBase,
      startPlaneHit: this.studio.intersectKenzanPlane(event.clientX, event.clientY)?.point ?? null,
      startClientX: event.clientX,
      startClientY: event.clientY,
    };
    this.setGesture(gesture);
    this.capturePointer(this.canvas, event.pointerId);
    const result = this.coordinator.beginBase(
      event.pointerId,
      { plantId: graph.id, context: {} },
      { base: startBase },
    );
    if (!result.ok) return this.abortFailedBegin(gesture);
    this.recordHit(event, "base");
    this.ui.setStatus("Slide the base across the pins.");
  }

  private beginPrune(event: PointerEvent, candidate: HitCandidate) {
    const graph = this.coordinator.getDocumentSnapshot().plants.get(candidate.plantId);
    const branch = graph?.branches.get(candidate.branchId);
    if (!graph || !branch?.active) return;
    const gesture: PruneGesture = {
      kind: "prune",
      owner: event.pointerId,
      capture: this.canvas,
      acquisitionHash: this.canonicalHash(),
      plantId: graph.id,
      branchId: branch.id,
    };
    this.assignSelectedBranch(branch.id);
    this.setGesture(gesture);
    this.capturePointer(this.canvas, event.pointerId);
    const result = this.coordinator.beginPrune(
      event.pointerId,
      {
        plantId: graph.id,
        branchId: branch.id,
        acquiredMaterialDistance: candidate.materialDistance,
        context: {},
      },
      { distance: candidate.materialDistance },
    );
    if (!result.ok) return this.abortFailedBegin(gesture);
    this.recordHit(event, "prune");
    this.ui.setStatus("Release to cut.");
  }

  private beginCamera(event: PointerEvent) {
    const startPose = this.coordinator.getDocumentSnapshot().camera;
    const gesture: CameraGesture = {
      kind: "camera",
      mode: this.ui.state.cameraMode,
      ...(() => {
        const projection = this.studio.getPanProjection();
        return { viewportHeight: projection.viewportHeight, verticalFov: projection.verticalFov };
      })(),
      radiusLimits: this.studio.getCameraRadiusLimits(),
      startedFree: this.cameraIsFree,
      owner: event.pointerId,
      capture: this.canvas,
      acquisitionHash: this.canonicalHash(),
      pointers: new Map([[event.pointerId, { x: event.clientX, y: event.clientY }]]),
      startClientX: event.clientX,
      startClientY: event.clientY,
      startPose,
      pinchStartDistance: null,
      pinchStartPose: null,
    };
    this.setGesture(gesture);
    this.capturePointer(this.canvas, event.pointerId);
    const result = this.coordinator.beginCamera(event.pointerId, {}, { pose: startPose });
    if (!result.ok) return this.abortFailedBegin(gesture);
    this.recordHit(event, "camera");
  }

  private addCameraPointer(event: PointerEvent) {
    const gesture = this.gesture;
    if (gesture?.kind !== "camera" || gesture.pointers.has(event.pointerId)) return;
    event.preventDefault();
    this.capturePointer(this.canvas, event.pointerId);
    gesture.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...gesture.pointers.values()];
    if (points.length >= 2) {
      gesture.pinchStartDistance = Math.max(12, pointerDistance(points[0], points[1]));
      const active = this.coordinator.getPresentationState().active;
      gesture.pinchStartPose = active?.kind === "camera" ? active.camera : gesture.startPose;
    }
  }

  private onPointerMove = (event: PointerEvent) => {
    this.handlePointerMove(event);
  };

  private handlePointerMove(event: PointerEvent) {
    const arm = this.placeArm;
    if (arm && arm.pointerId === event.pointerId && !this.gesture) {
      if (event.pointerType === "mouse" && (event.buttons & 1) === 0) {
        this.takePlaceArm(true);
        return;
      }
      if (placePointerKind(placePointerTravel(arm.x, arm.y, event.clientX, event.clientY)) === "drag") {
        if (arm.origin === "scene") {
          arm.exceeded = true;
          return;
        }
        // Keep the capture. Releasing it here would cancel the drag that is
        // about to acquire the same pointer.
        this.placeArm = null;
        this.endPlaceReadiness();
        this.beginMaterialDrag({
          kind: "begin-material-drag",
          materialId: arm.materialId,
          pointerId: arm.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
        }, event, arm.capture);
      }
      return;
    }
    const gesture = this.gesture;
    if (!gesture) { this.updateHover(event); return; }
    if (!this.gestureOwnsPointer(event.pointerId)) return;
    // Capture can be unavailable and a release outside the window can be lost.
    // Returning mouse hover must roll back the preview, never keep shaping it
    // or infer a commit. Other pointers cannot cancel the acquired owner.
    if (event.pointerType === "mouse" && (event.buttons & 1) === 0) {
      this.interruptActive("pointer-cancel");
      return;
    }
    if (gesture.kind === "camera") {
      if (!gesture.pointers.has(event.pointerId)) return;
      event.preventDefault();
      gesture.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      this.updateCamera(gesture);
      return;
    }
    if (gesture.owner !== event.pointerId) return;
    event.preventDefault();
    if (gesture.kind === "insert") {
      const intersection = this.studio.intersectKenzanPlane(event.clientX, event.clientY);
      gesture.pendingVisible = intersection !== null;
      this.coordinator.updateInsert(event.pointerId, placementInputFromIntersection(intersection));
      this.ui.setStatus(this.placementStatus(Boolean(intersection?.valid)));
      return;
    }
    if (gesture.kind === "aim" && gesture.headTilt) {
      const { frame, startClientX, startClientY } = gesture.headTilt;
      this.coordinator.updateAim(event.pointerId, {
        target: gesture.grabbedPoint,
        headRotation: flowerHeadTiltRotation(frame, event.clientX - startClientX, event.clientY - startClientY),
      });
      return;
    }
    if (gesture.kind === "aim" || gesture.kind === "bend") {
      const hit = this.studio.intersectClientPlane(event.clientX, event.clientY, gesture.plane);
      if (!hit) return;
      const target = add(
        gesture.kind === "aim" ? gesture.grabbedPoint : gesture.stationPoint,
        { x: hit.x - gesture.startPlaneHit.x, y: hit.y - gesture.startPlaneHit.y, z: hit.z - gesture.startPlaneHit.z },
      );
      if (gesture.kind === "aim") this.coordinator.updateAim(event.pointerId, { target });
      else this.coordinator.updateBend(event.pointerId, { target });
      return;
    }
    if (gesture.kind === "base") {
      const hit = this.studio.intersectKenzanPlane(event.clientX, event.clientY)?.point ?? null;
      let base: Vec3;
      if (hit && gesture.startPlaneHit) {
        base = add(gesture.startBase, {
          x: hit.x - gesture.startPlaneHit.x,
          y: 0,
          z: hit.z - gesture.startPlaneHit.z,
        });
      } else {
        const axes = this.studio.getCameraAxes();
        const right = normalize({ x: axes.right.x, y: 0, z: axes.right.z }, { x: 1, y: 0, z: 0 });
        const forward = normalize({ x: axes.forward.x, y: 0, z: axes.forward.z }, { x: 0, y: 0, z: -1 });
        base = addScaled(
          addScaled(gesture.startBase, right, (event.clientX - gesture.startClientX) * 0.018),
          forward,
          (event.clientY - gesture.startClientY) * 0.018,
        );
      }
      this.coordinator.updateBase(event.pointerId, { base });
      return;
    }
    const projected = this.studio.closestProjectedPointOnBranch(
      gesture.plantId,
      gesture.branchId,
      event.clientX,
      event.clientY,
    );
    if (projected) this.coordinator.updatePrune(event.pointerId, { distance: projected.materialDistance });
  }

  private updateCamera(gesture: CameraGesture) {
    const points = [...gesture.pointers.values()];
    let pose: CameraPose;
    if (points.length >= 2 && gesture.pinchStartDistance && gesture.pinchStartPose) {
      const current = Math.max(12, pointerDistance(points[0], points[1]));
      pose = dollyCameraPose(gesture.pinchStartPose, gesture.pinchStartDistance / current, gesture.radiusLimits);
    } else {
      const primary = gesture.pointers.get(gesture.owner);
      if (!primary) return;
      const dx = primary.x - gesture.startClientX;
      const dy = primary.y - gesture.startClientY;
      pose = gesture.mode === "move"
        ? panCameraPose(gesture.startPose, dx, dy, gesture.viewportHeight, gesture.verticalFov)
        : orbitCameraPose(gesture.startPose, dx, dy, 1, gesture.radiusLimits);
    }
    this.cameraIsFree = true;
    this.coordinator.updateCamera(gesture.owner, { pose });
  }

  private onPointerUp = (event: PointerEvent) => {
    this.handlePointerUp(event);
  };

  /** Every acquisition records the canvas size it was made on. */
  private setGesture(gesture: Gesture) {
    this.gesture = gesture;
    this.gestureCanvasSize = this.currentCanvasSize();
    this.gestureProjection = this.currentProjection();
  }

  private currentProjection() {
    if (typeof this.studio?.getPanProjection !== "function") return null;
    const { viewportHeight, verticalFov } = this.studio.getPanProjection();
    return { viewportHeight, verticalFov };
  }

  private currentCanvasSize() {
    if (typeof this.canvas?.getBoundingClientRect !== "function") return null;
    const rect = this.canvas.getBoundingClientRect();
    return { width: Math.round(Number(rect.width) || 0), height: Math.round(Number(rect.height) || 0) };
  }

  /**
   * A release can arrive after the viewport changed but before the browser has
   * delivered its resize events. Layout is current here, so compare directly:
   * a changed canvas cancels instead of committing a preview made on the old one.
   */
  private canvasChangedSinceAcquisition(
    acquired = this.gestureCanvasSize,
    projection = this.gestureProjection,
  ) {
    const now = this.currentCanvasSize();
    if (acquired && now && (now.width !== acquired.width || now.height !== acquired.height)) return true;
    // Defence in depth: any projection change (for example an inset-only
    // remeasure) since acquisition also refuses to commit.
    const current = this.currentProjection();
    return Boolean(projection && current && (
      Math.abs(projection.viewportHeight - current.viewportHeight) > 1e-6
      || Math.abs(projection.verticalFov - current.verticalFov) > 1e-9));
  }

  private handlePointerUp(event: PointerEvent) {
    if (this.placeArm && this.placeArm.pointerId === event.pointerId && !this.gesture) {
      const arm = this.takePlaceArm(true);
      if (!arm) return;
      event.preventDefault();
      if (this.canvasChangedSinceAcquisition(arm.canvasSize, arm.projection)) {
        this.cancelPlaceReadiness("resize");
        this.scheduleStageMeasure();
        return;
      }
      // Some input providers deliver down/up without the intermediate move.
      // Such a release still must not turn a drag into a placement tap.
      const travelled = placePointerKind(placePointerTravel(arm.x, arm.y, event.clientX, event.clientY)) === "drag";
      if (arm.origin === "scene") {
        if (arm.exceeded || travelled) {
          this.ui.setStatus("Tap inside the pins to place.");
          return;
        }
        this.commitPlaceTap(arm.materialId, event.pointerId, event.clientX, event.clientY);
        return;
      }
      if (travelled) return;
      if (this.placeReadyMaterialId === arm.materialId) {
        this.cancelPlaceReadiness("card");
        return;
      }
      this.placeReadyMaterialId = arm.materialId;
      this.ui.setState({ placeReady: true });
      this.ui.setStatus("Tap inside the pins to place.");
      if (typeof this.ui.focusSourceCard === "function") this.ui.focusSourceCard();
      this.syncPlantingCue();
      return;
    }
    const gesture = this.gesture;
    if (!gesture) return;
    if (gesture.kind === "camera") {
      if (!gesture.pointers.has(event.pointerId)) return;
      if (event.pointerId !== gesture.owner) {
        event.preventDefault();
        gesture.pointers.delete(event.pointerId);
        this.releasePointer(gesture.capture, event.pointerId);
        const active = this.coordinator.getPresentationState().active;
        const currentPose = cloneCameraPose(
          active?.kind === "camera" ? active.camera : gesture.startPose,
        );
        const points = [...gesture.pointers.values()];
        if (points.length >= 2) {
          gesture.pinchStartDistance = Math.max(12, pointerDistance(points[0], points[1]));
          gesture.pinchStartPose = currentPose;
        } else {
          const primary = gesture.pointers.get(gesture.owner);
          if (primary) {
            gesture.startClientX = primary.x;
            gesture.startClientY = primary.y;
            gesture.startPose = currentPose;
          }
          gesture.pinchStartDistance = null;
          gesture.pinchStartPose = null;
        }
        return;
      }
    } else if (gesture.owner !== event.pointerId) return;
    event.preventDefault();
    if (this.canvasChangedSinceAcquisition()) {
      this.interruptActive("system-interruption", false);
      this.scheduleStageMeasure();
      return;
    }
    if (gesture.kind === "insert") {
      const intersection = this.studio.intersectKenzanPlane(event.clientX, event.clientY);
      gesture.pendingVisible = intersection !== null;
      this.coordinator.updateInsert(gesture.owner, placementInputFromIntersection(intersection));
    }
    const activeBefore = this.coordinator.getDebugState().active;
    const insertionWasValid = activeBefore?.kind === "insert" && activeBefore.isValid;
    const protectionAtRelease = this.activePreventionFeedback()?.reason;
    this.gesture = null;
    this.lastSaveSucceeded = true;
    const released = this.coordinator.release(gesture.owner);
    // Only a finished acquisition chooses a target: hover, cancel, resize and a
    // second touch never retarget the buttons to another part.
    if (released?.ok && gesture.kind !== "camera" && (gesture.kind !== "insert" || insertionWasValid)) {
      if (gesture.kind === "aim" && gesture.facing) {
        (this.facingByCoordinator ??= new WeakMap()).set(this.coordinator, gesture.facing);
      } else this.facingByCoordinator?.delete(this.coordinator);
    }
    this.releaseGesturePointers(gesture);
    if (gesture.kind === "insert") {
      if (insertionWasValid) {
        // The coordinator's onAutosave already resolved this acquisition as "committed".
        const seatedGraph = this.coordinator.getDocumentSnapshot().plants.get(gesture.plantId);
        this.assignSelectedBranch(seatedGraph ? selectedBranchIdForSeatedGraph(seatedGraph) : null);
        this.sound.seat();
        if (this.lastSaveSucceeded) this.ui.setStatus(this.seatingHint(seatedGraph));
      } else {
        // An invalid release commits nothing and the coordinator never signals
        // cancellation for it either; that ambiguity would otherwise leave this
        // acquisition's transaction unresolved forever.
        this.resolvePendingAcquisition("declined");
        this.ui.setStatus(protectionAtRelease === "insertion" ? PREVENTION_MESSAGES.insertion : "Returned to the tray.");
      }
    } else if (gesture.kind === "prune") {
      this.sound.cut();
      if (this.lastSaveSucceeded) this.ui.setStatus("Cut.");
    } else if (gesture.kind === "camera") {
      // Camera persistence is separate from botanical outcomes. The acquisition
      // resolves as released; committed is reserved for actual graph edits.
      this.resolvePendingAcquisition("released");
    } else {
      if (this.lastSaveSucceeded) this.ui.setStatus(protectionAtRelease === "contact" || protectionAtRelease === "budget"
        ? PREVENTION_MESSAGES[protectionAtRelease] : gesture.kind === "aim" && gesture.facing ? "Edit → Twist turns just this part." : "Set.");
    }
    this.syncPresentation();
  }

  private onPointerCancel = (event: PointerEvent) => {
    this.handlePointerCancel(event);
  };

  private handlePointerCancel(event: PointerEvent) {
    if (this.placeArm?.pointerId === event.pointerId) {
      const origin = this.placeArm.origin;
      this.takePlaceArm(true);
      if (origin === "scene" && this.placeReadyMaterialId) this.ui.setStatus("Tap inside the pins to place.");
      return;
    }
    if (!this.gestureOwnsPointer(event.pointerId)) return;
    this.interruptActive("pointer-cancel");
  }

  private onLostPointerCapture = (event: Event) => {
    this.handleLostPointerCapture(event);
  };

  private handleLostPointerCapture(event: Event) {
    if (!(event instanceof PointerEvent)) return;
    if (this.placeArm?.pointerId === event.pointerId) {
      this.takePlaceArm(false);
      return;
    }
    if (!this.gestureOwnsPointer(event.pointerId)) return;
    this.interruptActive("lost-capture");
  }

  private onVisibilityChange = () => {
    if (typeof document !== "undefined" && document.hidden) this.notePageHidden();
  };

  private notePageHidden() {
    this.cancelPlaceReadiness("visibility");
    this.interruptActive("visibility-hidden", false);
    // Not the craft-critical commit path: safe to flush synchronously
    // here so a buffered telemetry write isn't lost if the tab is closed.
    this.telemetryStore?.flush();
  }

  private onPageHide = () => {
    this.cancelPlaceReadiness("visibility");
    this.interruptActive("system-interruption", false);
    this.telemetryStore.flush();
  };
  private onViewportChanged = () => {
    this.noteViewportChange();
  };
  private onVisualViewportChanged = () => {
    this.noteViewportChange();
  };
  private noteViewportChange() {
    this.cancelPlaceReadiness("resize");
    this.interruptActive("system-interruption", false);
    this.scheduleStageMeasure();
  }
  private handleWindowBlur() {
    if (!this.config?.placeTap) return;
    this.cancelPlaceReadiness("blur");
  }
  private onWindowPointerDown = () => {
    if (!this.config.placeTap) return;
    const state = this.ui.state;
    this.chromeDismissPress = Boolean(
      state.viewMenuOpen || state.materialMenuOpen || state.editMenuOpen || state.moreMenuOpen || state.experimentPanelOpen,
    );
  };
  private onDialogClose = (event: Event) => {
    if (!(event.target instanceof HTMLDialogElement)) return;
    if (document.querySelector("dialog[open]")) return;
    this.suppressPlantingCue = false;
    this.syncPlantingCue();
  };

  /**
   * The only reframing path: after a viewport/layout change or font settle,
   * measure how far the top controls reach into the canvas and hand that to
   * the stage lens (measureStage cancels first if the projection would
   * change). Posture, tool, selection and edits never call this, so the
   * camera never follows the player's work.
   */
  private scheduleStageMeasure() {
    if (this.stageMeasureFrame != null) return;
    this.stageMeasureFrame = requestAnimationFrame(() => {
      this.stageMeasureFrame = null;
      this.measureStage();
    });
  }

  /**
   * However it was scheduled (startup, font settle, a queued frame after a
   * resize), a measurement that would change the projection first cancels any
   * live gesture, so no preview outlives the projection it was made on. An
   * unchanged measurement leaves an active gesture alone.
   */
  private measureStage() {
    if (this.disposed) return;
    const chrome = this.root.querySelector<HTMLElement>(".top-chrome");
    // The open tray repositions the canvas visually. Measure its fixed host
    // so even a rotation or a late font load keeps the same studio lens.
    const canvas = (this.flowers ? this.ui.studio : this.canvas).getBoundingClientRect();
    let inset = Math.max(0, chrome ? chrome.getBoundingClientRect().bottom - canvas.top : 0);
    if (this.openingGuest && this.workingSession) {
      // Landscape uses a small side panel, while the header in portrait
      // spans both the title and the working-copy controls.
      const banner = this.root.querySelector<HTMLElement>(".garden-viewer:not([hidden])");
      if (banner) {
        banner.style.setProperty("--guest-top", inset + "px");
        if (getComputedStyle(banner).flexDirection !== "column")
          inset = Math.max(inset, banner.getBoundingClientRect().bottom - canvas.top);
        // Keep a little air between the top of the print and the controls.
        inset += 18;
      }
    }
    if (this.studio.stageTopInsetChangesProjection(inset)
      && (this.placeArm || this.gesture || this.coordinator.getDebugState().active)) {
      this.interruptActive("system-interruption", false);
    }
    this.studio.setStageTopInset(inset);
  }

  private onContextLost = (event: Event) => {
    this.handleContextLost(event);
  };

  private handleContextLost(event: Event) {
    event.preventDefault();
    this.interruptActive("system-interruption", false);
    this.ui.setStatus("Keeping the arrangement safe.");
  }

  private onContextRestored = () => {
    this.syncPresentation();
    this.ui.setStatus("Arrangement restored.");
  };

  private onWheel = (event: WheelEvent) => {
    if (this.coordinator.getDebugState().posture !== "step-back" || this.gesture) return;
    event.preventDefault();
    const owner = "wheel";
    const start = this.coordinator.getDocumentSnapshot().camera;
    if (!this.coordinator.beginCamera(owner, {}, { pose: start }).ok) return;
    this.cameraIsFree = true;
    this.coordinator.updateCamera(owner, {
      pose: dollyCameraPose(start, Math.exp(event.deltaY * 0.0011), this.studio.getCameraRadiusLimits()),
    });
    this.coordinator.release(owner);
  };

  private shouldTouchBend(candidate: HitCandidate) {
    if (
      this.bendVariant !== "touch"
      || candidate.kind !== "branch"
      || candidate.branchId !== this.selectedBranchId
    ) return false;
    const graph = this.coordinator.getDocumentSnapshot().plants.get(candidate.plantId);
    const branch = graph?.branches.get(candidate.branchId);
    if (!branch?.active || !["trunk", "lateral", "twig"].includes(branch.kind)) return false;
    if (branch.points.length < 4 || branch.restLengths.length < 3) return false;
    const fraction = candidate.materialDistance / Math.max(1e-8, branch.activeLength);
    return fraction >= TOUCH_BEND_START
      && fraction <= TOUCH_BEND_END
      && legalBendStation(branch, candidate.materialDistance) !== null;
  }

  private recordHit(event: PointerEvent, operation: "aim" | "bend" | "base" | "prune" | "camera") {
    const debug = this.coordinator.getDebugState();
    this.trackAcquisition({
      posture: debug.posture === "arrange" ? "arrange" : "inspect",
      tool: debug.tool,
      result: "hit",
      operation,
      region: screenRegion(event.clientY),
    });
  }

  /**
   * Records one acquisition (hit or miss). A hit opens a transaction whose
   * outcome is not yet known, so it is held as pending and persisted only
   * once `resolvePendingAcquisition` learns whether it committed, cancelled,
   * or was declined. A miss never opens a transaction, so it is durable
   * immediately: there is nothing further to resolve.
   */
  private trackAcquisition(
    input: Parameters<SessionMetrics["recordAcquisition"]>[0],
  ): AcquisitionRecord | null {
    if (this.reedPractice || !recordsFixedTouchStudy(this.bendStationsMode)) {
      // Bend-stations is not an arm of the fixed-versus-touch study.
      // Skip the in-memory record as well so a later resolve cannot append
      // it to the bead bucket. Transactions and committed saves still run.
      return null;
    }
    const record = this.metrics.recordAcquisition(input);
    if (record.result === "hit") {
      this.pendingAcquisitionRecord = record;
    } else {
      this.telemetryStore.append(record.bendVariant, record);
    }
    return record;
  }

  /**
   * Resolves the acquisition that opened the currently pending transaction,
   * if any, and persists it durably and exactly once. A cancelled record can
   * never have been written as committed: nothing is persisted before this
   * runs, and this runs at most once per transaction (resolve-once).
   *
   * This is a best-effort diagnostic write. It is always called after any
   * graph-authoritative save it accompanies (see `onAutosave`), and it never
   * throws past this boundary: a full storage quota or disabled storage API
   * can lose telemetry but must never surface as an app-visible failure or
   * block anything else.
   */
  private resolvePendingAcquisition(outcome: TransactionOutcome, cancelReason?: string): void {
    const record = this.pendingAcquisitionRecord;
    this.pendingAcquisitionRecord = null;
    if (!record) return;
    try {
      this.metrics.resolveAcquisition(record, outcome, { cancelReason });
      this.telemetryStore.append(record.bendVariant, record);
    } catch {
      // Best-effort: telemetry must never prevent or corrupt anything else.
    }
  }

  private telemetryExportPayload() {
    const persisted = this.telemetryStore.load();
    return {
      schemaVersion: 1 as const,
      // Same value as persisted.instrumentVersion: the export envelope never
      // drifts from what is actually stored.
      instrumentVersion: TELEMETRY_INSTRUMENT_VERSION,
      privacyStatement:
        "Generated locally on this device from this browser's local storage. Nothing is " +
        "uploaded automatically; you chose to export this file. It contains acquisition, " +
        "timing, and outcome diagnostics for this study, including timestamps and a " +
        "randomly generated session ID. It does not contain any direct identifier (name, " +
        "email, account) or your arrangement's actual botanical content.",
      exportedAt: new Date().toISOString(),
      sessionId: this.sessionId,
      currentBendVariant: this.bendVariant,
      persisted,
      summary: {
        bead: summarizeBendAcquisitions(persisted.variants.bead.acquisitions),
        touch: summarizeBendAcquisitions(persisted.variants.touch.acquisitions),
      },
    };
  }

  private async exportTelemetry(): Promise<void> {
    const payload = this.telemetryExportPayload();
    const json = JSON.stringify(payload, null, 2);
    const filename = `living-line-study-data-${payload.sessionId}.json`;

    const shareResult = await this.shareTelemetry(json, filename);
    if (shareResult === "shared") {
      this.ui.setStatus("Shared local study data.");
      return;
    }
    if (shareResult === "cancelled") {
      // A deliberate dismissal of the share sheet is not a failure and must
      // never silently fall through to a download: that would export data
      // the tester just chose not to share.
      this.ui.setStatus("Export cancelled.");
      return;
    }
    if (this.downloadTelemetry(json, filename)) {
      this.ui.setStatus("Downloaded local study data.");
      return;
    }
    this.ui.showTelemetryFallback(json);
    this.ui.setStatus("Select all, then copy the local study data below.");
  }

  /**
   * Primary export path: the Web Share API (with a File payload) hands the
   * JSON straight to iOS Safari's native share sheet — Save to Files,
   * AirDrop, Messages, Mail — which is the most direct way to get a file off
   * an iPhone without a server. Not available in every browser/context, so
   * `"unavailable"` fails soft to the download and manual-copy paths below.
   * `"cancelled"` (the tester dismissed the sheet) is a distinct, honest
   * result that must never be treated as `"shared"` or silently downloaded.
   */
  private async shareTelemetry(json: string, filename: string): Promise<"shared" | "cancelled" | "unavailable"> {
    const nav = navigator as Navigator & {
      canShare?: (data: { files?: File[] }) => boolean;
      share?: (data: { files?: File[]; title?: string }) => Promise<void>;
    };
    if (typeof File === "undefined" || !nav.canShare || !nav.share) return "unavailable";
    try {
      const file = new File([json], filename, { type: "application/json" });
      if (!nav.canShare({ files: [file] })) return "unavailable";
      await nav.share({ files: [file], title: "Living Line local study data" });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      return "unavailable";
    }
  }

  /**
   * Fallback export path: an anchor with `download` on a blob URL. Safari
   * (including iOS Safari in a regular tab) saves this to Files/Downloads.
   * Used when Share is unsupported/unavailable (e.g. no File/Share API, or
   * `canShare` rejects the payload).
   */
  private downloadTelemetry(json: string, filename: string): boolean {
    if (typeof document === "undefined" || typeof URL?.createObjectURL !== "function") return false;
    try {
      const blob = new Blob([json], { type: "application/json" });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.rel = "noopener";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
      return true;
    } catch {
      return false;
    }
  }

  private abortFailedBegin(gesture: Gesture) {
    if (this.gesture === gesture) this.gesture = null;
    this.releaseGesturePointers(gesture);
  }

  private interruptActive(reason: CancelReason, announce = true) {
    // Preserve idle readiness across Angles commands, but discard any held
    // pointer before commands, graphics recovery, or projection changes.
    this.takePlaceArm(true);
    this.clearHover();
    const gesture = this.gesture;
    if (gesture) {
      if (gesture.kind === "camera") this.cameraIsFree = gesture.startedFree;
      this.gesture = null;
      this.releaseGesturePointers(gesture);
    }
    const result = this.coordinator.interrupt(reason);
    if (result.ok && announce) this.ui.setStatus("Kept as it was.");
    this.syncPresentation();
  }

  private cameraModeHint() {
    return this.ui.state.cameraMode === "move"
      ? "Pan the view. The bowl and cuttings stay together. Pinch or scroll to zoom."
      : "Drag to orbit. Pinch or scroll to zoom.";
  }

  private gestureOwnsPointer(pointerId: number) {
    const gesture = this.gesture;
    if (!gesture) return false;
    return gesture.kind === "camera" ? gesture.pointers.has(pointerId) : gesture.owner === pointerId;
  }

  private capturePointer(element: HTMLElement, pointerId: number) {
    try {
      element.setPointerCapture(pointerId);
    } catch {
      // A system gesture may take ownership before capture. Its cancellation path is still safe.
    }
  }

  private releasePointer(element: HTMLElement, pointerId: number) {
    try {
      if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
    } catch {
      // Capture may already be gone after pointerup/pointercancel.
    }
  }

  private releaseGesturePointers(gesture: Gesture) {
    if (gesture.kind === "camera") {
      for (const pointerId of gesture.pointers.keys()) this.releasePointer(gesture.capture, pointerId);
    } else {
      this.releasePointer(gesture.capture, gesture.owner);
    }
  }

  private materialCaptureElement(event: PointerEvent) {
    const target = event.target;
    if (!(target instanceof Element)) return null;
    return target.closest<HTMLElement>("[data-material-id]");
  }

  private preventDefault = (event: Event) => event.preventDefault();

  private prepareMaterialInsertion(materialId: string) {
    if (materialId === "blossom-spray" && this.tray && this.flowers?.slot !== undefined)
      return reserveFlower(this.tray, this.flowers.slot, this.coordinator.getDebugState().successfulPlantOrdinal + 1);
    const form = this.wood?.formFor(materialId);
    if (this.wood && form) {
      return this.wood.stock.reserve(form, this.coordinator.getDebugState().successfulPlantOrdinal + 1);
    }
    if (materialId === "reed" && this.tray && this.flowers)
      return reserveReed(this.tray.reeds, this.flowers.reedSlot, this.coordinator.getDebugState().successfulPlantOrdinal + 1);
    const stock = this.ui?.state?.reedStock;
    if (materialId === "reed" && stock) {
      const specimen = stock === "mixed" ? nextMixedReed(this.coordinator.getPresentationState().document.plants.values()) : stock;
      const result = prepareReedStockInsertion(specimen, this.coordinator.getDebugState().successfulPlantOrdinal + 1, KENZAN_BASE);
      return result.ok ? result : null;
    }
    const prepared = prepareMaterialInsertionForApp(
      materialId,
      this.coordinator.getDebugState().successfulPlantOrdinal,
      this.config?.materialStudy,
    );
    if (!prepared.ok) {
      this.ui.setStatus(
        prepared.reason === "unknown-material"
          ? "Material unavailable."
          : "Material could not be prepared.",
        "warning",
      );
      return null;
    }
    return prepared;
  }

  private activePreventionFeedback() {
    if (!this.ui.state?.preventStemOverlaps) return undefined;
    const active = this.coordinator.getDebugState().active;
    return this.ui.state.preventStemOverlaps && active && ["aim", "bend", "base", "insert"].includes(active.kind)
      ? this.preventionByCoordinator?.get(this.coordinator)?.feedback : undefined;
  }

  private placementStatus(valid: boolean) {
    return this.activePreventionFeedback()?.reason === "insertion"
      ? PREVENTION_MESSAGES.insertion
      : valid ? "Over the pins." : "Find the pins.";
  }

  private syncStemOverlaps(hover: { plantId: string; plan: CutPlan } | null = null) {
    let graphs: PlantGraph[] | null = null;
    if (this.ui.state.showStemOverlaps || this.ui.state.preventStemOverlaps) {
      const presentation = this.coordinator.getPresentationState();
      graphs = stemOverlapPreview(presentation.document.plants,
        presentation.active ?? (hover ? { kind: "prune", ...hover } : null),
        this.gesture?.kind !== "insert" || this.gesture.pendingVisible);
    }
    const count = this.studio.setStemOverlapGraphs(graphs, this.activePreventionFeedback()?.marks ?? []);
    if (this.ui.state.stemOverlapCount !== count) this.ui.setState({ stemOverlapCount: count });
  }

  private syncPresentation() {
    if (!this.coordinator || this.disposed) return;
    const presentation = this.coordinator.getPresentationState();
    const debug = this.coordinator.getDebugState();
    if (!this.workingSession && !this.reedPractice) this.wood?.stock.follow(presentation.document.plants.values());
    const displayGraphs = new Map(presentation.document.plants);
    if (
      presentation.active
      && ["aim", "bend", "base"].includes(presentation.active.kind)
      && "graph" in presentation.active
    ) {
      displayGraphs.set(presentation.active.plantId, presentation.active.graph);
    }
    this.studio.setGraphs(displayGraphs.values());

    if (presentation.active?.kind === "insert") {
      const visible = this.gesture?.kind === "insert" ? this.gesture.pendingVisible : true;
      this.studio.setPendingGraph(presentation.active.graph, {
        visible,
        valid: presentation.active.isValid,
      });
    } else {
      this.studio.setPendingGraph(null);
    }

    this.studio.setCutPreview(
      presentation.active?.kind === "prune"
        ? { plantId: presentation.active.plantId, plan: presentation.active.plan }
        : null,
    );

    const selectedPlantId = presentation.document.selectedPlantId;
    const selectedGraph = selectedPlantId ? displayGraphs.get(selectedPlantId) : null;
    const selectedBranch = this.selectedBranchId
      ? selectedGraph?.branches.get(this.selectedBranchId)
      : null;
    this.studio.setSelection(
      selectedPlantId && selectedBranch?.active
        ? { plantId: selectedPlantId, branchId: selectedBranch.id }
        : null,
    );
    const stationBranch = selectedBranch?.active ? selectedBranch : null;
    const tourStart = this.root.querySelector<HTMLElement>("#tour-start");
    if (tourStart) tourStart.hidden = Boolean(this.workingSession || this.reedPractice || debug.active || debug.posture !== "arrange" || presentation.document.plants.size);
    const offerStations = this.bendStationsMode === "on"
      && debug.posture === "arrange"
      && debug.tool === "shape"
      && stationBranch !== null;
    const stations = offerStations && stationBranch ? resolveBendStations(stationBranch) : [];
    const showStationChoices = stations.length >= 2;
    const rings = debug.bendVariant === "bead" && this.bendStationsMode === "off" && stationBranch && selectedGraph
      ? pairedRings(selectedGraph, stationBranch) : [];
    this.studio.setShapeAffordances({
      visible: debug.posture === "arrange" && debug.tool === "shape" && Boolean(selectedBranch?.active),
      bendVariant: debug.bendVariant,
      transactionActive: debug.active !== null,
      touchCueDistance: debug.active?.kind === "bend" && debug.active.variant === "touch"
        ? debug.active.stationDistance
        : null,
      outerBeadDistance: rings[1]?.distance,
      beadStationDistance: rings.length ? rings[0].distance : this.bendStationsMode === "on"
        ? stationBranch ? this.acquiredBeadDistance(stationBranch) : null
        : undefined,
      showSelection: true,
    });
    const facing = !this.workingSession && debug.posture === "arrange" && debug.tool === "shape" && !debug.active
      ? this.facingPart(selectedGraph) : null;
    this.ui.setState({
      twistTargetName: facing?.kind === "bloom" ? "flower" : facing?.kind === "seedpod" ? "seed disc"
        : facing?.kind === "leaf" ? "leaf" : null,
      canUndo: !this.workingSession && this.coordinator.canUndo(),
      canRemove: !this.workingSession && debug.posture === "arrange" && Boolean(selectedPlantId),
      selectedCuttingName: selectedGraph?.specimen ? woodName(selectedGraph.specimen.habit) : selectedGraph ? getMaterialDefinitions(this.config?.materialStudy).find(material => material.generator.generatorVersion === selectedGraph.generatorVersion)?.materialId.replaceAll("-", " ") ?? "cutting" : null,
      bendStationsMode: this.bendStationsMode,
      pairedBend: rings.length === 2,
      bendStationChoices: showStationChoices ? stations.map((station) => station.id) : [],
      bendStationSelected: showStationChoices && stationBranch
        ? selectBendStation(stationBranch, this.bendStationPreference)?.id ?? null
        : null,
      ...reedStockState(debug.successfulPlantOrdinal, selectedGraph?.generatorVersion),
      nextMixedReed: nextMixedReed(presentation.document.plants.values()),
    });

    const active = presentation.active;
    if (active?.kind === "prune") {
      const graph = presentation.document.plants.get(active.plantId);
      this.ui.setCraftCue(graph ? cutCue(graph, active.plan, true) : null, true);
    } else if (active && ["aim", "bend", "base"].includes(active.kind) && selectedBranch) {
      const cue = shapeCue(selectedBranch, active.kind as "aim" | "bend" | "base", true, selectedGraph ?? undefined);
      const protection = this.activePreventionFeedback();
      if (protection?.reason === "contact" || protection?.reason === "budget") cue.detail = PREVENTION_MESSAGES[protection.reason];
      else if (protection?.existingPairs) cue.detail = "Existing overlaps stay free during this grab. Orbit to separate them.";
      this.ui.setCraftCue(cue, true);
    } else {
      this.ui.setCraftCue(null);
    }

    const camera = presentation.active?.kind === "camera"
      ? presentation.active.camera
      : presentation.document.camera;
    const view: StudioView = this.cameraIsFree ? "orbit" : debug.view;
    this.studio.setCameraPose(camera, view, false);

    this.syncStemOverlaps();

    this.root.dataset.transaction = debug.active?.kind ?? "none";
    this.root.dataset.posture = debug.posture;
    this.root.dataset.tool = debug.tool;
    if (this.ui.state.view !== view) this.ui.setState({ view });
    const dragging = debug.active?.kind === "insert";
    const activeMaterialId = this.gesture?.kind === "insert" ? this.gesture.materialId : null;
    if (
      this.ui.state.trayDragging !== dragging
      || this.ui.state.activeMaterialId !== activeMaterialId
    ) {
      this.ui.setTrayDragging(dragging, activeMaterialId);
    }
    this.syncPlantingCue();
  }

  /** Drag keeps the validity outline. Ready uses the stronger idle line. */
  private syncPlantingCue() {
    if (!this.config?.placeCue || typeof this.studio?.setPlantingCue !== "function") return;
    const posture = this.coordinator?.getDebugState?.().posture;
    const dragging = this.gesture?.kind === "insert";
    const mode = this.suppressPlantingCue || this.workingSession || this.reedPractice || posture !== "arrange" || dragging
      ? "off"
      : this.placeReadyMaterialId
        ? "strong"
        : "quiet";
    this.studio.setPlantingCue(mode);
  }

  private endPlaceReadiness() {
    if (!this.placeReadyMaterialId && !this.ui.state?.placeReady) return;
    this.placeReadyMaterialId = null;
    this.ui.setState({ placeReady: false });
    this.syncPlantingCue();
  }

  private takePlaceArm(release: boolean) {
    const arm = this.placeArm;
    this.placeArm = null;
    if (release && arm) this.releasePointer(arm.capture, arm.pointerId);
    return arm;
  }

  private cancelPlaceReadiness(reason: "escape" | "card" | "cancel" | "interrupt" | "blur" | "visibility" | "resize") {
    this.takePlaceArm(true);
    if (!this.placeReadyMaterialId) return;
    this.placeReadyMaterialId = null;
    this.ui.setState({ placeReady: false });
    this.ui.setStatus("Placement cancelled.");
    if (reason !== "blur" && reason !== "visibility" && typeof this.ui.focusSourceCard === "function") {
      this.ui.focusSourceCard();
    }
    this.syncPlantingCue();
  }

  /**
   * A scene tap seats through the same begin/update/release as a drag.
   * An invalid point never opens that transaction, so the ordinal, undo
   * checkpoint and save stay untouched and the cutting stays ready.
   */
  private commitPlaceTap(materialId: string, pointerId: number, clientX: number, clientY: number) {
    const before = this.coordinator.getDebugState().successfulPlantOrdinal;
    const intersection = this.studio.intersectKenzanPlane(clientX, clientY);
    const input = placementInputFromIntersection(intersection);
    if (!input.valid) {
      this.ui.setStatus(intersection
        ? "Outside the pins. Tap inside the outline to place."
        : "Tap inside the outline to place.");
      return;
    }
    this.beginMaterialDrag({
      kind: "begin-material-drag",
      materialId,
      pointerId,
      clientX,
      clientY,
    }, { target: this.canvas, preventDefault() {} } as unknown as PointerEvent, this.canvas);
    const began = this.gesture?.kind === "insert";
    if (began) {
      this.handlePointerUp({
        pointerId,
        clientX,
        clientY,
        preventDefault() {},
      } as unknown as PointerEvent);
    }
    if (this.coordinator.getDebugState().successfulPlantOrdinal !== before) {
      this.endPlaceReadiness();
      if (typeof this.ui.focusStatus === "function") this.ui.focusStatus();
      return;
    }
    if (began && this.ui.state?.status !== PREVENTION_MESSAGES.insertion) {
      this.ui.setStatus("Outside the pins. Tap inside the outline to place.");
    }
  }

  private canonicalSnapshot() {
    const document = this.coordinator.getDocumentSnapshot();
    return {
      successfulPlantOrdinal: document.successfulPlantOrdinal,
      plants: [...document.plants.values()]
        .sort((left, right) => left.id.localeCompare(right.id))
        .map(toCanonicalPlantGraph),
    };
  }

  private hashDocument(plants: ReadonlyMap<string, PlantGraph>, successfulPlantOrdinal: number) {
    return fnv1a(JSON.stringify({
      successfulPlantOrdinal,
      plants: [...plants.values()]
        .sort((left, right) => left.id.localeCompare(right.id))
        .map(toCanonicalPlantGraph),
    }));
  }

  private canonicalHash() {
    const document = this.coordinator.getDocumentSnapshot();
    return this.hashDocument(document.plants, document.successfulPlantOrdinal);
  }

  private cameraHash() {
    const presentation = this.coordinator.getPresentationState();
    const camera = presentation.active?.kind === "camera"
      ? presentation.active.camera
      : presentation.document.camera;
    return fnv1a(JSON.stringify(camera));
  }

  private installTestBridge() {
    const ready = Promise.resolve();
    window.__IKEBANA_TEST__ = {
      version: 1,
      ready,
      getState: () => {
        const debug = this.coordinator.getDebugState();
        return {
          ready: this.root.dataset.ready === "true",
          posture: debug.posture,
          tool: debug.tool,
          cameraMode: this.ui.state.cameraMode,
          view: this.cameraIsFree ? "orbit" : debug.view,
          bendVariant: debug.bendVariant === "touch" ? "touch" : "fixed",
          bendStations: this.bendStationsMode,
          bendStation: this.bendStationsMode === "on" ? this.bendStationPreference : null,
          transaction: this.testTransaction(debug),
          selectedPlantId: debug.selectedPlantId,
          selectedBranchId: this.selectedBranchId,
          successfulSeatOrdinal: debug.successfulPlantOrdinal,
          cameraHash: this.cameraHash(),
          canonicalHash: this.canonicalHash(),
        };
      },
      getCanonicalSnapshot: () => clonePlain(this.canonicalSnapshot()),
      getRenderInventory: () => this.studio.getRenderInventory(),
      getStageLens: () => this.studio.getStageLens(),
      getVesselPresentation: () => this.studio.getVesselPresentation(),
      getScreenTargets: () => this.screenTargets(),
      resolveHitForTest: (candidates) => {
        const tier = { "selected-handle": 0, "selected-plant": 1, "other-plant": 2 } as const;
        const ranked = candidates.map((candidate): HitCandidate => ({
          kind: "branch",
          priorityTier: tier[candidate.tier],
          plantId: "test-plant",
          branchId: candidate.stableId,
          materialDistance: 0,
          worldPoint: { x: 0, y: 0, z: 0 },
          screenDistancePx: candidate.screenDistance,
          rayDepth: candidate.rayDepth,
          stableId: candidate.stableId,
        })).sort(compareHitCandidates)[0];
        return ranked ? { stableId: ranked.stableId } : null;
      },
      getMetrics: () => this.metrics.snapshot(),
      resetMetrics: () => this.metrics.reset(),
      getAutosaveAudit: () => ({ writes: this.autosaveWrites.map((write) => ({ ...write })) }),
      getPersistedTelemetry: () => clonePlain(this.telemetryStore.load()),
      getTelemetryExportPayload: () => clonePlain(this.telemetryExportPayload()),
      resetForTest: async (options) => {
        this.interruptActive("system-interruption", false);
        this.pendingAcquisitionRecord = null;
        if (this.tray) this.tray = freshFlowers();
        this.lastTrayInsertion = undefined;
        if (options.clearAutosave) this.store.clear(this.tray);
        if (options.clearTelemetry) this.telemetryStore.clear();
        this.autosaveWrites.length = 0;
        this.metrics.reset();
        this.bendStationPreference = DEFAULT_BEND_STATION;
        this.selectedBranchId = null;
        this.cameraIsFree = false;
        this.bendVariant = options.bendVariant === "touch" ? "touch" : "bead";
        this.bendStationsMode = bendStationsMode(this.bendStationsRequested, this.bendVariant);
        this.metrics.setBendVariant(this.bendVariant);
        this.studio.clearGraphs();
        this.studio.setPendingGraph(null);
        this.photoDraftContext++;
        this.replaceCoordinator(new Map(), 0);
        this.ui.setState({
          posture: "arrange",
          tool: "shape",
          cameraMode: "orbit",
          view: "front",
          bendVariant: uiVariant(this.bendVariant),
          bendStationsMode: this.bendStationsMode,
          bendStationChoices: [],
          bendStationSelected: null,
          experimentPanelOpen: false,
          trayDragging: false,
          activeMaterialId: null,
        });
        this.ui.setStatus(this.bendStationsMode === "excluded"
          ? "Bend stations stay off while touch bend is active."
          : "Place a cutting.");
        this.syncPresentation();
      },
      interruptForTest: (reason) => this.interruptActive(this.testCancelReason(reason), false),
      loseContextForTest: async () => {
        const supported = this.studio.debugForceContextLoss();
        if (!supported) return false;
        await new Promise((resolve) => setTimeout(resolve, 40));
        return true;
      },
      restoreContextForTest: async () => {
        const supported = this.studio.debugForceContextRestore();
        if (!supported) return false;
        await new Promise((resolve) => setTimeout(resolve, 80));
        this.syncPresentation();
        return true;
      },
    };
  }

  private testTransaction(debug: CoordinatorDebugState) {
    const active = debug.active;
    if (!active) return null;
    return {
      operation: active.kind,
      pointerId: typeof active.owner === "number" ? active.owner : -1,
      plantId: "plantId" in active ? active.plantId : undefined,
      branchId: "branchId" in active ? active.branchId : undefined,
      materialDistance: active.kind === "bend"
        ? active.stationDistance
        : active.kind === "aim"
          ? active.grabbedMaterialDistance
          : active.kind === "prune"
            ? active.acquiredMaterialDistance
            : undefined,
      acquisitionHash: this.gesture?.acquisitionHash ?? this.canonicalHash(),
    };
  }

  private screenTargets() {
    const document = this.coordinator.getDocumentSnapshot();
    const targets: Array<Record<string, unknown>> = [];
    for (const graph of document.plants.values()) {
      for (const branch of graph.branches.values()) {
        if (!branch.active) continue;
        const distance = branch.activeLength * 0.55;
        const projected = this.studio.projectPoint(sampleBranch(branch, distance).position);
        targets.push({
          role: "branch",
          plantId: graph.id,
          branchId: branch.id,
          materialDistance: distance,
          x: projected.clientX,
          y: projected.clientY,
          region: this.sixWayRegion(projected.clientX, projected.clientY),
        });
      }
    }
    return [...targets, ...this.studio.visibleBendTargets().map(t => ({ ...t, region: this.sixWayRegion(t.x, t.y) }))];
  }

  private sixWayRegion(x: number, y: number) {
    const vertical = y / Math.max(1, innerHeight) < 1 / 3
      ? "top"
      : y / Math.max(1, innerHeight) < 2 / 3
        ? "middle"
        : "bottom";
    return `${vertical}-${x < innerWidth / 2 ? "left" : "right"}`;
  }

  private testCancelReason(reason: string): CancelReason {
    if (reason === "pointercancel") return "pointer-cancel";
    if (reason === "lostpointercapture") return "lost-capture";
    if (reason === "visibilitychange") return "visibility-hidden";
    return "system-interruption";
  }
}
