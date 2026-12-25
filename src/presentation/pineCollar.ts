import { BufferAttribute, MathUtils, Vector3, type BufferGeometry } from "three";
import { sampleMaterialFrame } from "../core/frames.ts";
import type { Branch } from "../core/types.ts";
import { botanicalSeed } from "./botanicalGeometry.ts";
import { toThree } from "./geometry.ts";
import type { StemShape } from "./stemShape.ts";

/** Turn the shoot's normals toward the older wood where the two surfaces
 * meet. Carry the leader's grain around the shoulder in the same frame.
 * Nothing here displaces the leader or edits either centreline. */
export function joinPineShoot(geometry: BufferGeometry, leader: Branch, shape: StemShape,
  shoot: Branch, seed: number, stations: readonly number[], sides: number) {
  const normal = geometry.getAttribute("normal");
  const position = geometry.getAttribute("position");
  let join = geometry.getAttribute("pineJoin");
  if (!join || join.count !== position.count) {
    join = new BufferAttribute(new Float32Array(position.count * 4), 4);
    geometry.setAttribute("pineJoin", join);
  }
  // The leader is sampled at its permanent attachment. A shortened leader
  // still has exactly the same frame here. Project only the nearby cheek.
  const frame = sampleMaterialFrame(leader, shoot.parentDistance);
  const origin = toThree(frame.position), axis = toThree(frame.tangent);
  const u = toThree(frame.normal), v = toThree(frame.binormal);
  const key = botanicalSeed(leader.id, seed);
  const spin = (key & 65535) * (2 * Math.PI / 65536);
  const delta = new Vector3(), n = new Vector3();
  const r = shoot.radius;
  for (let i = 0; i < position.count; i++) {
    const s = stations[Math.floor(i / sides)];
    if (s === undefined || s > 6 * r) {
      join.setXYZW(i, 1, 0, 0, 0);
      continue;
    }
    delta.fromBufferAttribute(position, i).sub(origin);
    const along = delta.dot(axis);
    delta.addScaledVector(axis, -along);
    const at = shoot.parentDistance + along;
    const angle = Math.atan2(delta.dot(v), delta.dot(u));
    const gap = (delta.length() - shape.radiusAt(at, angle)) / r;
    const local = 1 - MathUtils.smoothstep(s / r, 3, 5);
    const shade = local * (1 - MathUtils.smoothstep(gap, -.1, 1.35));
    const turn = local * (1 - MathUtils.smoothstep(gap, -.16, .76));
    n.fromBufferAttribute(normal, i).lerp(delta.normalize(), turn);
    if (n.lengthSq() > 1e-10) {
      n.normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    }
    // Carry a unit circle across the wrap seam. Use the same texture pitch
    // and phases as dressBark, including for the discarded half of a cut.
    join.setXYZW(i, Math.cos(angle + spin), Math.sin(angle + spin),
      at / (1.16 + 7 * leader.radius) + (key >>> 16) / 65536, shade);
  }
  normal.needsUpdate = join.needsUpdate = true;
}
