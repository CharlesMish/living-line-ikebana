import { sampleBranch } from "./arcLength.ts";
import { addBranch } from "./generatorSupport.ts";
import { addScaled, lerp, normalize, vec3, type Vec3 } from "./math.ts";
import { WHITE_PINE_RESPONSE } from "./materialResponse.ts";
import { Mulberry32 } from "./prng.ts";
import { SCHEMA_VERSION, type Branch, type PlantGraph } from "./types.ts";

export const WHITE_PINE_VERSION = "japanese-white-pine-v1" as const;
export const WHITE_PINE_ID = "japanese-white-pine" as const;

/** A low woody leader and two shorter shoots. The wood between the three
 * terminal needle brushes is real, editable stock. Each brush has one durable
 * leaf attachment: its many needles are surface detail, not graph branches. */
export function createJapaneseWhitePine(id: string, seed: number, base: Vec3): PlantGraph {
  const rng = new Mulberry32(seed);
  const graph: PlantGraph = {
    schemaVersion: SCHEMA_VERSION, generatorVersion: WHITE_PINE_VERSION, id, seed: seed >>> 0,
    rootBranchId: id + ":leader", branches: new Map(), organs: new Map(),
  };
  const hand = rng.next() < .5 ? -1 : 1;
  const facing = (rng.next() - .5) * .72;
  const c = Math.cos(facing), s = Math.sin(facing);
  const heading = (x: number, y: number, z: number) =>
    normalize(vec3(hand * x * c - z * s, y, hand * x * s + z * c));
  // Interpolate the shoot's directions, not its stock lengths. The elbows
  // carry through after a turn and leave visible wood between terminal pads.
  const stock = (start: Vec3, length: number, steps: number, directions: Vec3[]) => {
    const points = [{ ...start }];
    for (let i = 0; i < steps; i++) {
      const t = (i + .5) / steps * (directions.length - 1), j = Math.floor(t);
      points.push(addScaled(points[i], normalize(lerp(directions[j], directions[j + 1], t - j)), length / steps));
    }
    return points;
  };
  const leader = addBranch(graph, {
    id: graph.rootBranchId, label: "pine leader", kind: "trunk", parentId: null, parentDistance: 0,
    points: stock(base, 2.74 + .17 * rng.next(), 18, [
      heading(.16, 1, .04), heading(.44, 1, .02), heading(1, .13, -.10),
      heading(.62, .90, -.18), heading(1, .14, .10), heading(.73, .62, .18),
    ]), radius: .070, stiffness: WHITE_PINE_RESPONSE.leader,
  });
  const shoot = (name: string, fraction: number, length: number, radius: number, headings: Vec3[]) => {
    const seat = leader.activeLength * fraction;
    return addBranch(graph, {
      id: id + ":" + name, label: "pine " + name + " shoot", kind: "lateral", parentId: leader.id, parentDistance: seat,
      points: stock(sampleBranch(leader, seat).position, length, 9, headings), radius, stiffness: WHITE_PINE_RESPONSE.shoot,
    });
  };
  const lower = shoot("low", .32 + rng.next() * .035, 1.12 + rng.next() * .14, .041, [
    heading(-.68, .55, .44), heading(-1, -.16, .38), heading(-.84, .28, .37),
  ]);
  const rear = shoot("rear", .57 + rng.next() * .034, .76 + rng.next() * .12, .034, [
    heading(-.15, .45, -.85), heading(-.34, .68, -.85), heading(-.28, .63, -.96),
  ]);
  const tuft = (branch: Branch, number: number, size: number) => {
    const organId = id + ":tuft-" + number;
    graph.organs.set(organId, { id: organId, kind: "leaf", branchId: branch.id, distance: branch.activeLength,
      spin: (rng.next() - .5) * .75, scale: size + .045 * rng.next(), active: true });
  };
  tuft(lower, 1, .96);
  tuft(rear, 2, .80);
  tuft(leader, 3, 1.08);
  return graph;
}
