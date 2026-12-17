import { sampleBranch } from "./arcLength.ts";
import { sampleMaterialFrame } from "./frames.ts";
import { addBranch } from "./generatorSupport.ts";
import { SILVER_SEED_RESPONSE as response } from "./materialResponse.ts";
import { add, lerp, vec3, type Vec3 } from "./math.ts";
import { Mulberry32 } from "./prng.ts";
import { SILVER_V2, silverIdentity } from "./specimen.ts";
import type { Branch, PlantGraph } from "./types.ts";

type Knot = [number, number, number];

/** Dry honesty. Each inflorescence has its own silhouette. The empty
 * pedicels on Last Light are real branches that never bore a saved disc. */
export function createSilverSeedV2(id: string, seed: number, base: Vec3): PlantGraph {
  seed >>>= 0;
  const { key, habit } = silverIdentity(seed);
  const graph: PlantGraph = {
    id, seed, schemaVersion: 2, generatorVersion: SILVER_V2,
    rootBranchId: key + ":leader", branches: new Map(), organs: new Map(),
  };
  const random = new Mulberry32(seed);
  const sway = (range: number) => (2 * random.next() - 1) * range;
  const hand = random.next() < .5 ? -1 : 1;
  const yaw = sway(.19), lean = sway(.07);
  const span = (habit === "drift" ? .954 : 1) + sway(.058);
  const height = (habit === "drift" ? 1 : .966) + sway(.046);
  function offset([x,y,z]: Knot) {
    const a = x * span + lean * y, c = Math.cos(yaw), s = Math.sin(yaw);
    return vec3(hand * (a*c - z*s), y*height, a*s + z*c);
  }

  function axis(name: string, parent: Branch | null, station: number, path: Knot[]) {
    const at = parent ? parent.activeLength * (station + sway(.012)) : 0;
    const start = parent ? sampleBranch(parent, at).position : { ...base };
    const knots = [start, ...path.map(([x,y,z]) =>
      add(start, offset([x+sway(.023), y+sway(.021), z+sway(.042)])))];
    const points = [start];
    // Ease the dry stem through its little changes in direction.
    for (let i = 1; i < knots.length - 1; i++) {
      const a = lerp(knots[i], knots[i-1], .28), b = lerp(knots[i], knots[i+1], .28);
      points.push(a, lerp(knots[i], lerp(a,b,.5), .46), b);
    }
    points.push(knots.at(-1)!);
    return addBranch(graph, {
      id: key + ":" + name, label: parent ? "seed spray" : "dry seed stem",
      parentId: parent?.id ?? null, parentDistance: at, points,
      kind: parent ? "lateral" : "trunk", radius: parent ? .016 : .034,
      stiffness: parent ? response.arm : response.stem,
    });
  }

  let number = 0;
  function stalk(parent: Branch, station: number, reach: Knot, tilt = 0, size = 0) {
    const at = parent.activeLength * (station === 1 ? 1 : station + sway(.012));
    const anchor = sampleBranch(parent, at).position;
    const [x,y,z] = reach;
    const tip = add(anchor, offset([x+sway(.024), y+sway(.026), z+sway(.036)]));
    const knee = add(lerp(anchor, tip, .48), offset([x*.14+sway(.02), -.028, sway(.032)]));
    const stem = addBranch(graph, {
      id: parent.id + ":stalk-" + (++number), kind: "pedicel",
      label: size ? "seed-disc stem" : "spent stalk",
      parentId: parent.id, parentDistance: at, stiffness: response.stalk,
      points: [anchor, lerp(anchor,knee,.65), lerp(knee,tip,.29), tip],
      radius: (size ? .0085 : .008) + sway(.0008),
    });
    if (!size) return;
    // Roll the face about the *tip* tangent, even for strongly leaning stalks.
    const frame = sampleMaterialFrame(stem, stem.activeLength);
    const spin = Math.atan2(frame.binormal.z, frame.normal.z) + hand * (tilt + sway(.21));
    const disc = stem.id + ":disc";
    graph.organs.set(disc, {
      id: disc, kind: "seedpod", branchId: stem.id, distance: stem.activeLength,
      spin, scale: size + sway(.044), active: true,
    });
  }

  if (habit === "moon") {
    const main = axis("leader", null, 0, [
      [-.06,.78,.03], [.08,1.49,.11], [-.08,2.25,.04],
      [.16,2.89,-.17], [.11,3.58,-.2], [.26,4.13,-.08],
    ]);
    const low = axis("low", main, .32, [[-.45,.32,.05],[-1.21,.52,.24],[-1.54,.8,.43]]);
    const far = axis("far", main, .46, [[.47,.28,-.09],[.95,.57,-.09],[1.41,.65,.17]]);
    const near = axis("near", main, .64, [[-.37,.34,.2],[-.83,.48,.55],[-1.19,.7,.71]]);
    stalk(low,.53,[-.02,.38,-.11],.33,1.02);
    stalk(low,1,[-.24,.32,.12],-.41,1.12);
    stalk(far,.42,[.1,.38,.27],-.58,.98);
    stalk(far,1,[.26,.37,-.07],.33,1.06);
    stalk(near,.46,[-.13,.29,.21],.57,.86);
    stalk(near,1,[-.31,.24,-.01],-.22,.98);
    stalk(main,.79,[.38,.24,.08],.73,.94);
    stalk(main,.925,[-.28,.26,.06],-.37,.84);
    stalk(main,1,[.11,.35,-.04],.18,.85);
  } else if (habit === "drift") {
    const main = axis("leader", null, 0, [
      [.07,.59,.14], [.53,1.29,.08], [.98,1.66,-.24],
      [1.48,2.05,-.14], [1.94,2.18,.14],
    ]);
    const upper = axis("upper", main, .42, [[.02,.49,-.19],[.31,1.02,-.21],[.4,1.48,-.41]]);
    const low = axis("low", main, .56, [[.52,-.01,.23],[.99,-.28,.55],[1.29,-.35,.76]]);
    stalk(upper,.56,[-.28,.37,.18],-.25,1.03);
    stalk(upper,1,[.28,.47,.13],.53,.86);
    stalk(low,.51,[.21,-.27,.12],.83,.83);
    stalk(low,1,[.37,-.12,-.11],.26,.99);
    stalk(main,.76,[.25,.36,.21],-.49,1.02);
    stalk(main,1,[.4,.18,-.07],.11,1.05);
  } else {
    const main = axis("leader", null, 0, [
      [.12,.67,.05], [.09,1.49,-.06], [-.42,2.29,-.12], [-.51,2.95,.12],
      [-.97,3.69,.16], [-1.48,4.13,-.17],
    ]);
    const low = axis("low", main, .37, [[.19,.3,.12],[.72,.55,.37],[1.04,1.12,.52]]);
    const high = axis("high", main, .58, [[-.46,.29,-.34],[-1,.37,-.26],[-1.39,.54,-.18]]);
    stalk(low,.48,[.07,.32,.06]);
    stalk(low,1,[.11,.39,.04],-.39,1.12);
    stalk(high,.67,[-.02,.24,.08]);
    stalk(high,1,[-.3,.23,.13]);
    stalk(main,.76,[.09,.26,-.08]);
    stalk(main,.92,[-.36,.06,.23]);
    stalk(main,1,[-.08,.37,.17],.27,.91);
  }
  const lengths: Record<string, number> = {};
  for (const b of graph.branches.values()) {
    lengths[b.id] = b.activeLength;
    for (const k of ["x","y","z"] as const) if (Object.is(b.referenceNormal[k], -0)) b.referenceNormal[k] = 0;
  }
  graph.specimen = Object.freeze({key, habit, lengths: Object.freeze(lengths)});
  return graph;
}
