import { WHITE_PINE_VERSION } from "../core/japaneseWhitePine.ts";
import type { Branch, PlantGraph } from "../core/types.ts";
import { sampleBranch } from "../core/arcLength.ts";
import { sampleMaterialFrame, transportNormal } from "../core/frames.ts";
import { add, normalize, subtract } from "../core/math.ts";
import { botanicalSeed } from "./botanicalGeometry.ts";
import { tubeSkin, type StemShape } from "./stemShape.ts";
import { toThree, type TubeSkin } from "./geometry.ts";

export const WOOD_SIDES = 20;
export interface OldCut { at: number; angle: number; halfLength: number; halfAngle: number }

/** An occasional old wound on some leaders. Use the permanent attachment record,
 * including detached shoots, so editing never creates, moves or heals a scar. */
export function oldCut(graph: PlantGraph, branch: Branch): OldCut | undefined {
  if (!graph.specimen || branch.parentId !== null) return;
  const chance = botanicalSeed("old cut", graph.seed) / 4294967296;
  if (chance >= .36) return;
  let first = Infinity;
  for (const b of graph.branches.values()) if (b.parentId === branch.id) first = Math.min(first, b.parentDistance);
  if (!Number.isFinite(first) || first < .78) return;
  const spin = botanicalSeed("old cut spin", graph.seed) / 4294967296;
  return {
    at: first - .27 - .22 * chance,
    angle: (spin - .5) * Math.PI * 2,
    halfLength: branch.radius * (.72 + .46 * chance),
    halfAngle: .49 + .24 * chance,
  };
}

/** Sample only the extra visible rings near raised tissue. Added stations
 * never enter the graph, bend solver, selection, proxies or the saved bowl. */
export function grownWood(graph: PlantGraph, branch: Branch, shape: StemShape,
  original: readonly number[], cut: boolean) {
  const start = original[0], end = original.at(-1)!;
  const stations = [...original];
  const addRings = (mid: number, step: number, lo: number, hi: number) => {
    for (let i = lo; i <= hi; i++) {
      const s = mid + step*i;
      if (s > start && s < end && stations.every(t => Math.abs(t-s) > .0001)) stations.push(s);
    }
  };
  const phase = (id: string) => botanicalSeed("flare:"+id,graph.seed)*Math.PI/2147483648;
  const buds = [...graph.branches.values()].filter(b => b.parentId === branch.id && b.kind !== "pedicel")
    .sort((a,b) => a.parentDistance-b.parentDistance).map(b => {
      const width = Math.max(.034, b.radius*1.75);
      addRings(b.parentDistance, width*.42, -5, 5);
      return {at:b.parentDistance, width, angle:phase(b.id)};
    });
  const base = shape.baseRadius, spin = phase(branch.id);
  const pine = graph.generatorVersion === WHITE_PINE_VERSION;
  if (branch.parentId) {
    if (pine) addRings(0,base*.23,1,24);
    else addRings(0,base*.32,1,12);
  }
  const old = oldCut(graph,branch);
  if (old) addRings(old.at,old.halfLength*.21,-7,7);
  stations.sort((a,b) => a-b);

  // Transport from the actual base even for a distal preview. At a knot
  // bisect unit tangents so shortening the next segment cannot tilt the ring.
  const points = stations.map(s=>sampleBranch(branch,s).position);
  const frames = stations.map((s,i) => {
    const frame = sampleMaterialFrame(branch,s);
    let tangent = frame.tangent;
    if (s > 0 && s < end && original.includes(s)) {
      const next = normalize(subtract(points[i+1],points[i]),tangent);
      tangent = normalize(add(frame.tangent,next),tangent);
    }
    return {tangent:toThree(tangent),normal:toThree(transportNormal(frame.normal,frame.tangent,tangent))};
  });
  const gaussian = (x: number) => Math.exp(-x*x);
  function radius(s:number,a:number) {
    let swell=1;
    // A long cheek of bark on one side of the shoot and a short rolled lip
    // opposite. Let it disappear inside the parent, clear of the cut face.
    if (branch.parentId) {
      const side = Math.cos(a-spin);
      const u = s/base;
      if (pine) {
        // The collar spreads at the surface of the larger limb, then
        // draws in gradually. Keep the buried base inside the leader.
        const lip = 1.31 + .21*side;
        const flare = (.41 + .09*side)*gaussian((u-lip)/(u < lip ? .91 : 1.16));
        return shape.radiusAt(s,a)*(1+flare);
      }
      const shoulder = 1.06+.32*side+.11*Math.sin(2*a+spin);
      swell += (.285+.105*side)*gaussian((u-shoulder)/1.39)
        + .073*gaussian((u-shoulder-.69)/.41);
    }
    for (const bud of buds) {
      const side = Math.cos(a-bud.angle);
      const u = (s-bud.at)/bud.width;
      swell += (.081+.058*side)*gaussian((u+.26*side+.1)/1.39);
    }
    if (old) {
      const x=Math.sin(a-old.angle)/old.halfAngle;
      const y=(s-old.at)/old.halfLength+.13*x;
      const r=Math.cos(a-old.angle)<0 ? 5 : Math.hypot(x,y);
      swell += .135*gaussian((r-.84)/.36)-.055*gaussian(r/.44);
    }
    return shape.radiusAt(s,a)*swell;
  }
  const skin: TubeSkin = {...tubeSkin(shape,stations,cut?"cut":"natural"),frames,radius};
  return {skin,points};
}
