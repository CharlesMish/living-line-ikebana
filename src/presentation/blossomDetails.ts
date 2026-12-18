import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const TAU = Math.PI * 2;
function noise(seed: number, salt: number) {
  let a = Math.imul(seed ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b);
  a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}

/** One closed receptacle. The circular base rises into a skirt of five or
 * seven pointed sepals. Longitudinal folds are on the reverse face; tips
 * clasp the corolla without sticking out through its face. Local +Z opens. */
export function createClaspingCalyx(seed: number, form: "violet" | "flowering") {
  const violet = form === "violet", lobes = violet ? 5 : 7;
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const sides = lobes * 8;
  const loop = (fn: (theta: number, lobe: number, ridge: number) => [number, number, number]) => {
    const start = positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const theta = TAU * (i - 2.4) / sides;
      const offset = (i % 8 - 4) / 4;
      const ridge = Math.pow(Math.max(0, 1 - Math.abs(offset)), 1.25);
      const [r, z, light] = fn(theta, Math.floor(i / 8), ridge);
      positions.push(r * Math.cos(theta), r * Math.sin(theta), z);
      colors.push(light * .92, light, light * .86);
    }
    return start;
  };
  const violetScale = violet ? 1 : 1.32;
  const loops = [
    loop(() => [.015 * violetScale, -.035, .67]),
    loop((_a, _j, ridge) => [(.036 + .005 * ridge) * violetScale, -.029 - .006 * ridge, .67 + .1 * ridge]),
  ];
  for (const t of [.32, .65, 1]) loops.push(loop((_a, j, ridge) => {
    const reach = (.074 + .019 * noise(seed, 14 + j)) * ridge;
    return [(0.040 + t * (.016 + reach)) * violetScale, -.022 + (violet ? .027 : .016) * t - .012 * ridge * (1 - t),
      .77 + .12 * t + .06 * ridge];
  }));
  for (let k = 0; k < loops.length - 1; k++) for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, a = loops[k] + i, b = loops[k] + j, c = loops[k + 1] + i, d = loops[k + 1] + j;
    indices.push(a, b, c, b, d, c);
  }
  const top = positions.length / 3;
  positions.push(0,0,.013, 0,0,-.035); colors.push(.72,.76,.65, .6,.65,.52);
  for (let i=0;i<sides;i++) {
    const j=(i+1)%sides, last=loops[loops.length-1];
    indices.push(last+i,last+j,top, j,i,top+1);
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  result.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  result.setIndex(indices); result.computeVertexNormals(); result.computeBoundingSphere();
  result.name = "living-line/" + form + "-sepals";
  return result;
}

export interface Stamen {
  foot: THREE.Vector3;
  tip: THREE.Vector3;
  angle: number;
  size: number;
}
/** A repeatable loose cluster of short filaments. The anther and its stem
 * always use the same tip; differences in radius/height belong to the organ. */
export function blossomStamens(seed: number, count: number, ring: number, height: number): Stamen[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i + (noise(seed, 4*i) - .5)*.44 + noise(seed, 48)) * TAU / count;
    const reach = ring * (.78 + .32 * noise(seed, 4*i + 1));
    const z = height * (.85 + .35 * noise(seed, 4*i + 2));
    return { foot: new THREE.Vector3(Math.cos(angle)*ring*.48, Math.sin(angle)*ring*.48, height*.59),
      tip: new THREE.Vector3(Math.cos(angle)*reach, Math.sin(angle)*reach, z),
      angle, size: .80 + .28*noise(seed, 4*i + 3) };
  });
}
export function createBlossomFilaments(stamens: readonly Stamen[]) {
  const parts=stamens.map(({foot,tip}) => {
    const axis=tip.clone().sub(foot);
    const g=new THREE.CylinderGeometry(.002,.003,axis.length(),5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize()));
    const center=foot.clone().lerp(tip,.5); g.translate(center.x,center.y,center.z);
    return g;
  });
  const mesh=mergeGeometries(parts)!; parts.forEach(part=>part.dispose());
  mesh.name="living-line/blossom-filaments"; return mesh;
}
