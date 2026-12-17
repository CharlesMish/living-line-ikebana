import { sampleBranch } from "./arcLength.ts";
import { addBranch } from "./generatorSupport.ts";
import { BARE_RESPONSE } from "./materialResponse.ts";
import { add, lerp, vec3, type Vec3 } from "./math.ts";
import { Mulberry32 } from "./prng.ts";
import { BARE_V2, woodIdentity } from "./specimen.ts";
import type { Branch, PlantGraph } from "./types.ts";

type Knot = [number, number, number];

/** Quadratic shoulders leave a little straight wood on either side of a turn.
 * Knots are relative to the shoot's attachment in the cutting's growth plane. */
function shoulderLine(points: Vec3[]) {
  const line = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const before = lerp(p, points[i - 1], .32);
    const after = lerp(p, points[i + 1], .32);
    line.push(before, lerp(lerp(before, p, .5), lerp(p, after, .5), .5), after);
  }
  line.push(points.at(-1)!);
  return line;
}

export function createBareBranchV2(id: string, seed: number, base: Vec3): PlantGraph {
  seed >>>= 0;
  const { key, habit } = woodIdentity(seed);
  const graph: PlantGraph = {
    schemaVersion: 2, generatorVersion: BARE_V2, id, seed,
    rootBranchId: key + ":leader", branches: new Map(), organs: new Map(),
  };
  const random = new Mulberry32(seed);
  const vary = (width: number) => width * (random.next() * 2 - 1);
  // A common exposure across the cutting. Younger wood takes a little more light.
  const angle = vary(.38), c = Math.cos(angle), s = Math.sin(angle);
  const side = random.next() < .5 ? -1 : 1;
  const spread = 1 + vary(.12), lift = 1 + vary(.075), wind = vary(.095);
  const lengths: Record<string, number> = {};
  function shoot(name: string, parent: Branch | null, station: number, radius: number,
    stiffness: number, knots: Knot[]) {
    const distance = parent ? parent.activeLength * (station + vary(.024)) : 0;
    const seat = parent ? sampleBranch(parent, distance).position : base;
    const reach = parent ? 1 + vary(.13) : 1;
    const depth = 1 + vary(.26);
    const points = knots.map(([x, y, z]) => {
      const u = (x * spread + wind * y + vary(.029)) * side;
      const v = z * depth + vary(.024);
      return add(seat, vec3((c * u - s * v) * reach, (y * lift + vary(.024)) * reach, (s * u + c * v) * reach));
    });
    const branch = addBranch(graph, {
      id: key + ":" + name, label: name, kind: !parent ? "trunk" : radius > .028 ? "lateral" : "twig",
      parentId: parent?.id ?? null, parentDistance: distance, points: shoulderLine([seat, ...points]),
      radius, stiffness,
    });
    // Canonical JSON has one zero. Start the frame in that representation.
    for (const axis of ["x", "y", "z"] as const) {
      if (Object.is(branch.referenceNormal[axis], -0)) branch.referenceNormal[axis] = 0;
    }
    lengths[branch.id] = branch.activeLength;
    return branch;
  }
  const R = BARE_RESPONSE;
  if (habit === "shelf") {
    // A short heel, then the long shoulder over water. One shoot rises against it.
    const leader = shoot("leader", null, 0, .096, R.trunk, [
      [.09,.54,.06],[.39,.93,.05],[1.23,1.14,-.13],[1.77,1.09,-.19],
      [2.28,1.39,-.1],[2.9,1.43,.09],[3.45,1.8,.17],
    ]);
    const rise = shoot("riser", leader, .34, .054, R.answering, [
      [-.24,.66,-.14],[-.24,1.19,-.37],[-.63,1.74,-.44],[-.68,2.27,-.19],
    ]);
    shoot("weather tip", rise, .52, .025, R.spur, [[.31,.34,.18],[.46,.75,.34]]);
    shoot("undershoot", leader, .62, .035, R.counter, [[.36,-.23,.41],[.91,-.3,.69],[1.16,-.18,.86]]);
    shoot("spur", leader, .79, .021, R.spur, [[.12,.34,-.28],[.38,.57,-.34]]);
  } else if (habit === "fork") {
    // Keep the lower shaft uninterrupted. Two unequal crowns lean away in depth.
    const leader = shoot("leader", null, 0, .085, R.trunk, [
      [-.12,.87,.06],[.12,1.81,.12],[.04,2.85,-.08],[.25,3.44,-.26],
      [.78,4.02,-.38],[.93,4.82,-.28],[1.39,5.52,-.12],
    ]);
    const arm = shoot("high fork", leader, .55, .053, R.answering, [
      [-.53,.34,.23],[-1.05,.54,.36],[-1.39,1.27,.59],[-1.86,1.72,.55],
    ]);
    shoot("prong", arm, .5, .026, R.distal, [[-.47,.08,-.19],[-.99,.49,-.32]]);
    shoot("rear fork", leader, .72, .032, R.counter, [[.5,.11,-.58],[.85,.35,-.99],[1.08,.84,-1.07]]);
    shoot("spur", leader, .87, .019, R.spur, [[-.24,.26,.1],[-.33,.62,.27]]);
  } else {
    // A reverse curve around an empty centre. The forward twig stops short
    // of the returning tip so there is a real opening, even in elevation.
    const leader = shoot("leader", null, 0, .096, R.trunk, [
      [-.13,.72,.08],[.12,1.21,.15],[1.15,1.67,.07],[1.69,2.26,-.19],
      [1.57,3.04,-.39],[1.06,3.32,-.52],[.17,3.5,-.4],[-.5,4.18,-.16],
    ]);
    const gate = shoot("inner fork", leader, .22, .046, R.answering, [
      [-.5,.41,.39],[-.6,1.04,.61],[-.25,1.49,.61],
    ]);
    shoot("thorn", gate, .57, .022, R.spur, [[-.29,.07,.14],[-.64,.34,.24]]);
    shoot("outer spur", leader, .49, .037, R.counter, [[.43,.14,-.36],[.74,.59,-.54],[1.13,.8,-.69]]);
    shoot("crown", leader, .77, .027, R.distal, [[-.09,.42,-.32],[-.52,.93,-.41]]);
  }
  graph.specimen = Object.freeze({ key, habit, lengths: Object.freeze(lengths) });
  return graph;
}
