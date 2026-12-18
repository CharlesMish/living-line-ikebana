import * as THREE from "three";
import { forEachLobedRib, lobedPrimaryTips, LOBED_PALM_Y } from "./lobedLeafGeometry.ts";

type Point = { x: number; y: number };
const cross = (a: Point, b: Point, c: Point) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** Along each primary vein the blade rises from its shared palm, then rolls
 * over toward the tip. A shorter outer lobe bends earlier than the long
 * center finger. Only local Z changes; the notches and attachment stay put. */
export function cupPalmateLobes(lamina: THREE.BufferGeometry, seed: number, strength: number) {
  const position = lamina.getAttribute("position");
  const sample = (i: number) => {
    const h = Math.imul(seed ^ Math.imul(i + 713, 0x9e3779b1), 0x85ebca6b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const foot = new THREE.Vector2();
  const ribs = [foot, ...lobedPrimaryTips(seed), foot].map((tip, i) => ({
    angle: i === 0 ? -Math.PI : i === 6 ? Math.PI : Math.atan2(tip.x, tip.y - LOBED_PALM_Y),
    length: Math.hypot(tip.x, tip.y - LOBED_PALM_Y),
    flex: i === 0 || i === 6 ? 0 : (i === 3 ? .71 : 1) * (.87 + .26 * sample(i)),
    crown: .07 + .024 * sample(i + 5),
  }));

  for (let n = 0; n < position.count; n++) {
    const x = position.getX(n), y = position.getY(n) - LOBED_PALM_Y;
    const radius = Math.hypot(x, y), angle = Math.atan2(x, y);
    let j = 1;
    while (j < ribs.length - 1 && angle > ribs[j]!.angle) j++;
    const left = ribs[j - 1]!, right = ribs[j]!;
    const t = THREE.MathUtils.smoothstep(angle, left.angle, right.angle);
    const length = THREE.MathUtils.lerp(left.length, right.length, t);
    const flex = THREE.MathUtils.lerp(left.flex, right.flex, t);
    const crown = THREE.MathUtils.lerp(left.crown, right.crown, t);
    const u = Math.min(1.04, radius / length);
    const arch = length * flex * (crown * Math.sin(Math.PI * u) - .185 * u ** 3);
    position.setZ(n, position.getZ(n) + strength * arch);
  }
  position.needsUpdate = true;
  lamina.computeVertexNormals();
  lamina.computeBoundingBox();
  lamina.computeBoundingSphere();
}

// Keep the part of a convex XY polygon on the left side of a directed edge.
function clip(points: Point[], a: Point, b: Point): Point[] {
  const result: Point[] = [];
  let prev = points.at(-1)!;
  for (const point of points) {
    const f = cross(a, b, prev), g = cross(a, b, point);
    if ((f >= 0) !== (g >= 0)) {
      const t = f / (f - g);
      result.push({ x: prev.x + (point.x - prev.x) * t, y: prev.y + (point.y - prev.y) * t });
    }
    if (g >= 0) result.push(point);
    prev = point;
  }
  return result;
}

type Vertex = THREE.Vector3 & { normal: THREE.Vector3 };
type Facet = {
  a: Vertex; b: Vertex; c: Vertex; area: number;
  x0: number; x1: number; y0: number; y1: number;
};

/** Clip each tapered ribbon, one trapezoid, against the actual blade facets.
 * Projecting only its ends leaves a chord that can pass through a recurved
 * tip. The two vein meshes are computed once and own independent buffers. */
export function seatedPalmateVeins(lamina: THREE.BufferGeometry, seed: number) {
  const p = lamina.getAttribute("position"), n = lamina.getAttribute("normal"), index = lamina.index!;
  const verts = Array.from({ length: p.count }, (_, i) => Object.assign(new THREE.Vector3().fromBufferAttribute(p, i),
    { normal: new THREE.Vector3().fromBufferAttribute(n, i) }));
  const facets: Facet[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = verts[index.getX(i)]!, b = verts[index.getX(i + 1)]!, c = verts[index.getX(i + 2)]!;
    facets.push({ a, b, c, area: cross(a, b, c), x0: Math.min(a.x, b.x, c.x), x1: Math.max(a.x, b.x, c.x),
      y0: Math.min(a.y, b.y, c.y), y1: Math.max(a.y, b.y, c.y) });
  }

  const positions: number[] = [], normals: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [];
  const normal = new THREE.Vector3();
  forEachLobedRib(seed, (from, to, width) => {
    const across = new THREE.Vector2(from.y - to.y, to.x - from.x).normalize();
    const corners = [
      from.clone().addScaledVector(across, -width), to.clone().addScaledVector(across, -width * .15),
      to.clone().addScaledVector(across, width * .15), from.clone().addScaledVector(across, width),
    ];
    const x0 = Math.min(...corners.map(p => p.x)), x1 = Math.max(...corners.map(p => p.x));
    const y0 = Math.min(...corners.map(p => p.y)), y1 = Math.max(...corners.map(p => p.y));
    for (const facet of facets) {
      if (x1 < facet.x0 || x0 > facet.x1 || y1 < facet.y0 || y0 > facet.y1) continue;
      const { a, b, c, area } = facet;
      let polygon = clip(corners, a, b);
      if (polygon.length < 3) continue;
      polygon = clip(polygon, b, c);
      if (polygon.length < 3) continue;
      polygon = clip(polygon, c, a);
      if (polygon.length < 3) continue;

      const start = positions.length / 3;
      for (const q of polygon) {
        const u = cross(b, c, q) / area, v = cross(c, a, q) / area, w = cross(a, b, q) / area;
        positions.push(q.x, q.y, u * a.z + v * b.z + w * c.z + .0018);
        normal.copy(a.normal).multiplyScalar(u).addScaledVector(b.normal, v).addScaledVector(c.normal, w).normalize();
        normals.push(normal.x, normal.y, normal.z);
        colors.push(.81, .91, .75);
        uvs.push(q.x / 1.25 + .5, q.y / 1.15);
      }
      for (let k = 1; k < polygon.length - 1; k++) {
        if (cross(polygon[0]!, polygon[k]!, polygon[k + 1]!) > 1e-12) indices.push(start, start + k, start + k + 1);
      }
    }
  });
  const front = new THREE.BufferGeometry();
  front.name = "living-line/lobed-leaf-veins";
  front.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  front.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  front.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  front.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  front.setIndex(indices);
  front.computeBoundingBox();
  front.computeBoundingSphere();

  const reverse = front.clone();
  reverse.name = "living-line/lobed-leaf-reverse-veins";
  const back = reverse.getAttribute("position"), color = reverse.getAttribute("color");
  for (let i = 0; i < back.count; i++) {
    back.setZ(i, back.getZ(i) - .0042);
    color.setXYZ(i, .97, .99, .96);
  }
  reverse.computeBoundingBox();
  reverse.computeBoundingSphere();
  return { front, reverse };
}
