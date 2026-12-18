import * as THREE from "three";
import type { PerchSupport } from "./photoStage.ts";

/** Two closed casebound volumes. All dimensions are derived from the ceramic
 * footprint, never from the contents of the bowl or the current photograph. */
export function clothboundBooks(supports: readonly PerchSupport[], centre: {x:number; z:number; topY:number}) {
  const group = new THREE.Group();
  group.name = "photo-perch-books";
  const spanX = Math.max(...supports.map(s => s.footprintXZ.maxX)) - Math.min(...supports.map(s => s.footprintXZ.minX));
  const spanZ = Math.max(...supports.map(s => s.footprintXZ.maxZ)) - Math.min(...supports.map(s => s.footprintXZ.minZ));
  // Choose a generously supported, landscape-format folio for each layout.
  // Include the rotation of the top book when fitting the whole footprint.
  const yaw = -.064, c = Math.cos(yaw), s = Math.abs(Math.sin(yaw));
  const depth = Math.max(3, spanX*s + spanZ*c + .52);
  const width = Math.max(depth * 1.19, spanX*c + spanZ*s + .68);
  const unit = THREE.MathUtils.clamp(width / 7.2, .61, 1.08);
  const topH = .53 * unit, lowerH = .67 * unit;
  const weave = surfaceMap("cloth"), paperGrain = surfaceMap("paper");
  const cloth = (color: number) => new THREE.MeshStandardMaterial({color, map:weave, roughness:.93});
  const paper = new THREE.MeshStandardMaterial({color:0xe4d9be, map:paperGrain, roughness:.97});
  const upper = volume("upper", width, depth, topH, cloth(0x466563), paper);
  upper.rotation.y = yaw;
  upper.position.set(centre.x, centre.topY - topH/2, centre.z);
  const lower = volume("lower", width+.46*unit, depth+.36*unit, lowerH, cloth(0x93674f), paper);
  // Opposed bindings show a rounded spine above the recessed fore-edge below.
  lower.rotation.y = Math.PI + .035;
  lower.position.set(centre.x-.055*unit, centre.topY-topH-lowerH/2, centre.z+.024*unit);
  group.add(lower, upper);
  return {group, floorY:centre.topY-topH-lowerH};
}

// Cloth threads cross orthogonally; page signatures run horizontally around
// the end and fore-edge faces. Print-scale detail filters away at bowl size.
function surfaceMap(kind: "cloth" | "paper") {
  const dim = 128, data = new Uint8Array(dim*dim*4);
  for (let y=0; y<dim; y++) for (let x=0; x<dim; x++) {
    const u=x/dim, v=y/dim, tau=2*Math.PI;
    const warp = Math.cos(tau*(u*24+.10*Math.sin(tau*v*2)));
    const weft = Math.cos(tau*(v*21+.11*Math.sin(tau*u*3)));
    const page = v*17+.10*Math.sin(tau*u)+.045*Math.sin(tau*(3*u+v));
    const t = kind === "cloth"
      ? 241 + 6*warp + 4*weft + 2*warp*weft
      : 244 - 18*Math.pow(.5+.5*Math.cos(tau*page),5) - 6*Math.pow(.5+.5*Math.cos(tau*v*3),6);
    const i=(y*dim+x)*4;
    data[i]=data[i+1]=data[i+2]=Math.round(t); data[i+3]=255;
  }
  const map = new THREE.DataTexture(data,dim,dim,THREE.RGBAFormat);
  map.name = "book-"+kind; map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter; map.needsUpdate = true; return map;
}

/** Sweep a cross-section expressed in (z,y) along the binding (x). Physical
 * texture coordinates keep cloth scale and page stripes consistent on turns. */
function sweep(width: number, profile: THREE.Shape, paper = false) {
  const g = new THREE.ExtrudeGeometry(profile,{depth:width, bevelEnabled:false,curveSegments:8});
  g.rotateY(-Math.PI/2); g.translate(width/2,0,0); g.clearGroups();
  const p=g.getAttribute("position"), n=g.getAttribute("normal"), uv=g.getAttribute("uv");
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    if (paper) uv.setXY(i,(Math.abs(n.getX(i))>.7?z:x)/2.3,y/.43);
    else uv.setXY(i,(Math.abs(n.getX(i))>.7?z:x)/1.26,(Math.abs(n.getY(i))>.55?z:y)/1.26);
  }
  return g;
}

function volume(name: string, width: number, depth: number, h: number, cloth: THREE.Material, paper: THREE.Material) {
  const group = new THREE.Group(); group.name = "book-"+name;
  const half = h/2, board=.11*h, a=-depth/2, b=depth/2, q=.018, hinge=b-.26*h;
  const add = (label: string, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const m = new THREE.Mesh(geometry,material); m.name=name+"-"+label;
    m.castShadow=m.receiveShadow=true; group.add(m); return m;
  };
  // Board reaches beyond the paper. A pressed joint beside the spine makes
  // a shallow groove in the cloth, rather than a stripe painted on the top.
  const boardSection = new THREE.Shape();
  boardSection.moveTo(a+q,half); boardSection.lineTo(hinge-.13*h,half);
  boardSection.bezierCurveTo(hinge-.045*h,half,hinge-.065*h,half-.043*h,hinge,half-.043*h);
  boardSection.bezierCurveTo(hinge+.065*h,half-.043*h,hinge+.045*h,half,hinge+.13*h,half);
  boardSection.lineTo(b-q,half); boardSection.quadraticCurveTo(b,half,b,half-q);
  boardSection.lineTo(b,half-board); boardSection.lineTo(a,half-board); boardSection.lineTo(a,half-q);
  boardSection.quadraticCurveTo(a,half,a+q,half);
  const boardGeometry=sweep(width,boardSection);
  add("top-cover",boardGeometry,cloth);
  const bottom=add("bottom-cover",boardGeometry,cloth); bottom.rotation.z=Math.PI;
  const sheet = new THREE.Shape();
  const lo=a+.11*h+.025, hi=b-.09*h, ph=half-board;
  sheet.moveTo(lo,ph); sheet.lineTo(hi,ph); sheet.lineTo(hi,-ph); sheet.lineTo(lo,-ph);
  // Slightly hollow fore-edge, as a bound block rather than a white brick.
  sheet.quadraticCurveTo(lo+.09*h,0,lo,ph); sheet.closePath();
  add("pages",sweep(width-.29*h,sheet,true),paper);
  const spineSection = new THREE.Shape();
  spineSection.moveTo(b-.04*h,-half); spineSection.lineTo(b,-half+.005);
  spineSection.bezierCurveTo(b+.22*h,-.40*h,b+.22*h,.40*h,b,half-.005);
  spineSection.lineTo(b-.04*h,half); spineSection.closePath();
  add("rounded-spine",sweep(width,spineSection),cloth);
  if (name === "upper") {
    // Paired, muted tooling only on the curved spine. The tiny inset from
    // the head and tail is still visible in an ordinary front photograph.
    const spine = new THREE.CubicBezierCurve(
      new THREE.Vector2(b,-half+.005),new THREE.Vector2(b+.22*h,-.4*h),
      new THREE.Vector2(b+.22*h,.4*h),new THREE.Vector2(b,half-.005));
    const pos:number[] = [], idx:number[] = [];
    for (const end of [-1,1]) for (const inset of [.74,.85]) {
      const head = pos.length/3, x=end*(width/2-inset*h);
      for (let j=0; j<=8; j++) {
        // Use the same chord vertices as the spine's eight tessellated
        // intervals, so both rules stay fixed to the actual cloth surface.
        const q=spine.getPoint(j/8);
        pos.push(x-.014*h,q.y,q.x+.003,x+.014*h,q.y,q.x+.003);
        if (j<8) {const i=head+j*2;idx.push(i,i+1,i+2,i+1,i+3,i+2);}
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    const pressed=add("spine-rules",g,new THREE.MeshStandardMaterial({color:0xa49b75,roughness:.78}));
    pressed.castShadow=false;
  }
  return group;
}
