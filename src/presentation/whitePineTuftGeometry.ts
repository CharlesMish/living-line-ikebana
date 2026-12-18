import * as THREE from "three";
import { Mulberry32 } from "../core/prng.ts";

/** One terminal short shoot of Japanese white pine. Each fascicle holds five
 * needles, borne together on one side of the shoot rather than radiating
 * independently from a point. The short shoot and all its needles share one
 * indexed mesh, local +Y along the shoot. No textures, alpha cards or camera
 * facing surfaces. The same organ seed rebuilds the same pad after an edit. */
export function createWhitePineTuftGeometry(seed: number): THREE.BufferGeometry {
  const rng = new Mulberry32(seed);
  const random = () => rng.next();
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const tau = 2 * Math.PI;
  const start = tau * random();
  const lean = new THREE.Vector3(0.036 * Math.cos(start), 0, 0.036 * Math.sin(start));
  const vertex = (p: THREE.Vector3, r: number, g: number, b: number) => {
    const i = positions.length / 3;
    positions.push(p.x, p.y, p.z);
    colors.push(r, g, b);
    return i;
  };
  const stitch = (a: number, b: number, sides: number) => {
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      indices.push(a + k, b + k, a + j, a + j, b + k, b + j);
    }
  };
  const spine = (t: number) => new THREE.Vector3(lean.x * t * t, 0.435 * t, lean.z * t * t);

  // A warm-grey twig connects every fascicle to the attachment. Narrow it to
  // a point under the newest needles; no abandoned stick pokes above the pad.
  const sides = 7;
  for (let i = 0; i < 4; i++) {
    const t = i / 3, center = spine(t), r = 0.021 * (1 - 0.77 * t);
    for (let k = 0; k < sides; k++) {
      const a = tau * k / sides;
      vertex(new THREE.Vector3(center.x + r * Math.cos(a), center.y, center.z + r * Math.sin(a)),
        0.77, 0.36 + 0.05 * t, 0.19);
    }
    if (i) stitch((i - 1) * sides, i * sides, sides);
  }
  // From an older, flaring ruff to a narrower, forward-swept young tip.
  // A staggered spiral plus a shallow lee side breaks the outline without
  // making random needle balls. Five needles leave the exact same seat.
  // A shorter, sheltered layer of needles fills the woody heart. Its breadth
  // is carried by real fascicles, not a solid ellipsoid under the fine tips.
  const outerCount = 29, innerCount = 19;
  for (let i = 0; i < outerCount + innerCount; i++) {
    const inner = i >= outerCount;
    const t = inner ? 0.06 + 0.80 * (i - outerCount + random()) / innerCount
      : (i + 0.2 + 0.6 * random()) / outerCount;
    const a = start + i * 2.39996323 + 0.25 * (random() - 0.5);
    const cos = Math.cos(a), sin = Math.sin(a);
    const outward = new THREE.Vector3(cos, 0, sin);
    const seat = spine(t).addScaledVector(outward, 0.014 * (1 - t * 0.62));
    const lee = 0.86 + 0.14 * Math.cos(a - start);
    const reach = (0.33 + 0.11 * Math.sin(Math.PI * t) - 0.18 * t * t)
      * lee * (0.90 + 0.16 * random()) * (inner ? 0.73 : 1);
    const lift = (0.08 + 0.24 * t + 0.08 * random()) * (inner ? 0.72 : 1);
    const twist = (random() - 0.5) * 0.46;
    const wax = (inner ? 0.53 : 0.78) + random() * 0.22;
    const bundlePhase = tau * random();

    for (let n = 0; n < 5; n++) {
      const fan = bundlePhase + n * tau / 5 + (random() - 0.5) * 0.24;
      const spread = 0.16 + random() * 0.10;
      const direction = a + Math.cos(fan) * spread;
      const length = 0.88 + 0.18 * random();
      const width = (inner ? 0.015 : 0.0115) + 0.0035 * random();
      const rise = lift + Math.sin(fan) * 0.074;
      const angle = (u: number) => direction + twist * u;
      const center = (u: number) => {
        const rad = reach * length * u;
        // A slight lift at first, then the easy outward bend of an older needle.
        return new THREE.Vector3(seat.x + rad * Math.cos(angle(u)),
          seat.y + u * rise * length + 0.046 * Math.sin(Math.PI * u),
          seat.z + rad * Math.sin(angle(u)));
      };

      const root = positions.length / 3;
      const rings = inner ? [0, 0.47] : [0, 0.34, 0.76];
      for (const u of rings) {
        const p = center(u), along = center(u + 0.001).sub(p).normalize();
        const across = new THREE.Vector3(-Math.sin(angle(u)), 0, Math.cos(angle(u)));
        const depth = new THREE.Vector3().crossVectors(across, along).normalize();
        across.crossVectors(along, depth).normalize();
        const w = width * (u === 0 ? 0.46 : u < 0.5 ? 1 : 0.72);
        // Convex three-sided cross section keeps a fine line even edge-on. One
        // inner face is waxier and cooler; the buried bases stay dark green.
        for (let k = 0; k < 3; k++) {
          const b = k * tau / 3, shade = (0.37 + 0.63 * u) * wax * (k === 0 ? 1.32 : 0.96);
          vertex(p.clone().addScaledVector(across, Math.cos(b) * w).addScaledVector(depth, Math.sin(b) * w * 0.58),
            shade * (k === 0 ? 1.04 : 0.82), shade, shade * (k === 0 ? 1.09 : 0.87));
        }
      }
      for (let j = 1; j < rings.length; j++) stitch(root + 3 * (j - 1), root + 3 * j, 3);
      const last = root + 3 * (rings.length - 1);
      const tip = vertex(center(1), wax * 1.02, wax * 1.13, wax * 1.04);
      for (let k = 0; k < 3; k++) indices.push(last + k, tip, last + (k + 1) % 3);
    }
  }

  const g = new THREE.BufferGeometry();
  g.name = "living-line/white-pine-needle-tuft";
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
