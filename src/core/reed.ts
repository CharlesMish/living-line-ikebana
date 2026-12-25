import { TRAY_REED, reedSize } from "./trayReed.ts";
import { addBranch, makeChain } from "./generatorSupport.ts";
import { vec3, type Vec3 } from "./math.ts";
import { REED_RESPONSE } from "./materialResponse.ts";
import { Mulberry32 } from "./prng.ts";
import { SCHEMA_VERSION, type PlantGraph } from "./types.ts";

export const REED_VERSION = "reed-v1" as const;

export const SHORT_REED_VERSION = "reed-short-v1" as const;
export const TALL_REED_VERSION = "reed-tall-v1" as const;
export type ReedStock = "mixed" | "short" | "tall";
export type ReedSpecimen = "short" | "tall" | "original";

/** The open bowl is the entire bundle state: an empty bowl starts with Short,
 * then Tall, then the original seed-variable culm. Explicit lengths count too.
 * Other cuttings, previews and failed placements cannot deal the next reed. */
export function nextMixedReed(plants: Iterable<Pick<PlantGraph, "generatorVersion"> & { seed?: number }>): ReedSpecimen {
  let next: ReedSpecimen = "short";
  for (const plant of plants) {
    if (plant.generatorVersion === TRAY_REED && plant.seed !== undefined) {
      const size = reedSize(plant.seed);
      next = size === "short" ? "tall" : size === "tall" ? "original" : "short";
    }
    else if (plant.generatorVersion === SHORT_REED_VERSION) next = "tall";
    else if (plant.generatorVersion === TALL_REED_VERSION) next = "original";
    else if (plant.generatorVersion === REED_VERSION) next = "short";
  }
  return next;
}

export function isReedStock(value: string): value is ReedStock {
  return value === "mixed" || value === "short" || value === "tall";
}

export function createShortReed(id: string, seed: number, base: Vec3): PlantGraph {
  return createStock(id, seed, base, SHORT_REED_VERSION, 2.20, 0.90);
}
export function createTallReed(id: string, seed: number, base: Vec3): PlantGraph {
  return createStock(id, seed, base, TALL_REED_VERSION, 5.25, 1.00);
}

/**
 * One reed cutting: a single slender culm. Several insertions make the line
 * and the interval between lines. This is not a sheaf, and it has no length
 * control — stock length is fixed at generation. Aim and bend keep that
 * length; prune is the only shortening.
 *
 * Randomness is consumed only during construction. A generic authored line,
 * not a species simulation.
 */
export function createReed(id: string, seed: number, base: Vec3): PlantGraph {
  // Keep the original generator and every historical specimen byte-identical.
  return createStock(id, seed, base, REED_VERSION, 3.35, 2.9);
}

function createStock(id: string, seed: number, base: Vec3, generatorVersion: string, minimumLength: number, spread: number): PlantGraph {
  const random = new Mulberry32(seed);
  const graph: PlantGraph = {
    schemaVersion: SCHEMA_VERSION,
    generatorVersion,
    id,
    seed: seed >>> 0,
    rootBranchId: `${id}:culm`,
    branches: new Map(),
    organs: new Map(),
  };

  // Pose first, then length. The first Mulberry32 sample of successive seat
  // seeds sits in a narrow band; length uses a later sample so repeated
  // cuttings are not the same height within the chosen bundle.
  const azimuth = random.next() * Math.PI * 2;
  const lean = 0.06 + random.next() * 0.2;
  const length = minimumLength + random.next() * spread;
  const bowAzimuth = azimuth + (random.next() < 0.5 ? 1 : -1) * (0.65 + random.next() * 0.7);
  const bow = 0.1 + random.next() * 0.14;

  addBranch(graph, {
    id: graph.rootBranchId,
    label: "reed",
    kind: "trunk",
    parentId: null,
    parentDistance: 0,
    points: makeChain(
      base,
      length,
      16,
      vec3(Math.cos(azimuth) * lean, 1, Math.sin(azimuth) * lean),
      vec3(Math.cos(bowAzimuth) * bow, -0.012, Math.sin(bowAzimuth) * bow),
    ),
    radius: 0.024,
    stiffness: REED_RESPONSE.culm,
  });

  return graph;
}
