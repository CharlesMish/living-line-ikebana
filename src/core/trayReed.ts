import { addBranch } from "./generatorSupport.ts";
import { addScaled, angleBetween, normalize, subtract, vec3, type Vec3 } from "./math.ts";
import { REED_RESPONSE } from "./materialResponse.ts";
import { Mulberry32 } from "./prng.ts";
import type { PlantGraph } from "./types.ts";

export const TRAY_REED = "reed-tray-v2";
export const REED_SETS = ["mixed", "short", "tall"] as const;
export const REED_COUNT = REED_SETS.length * 3;

/** Each of the nine places has an independent supply. The middle Mixed
 * cutting occupies the middle of the original reed's length range. */
export function reedSize(seed: number) {
  const slot = seed % REED_COUNT;
  return slot < 3 ? (["short", "original", "tall"] as const)[slot] : slot < 6 ? "short" : "tall";
}

export function reedIdentity(seed: number) {
  return { key: "reed-" + seed, habit: "reed" as const };
}

export function reedAngles(points: readonly Vec3[]) {
  const edges = points.slice(1).map((p, i) => subtract(p, points[i]));
  return edges.map((edge, i) => i ? angleBetween(edges[i - 1], edge) : 0);
}

/** A parted line, a rising line and a longer answering curve. Each culm
 * grows in sixteen equal steps. Keep the original joint angles for both
 * bend rings so that no later edit needs to reconstruct this reed. */
export function createTrayReed(id: string, seed: number, base: Vec3): PlantGraph {
  const random = new Mulberry32(seed);
  const identity = reedIdentity(seed);
  const size = reedSize(seed);
  const side = seed % 3 - 1;
  const length = size === "short" ? 2.40 + .19 * side + .48 * random.next()
    : size === "tall" ? 5.44 + .18 * side + .61 * random.next() : 3.84 + .69 * random.next();
  const reach = .29 + .12 * random.next();
  const rise = (random.next() - .5) * .12;
  const depth = (random.next() - .5) * .28;
  const bow = .085 + random.next() * .105;
  const points = [{ ...base }];
  for (let i = 0; i < 16; i++) {
    const t = (i + .5) / 16;
    const sway = side < 0 ? -reach * (1.36 - .9 * t)
      : side > 0 ? reach * (.16 + 1.7 * t * t) : .08 * Math.sin(2 * Math.PI * t);
    const direction = normalize(vec3(sway + rise, 1, depth + bow * Math.sin(t * Math.PI)));
    points.push(addScaled(points[i], direction, length / 16));
  }
  const graph: PlantGraph = { id, seed, generatorVersion: TRAY_REED, schemaVersion: 2,
    rootBranchId: identity.key + ":culm", branches: new Map(), organs: new Map() };
  const culm = addBranch(graph, { id: graph.rootBranchId, label: "reed", kind: "trunk",
    parentId: null, parentDistance: 0, points, radius: .024, stiffness: REED_RESPONSE.culm });
  graph.specimen = Object.freeze({ ...identity, lengths: Object.freeze({ [culm.id]: culm.activeLength }),
    jointAngles: Object.freeze(reedAngles(points)) });
  return graph;
}
