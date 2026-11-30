import * as THREE from "three";

/** Small authored surfaces used only by the two October violet cuttings. All
 * geometry is derived from a stable organ seed; no graph or camera dependence. */
function geometry(name: string, positions: number[], colors: number[], indices: number[]) {
  const result = new THREE.BufferGeometry();
  result.name = name;
  result.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  result.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  result.setIndex(indices);
  result.computeVertexNormals();
  result.computeBoundingSphere();
  return result;
}
const noise = (seed: number, salt: number) => {
  let n = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  n = Math.imul(n ^ n >>> 16, 0x85ebca6b) >>> 0;
  return (n >>> 0) / 4294967296;
};

/** One shallow saucer, with five free notched tips. The inner petal margins
 * meet on shared vertices. This avoids both a paper slit to the eye and two
 * intersecting sheets where the original petals overlapped. */
export function createVioletFloretGeometry(seed: number): THREE.BufferGeometry {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const rows = 8, columns = 6, joinedRows = 4, sheet = (rows + 1) * (columns + 1);
  const sector = Math.PI * 2 / 5;
  for (let petal = 0; petal < 5; petal++) {
    const start = positions.length / 3;
    const depth = noise(seed, petal + 20), fold = noise(seed, petal + 30);
    for (let face = 0; face < 2; face++) for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
      const t = row / rows, a = column / columns * 2 - 1;
      const envelope = Math.sin(Math.PI * t);
      const free = Math.max(0, 2 * t - 1);
      const edge = a * a, sculpt = 1 - edge * (1 - free);
      const notch = .011 * t ** 8 * Math.exp(-a * a * 10);
      const radial = .029 + .269 * t + .012 * (depth - .4) * t * sculpt
        - notch - (.017 * edge + .006 * edge * edge) * free ** 3;
      const halfAngle = sector / 2 - .39 * free * free;
      const seamSweep = .023 * envelope;
      const theta = petal * sector + a * halfAngle + seamSweep
        + .02 * (depth - .5) * t * sculpt;
      const cup = .014 + .052 * t * t + .016 * edge * envelope
        + ((depth - .5) * .024 + (fold - .5) * .024 * a) * t * t * sculpt;
      positions.push(radial * Math.cos(theta), radial * Math.sin(theta), cup + (face ? -.006 : 0));
      const vein = Math.exp(-a * a * 34) * envelope;
      const light = (face ? .72 : .86) + (face ? .16 : .11) * t - vein * (face ? .07 : .10);
      colors.push(light, light * (.95 + t * .035), Math.min(1, light * 1.07));
    }
    for (let face = 0; face < 2; face++) for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const a = start + face * sheet + row * (columns + 1) + column, b = a + 1, c = a + columns + 1, d = c + 1;
      if (face) indices.push(a, c, b, b, c, d); else indices.push(a, b, c, b, d, c);
    }
    const boundary = [
      ...Array.from({ length: columns + 1 }, (_, i) => i),
      ...Array.from({ length: rows }, (_, i) => (i + 1) * (columns + 1) + columns),
      ...Array.from({ length: columns }, (_, i) => rows * (columns + 1) + columns - i - 1),
      ...Array.from({ length: rows - 1 }, (_, i) => (rows - i - 1) * (columns + 1)),
    ];
    for (let i = 0; i < boundary.length; i++) {
      const a = start + boundary[i]!, b = start + boundary[(i + 1) % boundary.length]!;
      const localA = a - start, localB = b - start;
      // Upper and lower skins already continue into the adjacent sector here.
      const column = localA % (columns + 1);
      if ((column === 0 || column === columns) && column === localB % (columns + 1)
        && Math.max(localA, localB) < (joinedRows + 1) * (columns + 1)) continue;
      indices.push(a, a + sheet, b, b, a + sheet, b + sheet);
    }
  }
  // The +edge of each inner sector shares its neighbour's −edge. The faces
  // are a single continuous mesh from the eye to half the petal length.
  for (let i = 0; i < indices.length; i++) {
    const local = indices[i] % sheet, column = local % (columns + 1);
    if (column !== columns || Math.floor(local / (columns + 1)) > joinedRows) continue;
    const petal = Math.floor(indices[i] / (2 * sheet)), face = Math.floor(indices[i] / sheet) % 2;
    indices[i] = ((petal + 1) % 5 * 2 + face) * sheet + local - columns;
  }
  // The grid advances laterally before radially, so reverse its winding for
  // outward +Z front / −Z reverse normals, including the stitched rim.
  for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2]!, indices[i + 1]!];
  return geometry("living-line/violet-floret", positions, colors, indices);
}

/** One small tubular, two-lipped flower, opening along the stalk's local +Y.
 * The extended lower lip has three shallow lobes; the upper hood has two.
 * An inner surface, rim and root annulus keep the reverse and cut attachment
 * legible. The form is salvia-inspired, not a cultivar reconstruction. */
export function createIndigoFloretGeometry(seed: number): THREE.BufferGeometry {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const rows = 12, sides = 36, shell = (rows + 1) * sides;
  for (let inner = 0; inner < 2; inner++) for (let row = 0; row <= rows; row++) for (let side = 0; side < sides; side++) {
    const t = row / rows, angle = side / sides * Math.PI * 2;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const lip = Math.max(0, -sin), hood = Math.max(0, sin);
    const flare = Math.pow(t, 2.6), edge = Math.pow(t, 5);
    // A two-lipped fused tube. The lower lip spreads and curls out; the hood
    // arches slightly inward. Their side notches belong to the free rim.
    const lobes = Math.cos(6 * (angle + Math.PI / 2));
    const rx = .045 + (.117 + .029 * lip - .025 * hood) * flare - inner * .005;
    const rz = .044 + .071 * flare + (.040 * lip - .034 * hood + .014 * lip * lobes) * edge - inner * .005;
    const lift = .116 * lip ** 1.6 + .061 * hood ** 1.5 - .042 * Math.pow(Math.abs(cos), 8)
      + .013 * lip * lobes;
    // The inner skin ends in a small pigmented throat, just beyond the
    // collar. Looking down the tube must not expose a green plug.
    const y = -.014 + .29 * t + lift * edge + (noise(seed, 2) - .5) * .008 * flare
      + (inner ? .092 * Math.pow(1 - t, 2) : 0);
    positions.push(cos * rx, y, sin * rz);
    const light = inner ? .42 + .30 * t + .075 * lip * flare : .86 + .10 * t;
    colors.push(light * .94, light * .94, Math.min(1, light * 1.08));
  }
  for (let inner = 0; inner < 2; inner++) for (let row = 0; row < rows; row++) for (let side = 0; side < sides; side++) {
    const a = inner * shell + row * sides + side, b = inner * shell + row * sides + (side + 1) % sides;
    const c = a + sides, d = b + sides;
    if (inner) indices.push(a, b, c, b, d, c); else indices.push(a, c, b, b, c, d);
  }
  const outerBase = positions.length / 3, throat = outerBase + 1;
  positions.push(0, -.016, 0, 0, .075, 0);
  colors.push(.68,.65,.74, .32,.30,.36);
  for (let side = 0; side < sides; side++) {
    const next = (side + 1) % sides, a = rows * sides + side, b = rows * sides + next;
    indices.push(a, a + shell, b, b, a + shell, b + shell);
    indices.push(outerBase, side, next, throat, shell + next, shell + side);
  }
  return geometry("living-line/indigo-floret", positions, colors, indices);
}
