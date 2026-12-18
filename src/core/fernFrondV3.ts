import { cumulativeRestDistances, sampleBranch } from "./arcLength.ts";
import { sampleMaterialFrame } from "./frames.ts";
import { addBranch, makeChain } from "./generatorSupport.ts";
import { add, addScaled, cross, dot, normalize, scale, vec3, type Vec3 } from "./math.ts";
import { FERN_FROND_RESPONSE } from "./materialResponse.ts";
import { Mulberry32 } from "./prng.ts";
import { FERN_V3, fernIdentity } from "./specimen.ts";
import type { PlantGraph } from "./types.ts";

// Station, signed size, angle forward from the normal to the rachis.
// The crozier's first section ends at the beginning of the coil.
type Pinna = [number, number, number];
const plume: Pinna[] = [
  [.24, .75, .26], [.275,-.78,.27], [.365,1.02,.34], [.397,-1.06,.31],
  [.483,1.13,.425], [.515,-1.07,.44], [.598,1.01,.58], [.627,-.90,.58],
  [.693,.78,.71], [.719,-.7,.65], [.782,.61,.72], [.804,-.56,.71],
  [.853,.45,.89], [.876,-.42,.82], [.924,.29,1.03], [.938,-.27,.97], [1,.29,1.54],
];
const cascade: Pinna[] = [
  [.222,-.63,.24], [.267,.54,.33], [.322,-.86,.32], [.395,.54,.31],
  [.418,-.96,.55], [.523,-1.03,.76], [.538,.69,.34], [.594,-.99,.81],
  [.672,.66,.39], [.679,-.81,.83], [.765,-.67,.82], [.789,.54,.43],
  [.84,-.53,.85], [.897,.43,.66], [.921,-.4,1.08], [1,.32,1.54],
];
const crozier: Pinna[] = [
  [.36,-.65,.31], [.438,.78,.45], [.536,-.87,.52],
  [.638,.57,.62], [.701,-.68,.67], [.832,-.55,.84], [.957,-.4,1.02],
  [1.095,-.31,1.06], [1.185,-.24,1.11], [1.259,-.19,1.17], [1.335,-.14,1.21],
];

/** A pinna is one prunable feather. Both the curve of the rachis and the
 * facing of each individual stalk belong to the acquired material. */
export function createFernFrondV3(id: string, seed: number, base: Vec3): PlantGraph {
  seed >>>= 0;
  const {key, habit} = fernIdentity(seed);
  const graph: PlantGraph = {
    schemaVersion: 2, generatorVersion: FERN_V3, id, seed, rootBranchId: key + ":leader",
    branches: new Map(), organs: new Map(),
  };
  const rng = new Mulberry32(seed);
  const vary = (m: number) => (2*rng.next()-1)*m;
  const sign = rng.next() < .5 ? -1 : 1;
  const yaw = vary(.31);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const height = 1 + vary(.05), width = 1 + vary(.043), sway = vary(.24);
  const normal = vec3(-sign*s, 0, c);
  const point = (x: number, y: number, z: number) =>
    add(base, vec3(sign*(width*x*c-z*s), height*y, width*x*s+z*c));

  const points: Vec3[] = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i/steps, u = 1-t;
    if (habit === "plume") {
      points.push(point(t*(1.25+sway)-.52*Math.sin(Math.PI*t), 5.06*t-.83*t**4,
        -.21*Math.sin(t*4.6)+.18*t));
    } else if (habit === "cascade") {
      points.push(point(.52*t*u*u+7.1*t*t*u+2.95*t**3,
        (11.55+sway)*t*u*u+9.15*t*t*u+1.26*t**3, .48*t*t-.25*Math.sin(t*4.1)));
    } else {
      points.push(point(-.42*t*t*(3-2*t)+.36*t*(t-1)+(sway+.36)*Math.sin(Math.PI*t)*u, 3.32*t, -.23*Math.sin(Math.PI*t)));
    }
  }
  if (habit === "crozier") {
    // A decreasing radius leaves a small open eye at the centre. The full
    // scroll is real material that can be shortened or opened with a bend.
    const radius = .62+vary(.06), sweep = Math.PI*(2.86+vary(.15));
    for (let i=1; i<=64; i++) {
      const t=i/64, r = radius*(1-.9*t);
      points.push(point(-.42+radius-r*Math.cos(t*sweep), 3.32+r*Math.sin(t*sweep), .19*t));
    }
  }
  const rachis = addBranch(graph, {
    id: graph.rootBranchId, label: "fern rachis", kind: "trunk",
    parentId: null, parentDistance: 0, points,
    radius: habit === "crozier" ? .052 : .038, stiffness: FERN_FROND_RESPONSE.rachis,
  });

  const stations = cumulativeRestDistances(rachis);
  const layout = habit === "plume" ? plume : habit === "cascade" ? cascade : crozier;
  const twist = vary(.17);
  layout.forEach(([fraction,signedSize,tilt],i)=>{
    const side = Math.sign(signedSize), size = Math.abs(signedSize)*(1+vary(.068));
    // Fractions above one address the first revolution of the crozier.
    const f = fraction===1 ? 1 : fraction+vary(.004);
    const distance = f<=1 ? f*stations[steps]
      : stations[steps]+(f-1)*(rachis.activeLength-stations[steps]);
    const anchor = sampleBranch(rachis,distance);
    const out = scale(normalize(cross(anchor.tangent,normal)),sign*side);
    const angle = tilt+vary(.093);
    const depth = .1 + vary(.214) + side*(twist + .175*Math.sin(fraction*6.5));
    const direction = addScaled(addScaled(scale(out,Math.cos(angle)),anchor.tangent,Math.sin(angle)),normal,depth);
    const stalk = addBranch(graph,{
      id: key+":pinna-"+(i+1), label: "pinna stalk", kind: "petiole",
      parentId: rachis.id, parentDistance: distance,
      points: makeChain(anchor.position,.071+.052*size,3,direction,scale(anchor.tangent,.055)),
      radius: .0075+.004*size, stiffness: FERN_FROND_RESPONSE.stalk,
    });
    const frame = sampleMaterialFrame(stalk,stalk.activeLength);
    // Roll the local front into the frond plane, then give it its own pitch.
    const spin = Math.atan2(dot(normal,frame.binormal),dot(normal,frame.normal))
      + side*sign*(.24+twist+vary(.35));
    const leaf = stalk.id+":leaf";
    graph.organs.set(leaf,{id: leaf, kind:"leaf", branchId:stalk.id, distance:stalk.activeLength,
      spin, scale:size, active:true});
  });
  const lengths: Record<string,number> = {};
  for(const b of graph.branches.values()){
    lengths[b.id]=b.activeLength;
    for(const axis of ["x","y","z"] as const) if(Object.is(b.referenceNormal[axis],-0)) b.referenceNormal[axis]=0;
  }
  graph.specimen=Object.freeze({key,habit,lengths:Object.freeze(lengths)});
  return graph;
}
