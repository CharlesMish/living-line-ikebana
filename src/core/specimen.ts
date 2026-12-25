import { TRAY_REED, reedIdentity, reedSize } from "./trayReed.ts";
import type { PlantGraph } from "./types.ts";

export const BLOSSOM_V3 = "blossom-spray-v3";
export const SPRAY_REFERENCES = [1842, 1879, 2286] as const;

/** Saltwater 05 used these part names. Keeping them preserves the tiny
 * differences in each petal, right down to its seeded surface. */
export function blossomIdentity(seed: number) {
  const key = seed === 1842 ? "Saltwater-4" : seed === 1879 ? "Saltwater-5"
    : seed === 2286 ? "Saltwater-16" : "spray-" + seed;
  return { key, habit: "four-flowers" as const };
}

export const BARE_V2 = "bare-branch-v2";
export const BERRY_V2 = "berry-twig-v2";
export const BERRY_HABITS = ["four", "ladder", "rain"] as const;
export type BerryHabit = typeof BERRY_HABITS[number];
export const LEAFY_V2 = "leafy-shoot-v2";
export const FERN_V3 = "fern-frond-v3";
export const SILVER_V2 = "silver-seed-v2";
export const LEAFY_HABITS = ["reach", "bower", "bud"] as const;
export const FERN_HABITS = ["plume", "cascade", "crozier"] as const;
export const SILVER_HABITS = ["moon", "drift", "remnant"] as const;
export type GreenHabit = typeof LEAFY_HABITS[number] | typeof FERN_HABITS[number] | typeof SILVER_HABITS[number];
export type GrowthHabit = Habit | BerryHabit | GreenHabit;
export const HABITS = ["shelf", "fork", "elbow"] as const;
export type Habit = typeof HABITS[number];

/** The key and all part IDs survive the assignment of a bowl-local plant-N.
 * Each stalk keeps its original attachment history. Keep stock lengths
 * to recover taper arbitrarily far back from an old cut. */
export interface Specimen {
  readonly key: string;
  readonly habit: GrowthHabit | "four-flowers" | "reed";
  readonly jointAngles?: readonly number[];
  readonly lengths: Readonly<Record<string, number>>;
}

export function woodIdentity(seed: number) {
  return { key: "wood-" + seed, habit: HABITS[seed % HABITS.length] };
}

export function berryIdentity(seed: number) {
  return { key: "berry-" + seed, habit: BERRY_HABITS[seed % BERRY_HABITS.length] };
}

export function leafyIdentity(seed: number) {
  return { key: "leafy-" + seed, habit: LEAFY_HABITS[seed % LEAFY_HABITS.length] };
}

export function fernIdentity(seed: number) {
  return { key: "fern-" + seed, habit: FERN_HABITS[seed % FERN_HABITS.length] };
}

export function silverIdentity(seed: number) {
  return { key: "silver-" + seed, habit: SILVER_HABITS[seed % SILVER_HABITS.length] };
}

// Counts include inactive history. Last Light also carries five spent stalks.
const greenStock: Record<GreenHabit, [organs: number, laterals: number, spent: number]> = {
  reach: [7,0,0], bower: [10,2,0], bud: [4,0,0],
  plume: [17,0,0], cascade: [16,0,0], crozier: [11,0,0],
  moon: [9,3,0], drift: [6,2,0], remnant: [2,2,5],
};

function checkGreenStock(graph: PlantGraph, habit: GreenHabit, lengths: Readonly<Record<string,number>>) {
  const [count, arms, spent] = greenStock[habit];
  const silver = graph.generatorVersion === SILVER_V2;
  const kind = silver ? "pedicel" : "petiole";
  const support = new Set<string>();
  let laterals = 0;
  for (const b of graph.branches.values()) {
    if (b.id === graph.rootBranchId && b.kind === "trunk") continue;
    if (b.kind === "lateral" && b.parentId === graph.rootBranchId) { laterals++; continue; }
    const parent = b.parentId && graph.branches.get(b.parentId);
    if (!parent || b.kind !== kind || (parent.kind !== "trunk" && parent.kind !== "lateral"))
      throw new Error("Invalid shoot attachment");
    support.add(b.id);
  }
  if (graph.organs.size !== count || laterals !== arms || support.size !== count + spent)
    throw new Error("Incomplete cutting history");
  for (const o of graph.organs.values()) {
    if (!support.delete(o.branchId) || o.kind !== (silver ? "seedpod" : "leaf")
      || o.id !== o.branchId + (silver ? ":disc" : ":leaf") || o.distance !== lengths[o.branchId])
      throw new Error("Invalid organ attachment");
  }
}

/** Count the original supports, even after a whole group has been cut. */
function checkSpray(graph: PlantGraph, key: string, lengths: Readonly<Record<string, number>>) {
  const groups = graph.branches.size - 5;
  const stem = graph.branches.get(graph.rootBranchId);
  if (stem?.kind !== "trunk" || (groups !== 2 && groups !== 3) || graph.organs.size !== 4)
    throw new Error("Incomplete spray");
  let count = 0;
  for (let i = 1; i <= groups; i++) {
    const arm = graph.branches.get(key + ":group-" + i);
    if (arm?.kind !== "lateral" || arm.parentId !== stem.id || arm.parentDistance > lengths[stem.id])
      throw new Error("Invalid blossom group");
    for (let j = 1; j <= 2; j++) {
      const index = i + "-" + j;
      const stalk = graph.branches.get(key + ":stalk-" + index);
      if (!stalk && j === 2 && groups === 3) continue;
      const flower = graph.organs.get(key + ":bloom-" + index);
      if (stalk?.kind !== "pedicel" || stalk.parentId !== arm.id || stalk.parentDistance > lengths[arm.id]
        || flower?.kind !== "bloom" || flower.branchId !== stalk.id || flower.distance !== lengths[stalk.id])
        throw new Error("Invalid flower attachment");
      count++;
    }
  }
  if (count !== 4) throw new Error("Invalid blossom count");
}

export function readSpecimen(graph: PlantGraph, value: unknown): Specimen | undefined {
  const reed = graph.generatorVersion === TRAY_REED ? reedIdentity(graph.seed) : undefined;
  const spray = graph.generatorVersion === BLOSSOM_V3 ? blossomIdentity(graph.seed) : undefined;
  const fruiting = graph.generatorVersion === BERRY_V2;
  const green = graph.generatorVersion === LEAFY_V2 ? leafyIdentity(graph.seed)
    : graph.generatorVersion === FERN_V3 ? fernIdentity(graph.seed)
    : graph.generatorVersion === SILVER_V2 ? silverIdentity(graph.seed) : undefined;
  if (!reed && !spray && !green && !fruiting && graph.generatorVersion !== BARE_V2) {
    if (graph.schemaVersion !== 1 || value !== undefined) throw new Error("Unexpected specimen data");
    return;
  }
  const { key, habit } = reed ?? spray ?? green ?? (fruiting ? berryIdentity(graph.seed) : woodIdentity(graph.seed));
  const source = value as Partial<Specimen> | null;
  if (graph.schemaVersion !== 2 || source?.key !== key || source.habit !== habit
    || !source.lengths || typeof source.lengths !== "object" || Array.isArray(source.lengths)
    || Object.keys(source.lengths).length !== graph.branches.size || graph.rootBranchId !== key + (reed ? ":culm" : spray ? ":stem" : ":leader")) {
    throw new Error("Invalid cutting specimen");
  }
  if (reed) {
    const culm = graph.branches.get(graph.rootBranchId);
    const length = source.lengths[graph.rootBranchId];
    const size = reedSize(graph.seed);
    const [min, max] = size === "short" ? [2.2, 3.1] : size === "tall" ? [5.25, 6.25] : [3.35, 5.25];
    if (graph.branches.size !== 1 || graph.organs.size || culm?.kind !== "trunk" || culm.parentId !== null
      || culm.restLengths.length > 16 || length < min || length > max
      || !Array.isArray(source.jointAngles) || source.jointAngles.length !== 16 || source.jointAngles[0] !== 0
      || source.jointAngles.some(a => !Number.isFinite(a) || a < 0 || a > .2))
      throw new Error("Invalid reed specimen");
  } else if (spray) checkSpray(graph, key, source.lengths);
  else if (green) checkGreenStock(graph, green.habit, source.lengths);
  else if (fruiting) {
    const count = graph.organs.size;
    const valid = habit === "four" ? count === 4 : habit === "ladder" ? count >= 12 && count <= 15 : count === 7 || count === 8;
    const stems = new Set<string>();
    if (!valid || graph.branches.size !== count + (habit === "ladder" ? 5 : 4)) throw new Error("Invalid berry stock");
    for (const organ of graph.organs.values()) {
      const stem = graph.branches.get(organ.branchId);
      if (!stem || stem.kind !== "pedicel" || stems.has(stem.id) || organ.kind !== "berry"
        || !stem.parentId || !stem.id.startsWith(stem.parentId + ":")
        || !stem.id.endsWith(":stem") || organ.id !== stem.id.slice(0,-5) + ":fruit"
        || organ.distance !== source.lengths[stem.id]) throw new Error("Invalid fruit attachment");
      stems.add(stem.id);
    }
    for (const b of graph.branches.values()) {
      if ((b.kind === "pedicel") !== stems.has(b.id)) throw new Error("Invalid berry stalk");
    }
  } else if (graph.organs.size || graph.branches.size !== 5) throw new Error("Invalid bare branch specimen");
  const lengths: Record<string, number> = {};
  for (const id of [...graph.branches.keys()].sort()) {
    const b = graph.branches.get(id)!;
    const length = source.lengths[b.id];
    if (!b.id.startsWith(key + ":") || !Number.isFinite(length) || length <= 0 || length > 12
      || length + 1e-8 < b.activeLength) throw new Error("Invalid specimen stock length");
    lengths[b.id] = length;
  }
  return Object.freeze({ key, habit, lengths: Object.freeze(lengths),
    ...(reed ? { jointAngles: Object.freeze([...source.jointAngles!]) } : {}) });
}
