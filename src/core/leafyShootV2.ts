import { sampleBranch } from "./arcLength.ts";
import { sampleMaterialFrame } from "./frames.ts";
import { addBranch } from "./generatorSupport.ts";
import { LEAFY_RESPONSE } from "./materialResponse.ts";
import { add, addScaled, dot, lerp, normalize, vec3, type Vec3 } from "./math.ts";
import { Mulberry32 } from "./prng.ts";
import { LEAFY_V2, leafyIdentity } from "./specimen.ts";
import type { Branch, PlantGraph } from "./types.ts";

type Knot = [number, number, number];
// Station, final petiole direction, relative blade size and turn toward the sky.
type Leaf = [number, number, number, number, number, number];

/** A young woody shoot. The leaf-size gradient, attachment and facing all
 * belong to the cutting, including the leaves lost to earlier cuts. */
export function createLeafyShootV2(id: string, seed: number, base: Vec3): PlantGraph {
  seed >>>= 0;
  const { key, habit } = leafyIdentity(seed);
  const graph: PlantGraph = {
    id, seed, schemaVersion: 2, generatorVersion: LEAFY_V2, rootBranchId: key + ":leader",
    branches: new Map(), organs: new Map(),
  };
  const random = new Mulberry32(seed);
  const vary = (amplitude: number) => (2 * random.next() - 1) * amplitude;
  const hand = random.next() < .5 ? -1 : 1;
  const yaw = vary(.23), c = Math.cos(yaw), s = Math.sin(yaw);
  const rotate = (x: number, y: number, z: number) => vec3(hand * (x*c - z*s), y, x*s + z*c);
  const rise = habit === "reach" ? .975 + vary(.041) : 1 + vary(.058);
  const drift = vary(.085);

  function shoot(label: string, parent: Branch | null, fraction: number, radius: number, knots: Knot[]) {
    const at = parent ? (fraction + vary(.013)) * parent.activeLength : 0;
    const start = parent ? sampleBranch(parent, at).position : base;
    const span = 1 + vary(.066);
    const path = [start, ...knots.map(([x,y,z]) => add(start, rotate(
      x*span + y*drift + vary(.042), y*rise + vary(.025), z + vary(.055))))];
    const points = [start];
    // Round the nodes, retaining a slight change of direction between internodes.
    for (let i = 1; i < path.length - 1; i++) {
      const a = lerp(path[i], path[i-1], .39), b = lerp(path[i], path[i+1], .39);
      points.push(a, lerp(path[i], lerp(a,b,.5), .5), b);
    }
    points.push(path.at(-1)!);
    return addBranch(graph, {
      id: key + ":" + label, label, kind: parent ? "lateral" : "trunk", parentId: parent?.id ?? null,
      parentDistance: at, points, radius, stiffness: LEAFY_RESPONSE.stem,
    });
  }

  function leaves(parent: Branch, layout: Leaf[]) {
    layout.forEach(([station,x,y,z,size,tilt], index) => {
      const at = (station === 1 ? 1 : station + vary(.012)) * parent.activeLength;
      const f = sampleBranch(parent, at);
      const axis = normalize(rotate(x + vary(.06), y + vary(.069), z + vary(.094)));
      const reach = .155 + size * .116 + vary(.025);
      const lift = normalize(addScaled(addScaled(axis, f.tangent, .37), vec3(0,1,0), .51));
      const a = addScaled(f.position, lift, reach * .36);
      const b = addScaled(a, normalize(lerp(lift,axis,.60)), reach * .32);
      const tip = addScaled(b, axis, reach * .32);
      const stalk = addBranch(graph, {
        id: parent.id + ":petiole-" + (index+1), label: "leaf stalk", kind: "petiole",
        parentId: parent.id, parentDistance: at, points: [f.position,a,b,tip],
        radius: .009 + .0065*size, stiffness: LEAFY_RESPONSE.stalk,
      });
      // The top face of each blade seeks the same light. Encode that attitude
      // just once in the transported frame at the end of its curved petiole.
      const end = sampleMaterialFrame(stalk, stalk.activeLength);
      const light = rotate(.11, tilt, .86);
      const spin = Math.atan2(dot(light,end.binormal), dot(light,end.normal)) + vary(.245);
      const leaf = stalk.id + ":leaf";
      graph.organs.set(leaf, {
        id: leaf, kind: "leaf", branchId: stalk.id, distance: stalk.activeLength,
        spin, scale: size*(1+vary(.074)), active: true,
      });
    });
  }

  if (habit === "reach") {
    const stem = shoot("leader", null, 0, .054, [
      [-.18,.65,.12],[-.14,1.19,.19],[.26,1.87,.04],[.54,2.54,-.24],
      [.53,3.19,-.27],[.79,3.77,-.09],[1.12,4.39,.04],
    ]);
    leaves(stem, [
      [.275,-.98,-.12,.31,1.13,1.04], [.397,.98,.24,.21,1.06,.51],
      [.565,-.83,.28,-.41,1.02,.58], [.68,.79,.48,.61,.90,1.54],
      [.8,-.69,.69,.35,.79,.38], [.91,.94,.35,-.16,.69,.44],
      [1,.12,.99,.15,.53,.28],
    ]);
  } else if (habit === "bower") {
    const stem = shoot("leader", null, 0, .06, [
      [.14,.62,.03],[.05,1.22,.18],[-.29,1.78,.06],[-.32,2.38,-.18],[-.09,2.89,-.28],
    ]);
    const lower = shoot("low arm", stem, .325, .032, [
      [.43,.41,.16],[.97,.54,.29],[1.52,.51,.22],[1.82,.68,.11],
    ]);
    const upper = shoot("high arm", stem, .534, .027, [
      [-.54,.24,-.19],[-.92,.61,-.12],[-1.36,.79,.14],
    ]);
    leaves(lower, [
      [.35,.46,-.38,.64,1.08,.76], [.51,.48,.74,-.3,.97,.45],
      [.782,.44,-.47,.25,.91,.81], [1,1,.32,.18,.75,1.36],
    ]);
    leaves(upper, [
      [.455,-.38,-.45,.64,1.02,1.02], [.76,-.27,.83,-.4,.88,.49],
      [1,-1,.06,.32,.82,.7],
    ]);
    leaves(stem, [
      [.69,.86,.23,.41,.84,.53], [.866,-.59,.57,.54,.73,.37],
      [1,.62,.78,-.02,.63,.32],
    ]);
  } else {
    const stem = shoot("leader", null, 0, .042, [
      [-.07,.66,.14],[.13,1.17,.06],[.76,1.58,-.16],[1.21,2.11,-.22],[1.28,2.61,.04],
    ]);
    leaves(stem, [
      [.51,-.88,.37,.24,1.10,.45], [.738,1,-.13,.46,.94,.96],
      [.88,-.52,.81,-.2,.63,.25], [1,.49,1,.08,.48,.44],
    ]);
  }

  const lengths: Record<string,number> = {};
  for (const b of graph.branches.values()) {
    lengths[b.id] = b.activeLength;
    for (const key of ["x","y","z"] as const) if (Object.is(b.referenceNormal[key], -0)) b.referenceNormal[key] = 0;
  }
  graph.specimen = Object.freeze({key, habit, lengths: Object.freeze(lengths)});
  return graph;
}
