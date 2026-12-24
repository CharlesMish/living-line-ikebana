import { growBlossomSpray } from "./blossomSprayV2.ts";
import type { Vec3 } from "./math.ts";
import { BLOSSOM_V3, blossomIdentity } from "./specimen.ts";
import type { PlantGraph } from "./types.ts";

/** Use the existing rising-arm growth rule exactly once. The part namespace
 * supplies the permanent petal and stem detail, even in a different seat. */
export function createBlossomSprayV3(id: string, seed: number, base: Vec3): PlantGraph {
  const identity = blossomIdentity(seed >>> 0);
  const graph = growBlossomSpray(identity.key, seed, base, true);
  const lengths = Object.freeze(Object.fromEntries([...graph.branches].map(([key,b]) => [key, b.activeLength])));
  return { ...graph, id, schemaVersion: 2, generatorVersion: BLOSSOM_V3,
    specimen: Object.freeze({ ...identity, lengths }) };
}
