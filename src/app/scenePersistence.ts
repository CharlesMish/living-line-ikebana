import { WHITE_PINE_VERSION } from "../core/japaneseWhitePine.ts";
import type { MaterialStudy } from "../core/materialCatalog.ts";
import { readFlowers, type FlowerTray } from "./flowerTray.ts";
import { flowerStudy, greensStudy, berryStudy, readMaterialStudy, woodStudy } from "./whitePineStudy.ts";
import { canonicalCameraPose, type CameraPose } from "./camera.ts";
import { DEFAULT_SCENE, validateScene, type SceneSettings } from "./scene.ts";
import { GARDEN_LIMIT, parseGarden, validateArrangement, validateEntry, type GardenEntry, type GardenStorage } from "./garden.ts";
import type { CanonicalPlantGraph } from "../core/index.ts";

const browserStorage: GardenStorage = { getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) };
export interface SceneStudioDocument {
  flowerTray?: FlowerTray;
  storageVersion: 2;
  savedAt: string;
  nextSuccessfulOrdinal: number;
  plants: CanonicalPlantGraph[];
  camera: CameraPose;
  scene: SceneSettings;
}

/** Preserve the saved cutting order without restoring unvalidated raw records.
 * Branch/organ arrays use the validator's canonical ordering. */
function plantsInSavedOrder(source: CanonicalPlantGraph[], checked: CanonicalPlantGraph[]): CanonicalPlantGraph[] {
  const byId = new Map(checked.map(plant => [plant.id, plant]));
  return source.map(plant => byId.get(plant.id)!);
}

export function parseSceneStudio(raw: string): SceneStudioDocument {
  const source = JSON.parse(raw);
  if (![1, 2].includes(source.storageVersion) || typeof source.savedAt !== "string" || !Number.isFinite(Date.parse(source.savedAt))) throw new Error("This saved bowl cannot be opened.");
  if (!Number.isSafeInteger(source.nextSuccessfulOrdinal) || source.nextSuccessfulOrdinal < 1) throw new Error("Invalid insertion ordinal.");
  const legacy = source.storageVersion === 1;
  const arrangement = validateArrangement({ plants: source.plants, successfulPlantOrdinal: source.nextSuccessfulOrdinal - 1,
    camera: legacy ? canonicalCameraPose("front") : source.camera }, Infinity);
  return { storageVersion: 2,
    ...(source.flowerTray === undefined ? {} : { flowerTray: readFlowers(source.flowerTray, arrangement.plants) }),
    savedAt: source.savedAt, nextSuccessfulOrdinal: arrangement.successfulPlantOrdinal + 1,
    plants: plantsInSavedOrder(source.plants, arrangement.plants), camera: arrangement.camera, scene: legacy ? { ...DEFAULT_SCENE } : validateScene(source.scene) };
}
export function parseSceneGarden(raw: string): { gardenVersion: 2; entries: GardenEntry[] } {
  if (raw.length > 1_800_000) throw new Error("Garden backup is too large.");
  const source = JSON.parse(raw);
  if (source.gardenVersion === 1) {
    // Legacy has no reliable presentation identity. Never infer it from roots or thumbnail.
    const legacy = parseGarden(raw);
    return { gardenVersion: 2, entries: legacy.entries.map((entry, index) => ({ ...entry, arrangement: { ...entry.arrangement, plants: plantsInSavedOrder(source.entries[index].arrangement.plants, entry.arrangement.plants), scene: { ...DEFAULT_SCENE } } })) };
  }
  if (source.gardenVersion !== 2 || !Array.isArray(source.entries) || source.entries.length > GARDEN_LIMIT) throw new Error("This Garden version cannot be opened.");
  const entries = source.entries.map((entry: unknown) => {
    const checked = validateEntry(entry);
    checked.arrangement.scene = validateScene(checked.arrangement.scene);
    checked.arrangement.plants = plantsInSavedOrder((entry as GardenEntry).arrangement.plants, checked.arrangement.plants);
    return checked;
  });
  if (new Set(entries.map((e: GardenEntry) => e.id)).size !== entries.length) throw new Error("Duplicate Garden identities.");
  return { gardenVersion: 2, entries };
}

type FallbackKeys = string | string[] | undefined;

/** The first existing document wins, including an explicitly emptied bowl.
 * Only the primary key is writable. Watch fallbacks until the primary exists. */
class VersionedBytes {
  private readonly keys: string[];
  private snapshot: (string | null)[] = [];
  readable = false;
  constructor(readonly key: string, legacyKey: FallbackKeys, readonly storage = browserStorage) {
    this.keys = [key, ...(typeof legacyKey === "string" ? [legacyKey] : legacyKey ?? [])];
  }
  private values() { return this.keys.map(key => this.storage.getItem(key)); }
  private first(values: (string | null)[]) { return values.find(value => value !== null) ?? null; }
  exportRaw() { return this.first(this.values()); }
  read() {
    this.readable = false;
    this.snapshot = this.values();
    return this.first(this.snapshot);
  }
  write(raw: string) {
    if (!this.readable) throw new Error("Saved data could not be opened. Existing bytes are preserved.");
    const watched = this.snapshot[0] === null ? this.keys : [this.key];
    if (watched.some((key, i) => this.storage.getItem(key) !== this.snapshot[i])) throw new Error("Saved data changed in another tab. Reload before saving.");
    this.storage.setItem(this.key, raw); this.snapshot[0] = raw;
  }
}
export class SceneCommittedStore {
  private readonly bytes: VersionedBytes;
  loaded: SceneStudioDocument | null = null;
  error = false;
  constructor(key: string, legacyKey: FallbackKeys, private readonly current: () => { scene: SceneSettings; camera: CameraPose }, storage?: GardenStorage, private readonly flowers = false) {
    this.bytes = new VersionedBytes(key, legacyKey, storage);
  }
  load(): SceneStudioDocument | null {
    try {
      const raw = this.bytes.read(); this.loaded = raw === null ? null : parseSceneStudio(raw);
      if (this.loaded && this.flowers !== Boolean(this.loaded.flowerTray)) throw new Error("Unexpected tray edition");
      this.bytes.readable = true; this.error = false; return this.loaded;
    } catch { this.loaded = null; this.error = true; return null; }
  }
  save(nextSuccessfulOrdinal: number, plants: CanonicalPlantGraph[], settings = this.current(), flowerTray?: FlowerTray) {
    try {
      if (this.flowers !== Boolean(flowerTray)) return false;
      const value = { storageVersion: 2, flowerTray, savedAt: new Date().toISOString(), nextSuccessfulOrdinal, plants, ...settings };
      const checked = parseSceneStudio(JSON.stringify(value));
      this.bytes.write(JSON.stringify(checked)); return true;
    } catch { return false; }
  }
  /** Explicit test/fresh operation writes an empty v2 document; never deletes legacy. */
  clear(tray?: FlowerTray) { this.save(1, [], undefined, tray); }
}
export class SceneGardenStore {
  private readonly bytes: VersionedBytes;
  private entries: GardenEntry[] = [];
  constructor(key: string, legacyKey?: FallbackKeys, storage?: GardenStorage, private readonly study?: MaterialStudy) { this.bytes = new VersionedBytes(key, legacyKey, storage); }
  load(): { gardenVersion: 2; entries: GardenEntry[] } {
    const raw = this.bytes.read();
    this.entries = raw === null ? [] : parseSceneGarden(raw).entries;
    this.bytes.readable = true;
    return { gardenVersion: 2, entries: structuredClone(this.entries) };
  }
  exportRaw() { return this.bytes.exportRaw() ?? JSON.stringify({ gardenVersion: 2, entries: [] }); }
  private write(entries: GardenEntry[]) {
    const checked = parseSceneGarden(JSON.stringify({ gardenVersion: 2, entries }));
    if (this.study !== "white-pine" && checked.entries.some(entry =>
      entry.arrangement.plants.some(plant => plant.generatorVersion === WHITE_PINE_VERSION))) {
      throw new Error("This arrangement contains study pine. Open it in the Japanese white pine study. Your Garden is unchanged.");
    }
    try { this.bytes.write(JSON.stringify(checked)); }
    catch (error) { throw new Error(`Garden could not be saved. Previous entries are unchanged. ${error instanceof Error ? error.message : "Export a backup before making room."}`); }
    this.entries = checked.entries;
  }
  keep(entry: GardenEntry) {
    const checked = validateEntry(entry); checked.arrangement.plants = plantsInSavedOrder(entry.arrangement.plants, checked.arrangement.plants); checked.arrangement.scene ??= { ...DEFAULT_SCENE };
    if (this.entries.some(e => e.id === checked.id)) throw new Error("This Garden identity is already kept.");
    if (this.entries.length >= GARDEN_LIMIT) throw new Error(`Garden holds ${GARDEN_LIMIT} arrangements. Export a backup before removing one.`);
    this.write([checked, ...this.entries]);
  }
  remove(id: string) { this.write(this.entries.filter(e => e.id !== id)); }
  importBackup(raw: string) {
    const imported = parseSceneGarden(raw).entries;
    const additions = imported.filter(entry => {
      const previous = this.entries.find(e => e.id === entry.id);
      if (previous && JSON.stringify(previous) !== JSON.stringify(entry)) throw new Error("A kept identity differs from the backup. No entries were imported.");
      return !previous;
    });
    this.write([...additions, ...this.entries]); return additions.length;
  }
}

// Each public host had its own predecessor. Keep downloads, preview builds,
// alternate vessels and the developer workbench separate from player saves.
function previousPublicSaves(url: URL) {
  if (url.hostname === "cmish.dev" && /^\/play\/living-line(?:\/index\.html|\/)?$/.test(url.pathname)) {
    const prefix = "ikebana-white-pine-study-v1:original:";
    return { legacyStudio: prefix + "studio-v2", legacyGarden: prefix + "garden-v2" };
  }
  if (url.hostname === "charlesmish.github.io" && /^\/living-line-ikebana\/(?:index\.html|ikebana-web-alpha-standalone\.html)?$/.test(url.pathname)) {
    return { legacyStudio: ["ikebana-web-alpha:studio-v2", "ikebana-web-alpha:studio-v1"],
      legacyGarden: ["ikebana-web-alpha:garden-v2", "ikebana-web-alpha:garden-v1"] };
  }
  return {};
}

export function sceneStorageKeys(url: URL, workbench: boolean, vesselStudy?: string) {
  if (readMaterialStudy(url) === "white-pine") {
    const winter = woodStudy(url);
    const edition = winter ? "ikebana-winter-bark-study-v1" : "ikebana-white-pine-study-v1";
    const scope = `:${vesselStudy ?? "original"}:${workbench ? "workbench-" : ""}`;
    if (flowerStudy(url)) {
      const study = "ikebana-four-flowers-v1" + scope;
      return { studio: study + "studio-v2", garden: study + "garden-v2", telemetry: study + "telemetry-v1" };
    }
    if (winter && berryStudy(url)) {
      const study = (greensStudy(url) ? "ikebana-greens-study-v1" : "ikebana-berry-study-v1") + scope;
      return { studio: study + "studio-v2", garden: study + "garden-v2", telemetry: study + "telemetry-v1",
        ...(greensStudy(url) && !workbench && !vesselStudy && !url.searchParams.has("combinedPreview") ? previousPublicSaves(url) : {}) };
    }
    const prefix = edition + scope;
    // Read an earlier forms study only until this bowl has its own save.
    const prior = "ikebana-wood-study-v1" + scope;
    return { studio: prefix + "studio-v2", garden: prefix + "garden-v2", telemetry: prefix + "telemetry-v1",
      ...(winter ? { legacyStudio: prior + "studio-v2", legacyGarden: prior + "garden-v2" } : {}) };
  }
  if (url.searchParams.get("combinedPreview") === "1") return { studio: "ikebana-integration-preview:studio-v2", garden: "ikebana-integration-preview:garden-v2", telemetry: "ikebana-integration-preview:telemetry-v1" };
  const prefix = vesselStudy ? `ikebana-web-alpha:vessel-study-v1:${vesselStudy}:${workbench ? "workbench-" : ""}` : `ikebana-web-alpha:${workbench ? "workbench-" : ""}`;
  return { studio: `${prefix}studio-v2`, garden: `${prefix}garden-v2`, telemetry: vesselStudy ? `${prefix}telemetry` : `${prefix}telemetry-v1`,
    legacyStudio: vesselStudy ? `${prefix}studio` : `${prefix}studio-v1`, legacyGarden: vesselStudy ? `${prefix}garden` : `${prefix}garden-v1` };
}
