import * as T from "three";
import { Mulberry32 } from "../core/prng.ts";

/** A retained Lunaria partition. The edge follows the billowed sheet
 * exactly. Local (0,0,0) is where the stalk meets the dry rim. */
export function silverPaper(seed: number) {
  const random = new Mulberry32(seed);
  const phase = random.next() * 2 * Math.PI;
  const age = random.next();
  const width = .219 + random.next() * .046;
  const height = .633 + random.next() * .068;
  const twist = .104 * (random.next() - .5);
  const lean = .061 * (random.next() - .5);
  const bowl = .028 + random.next() * .023;
  const count = 80, rings = 11;

  function surface(x: number, y: number) {
    const r2 = x*x + y*y;
    const lift = .008 * Math.sin(6*x + 3*y + phase) * (1-y*y)
      + .0034 * Math.sin(10*x - 4*y) * x;
    const swell = .004 * Math.sin(13*y + phase) * x * x;
    const z = bowl * (1-r2) + lift + swell + twist*x*y;
    const cheek = 1 + .072*y + .038*Math.sin(3*y + phase) + .022*Math.sin(11*y + phase);
    const u = width * x * cheek + lean * (1-y*y);
    const v = height * (1+y) * .5 + x * (.009*Math.sin(7*x + phase) + .012*y);
    return new T.Vector3(u, v, z);
  }
  const shape = () => ({p: [] as number[], colors: [] as number[], uv: [] as number[], indices: [] as number[]});
  const paper = shape(), rim = shape();
  function finish(name: string, data: ReturnType<typeof shape>) {
    const g = new T.BufferGeometry();
    g.name = name;
    g.setAttribute("position", new T.Float32BufferAttribute(data.p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(data.colors, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(data.uv, 2));
    g.setIndex(data.indices);
    g.computeVertexNormals();
    return g;
  }

  function sheetVertex(x: number, y: number) {
    const p = surface(x,y);
    paper.p.push(p.x,p.y,p.z);
    paper.uv.push(x,y);
    const r2 = x*x + y*y;
    const stain = Math.pow(r2,5) * (.73 + .27 * Math.cos(4*y + 6*x + phase));
    const light = .968 - .074*age + .061*Math.sin(5*x + phase + 2*y) - .21*stain;
    paper.colors.push(light, light*(1-.12*stain), light*(1.06-.15*age-.27*stain));
    return p;
  }
  sheetVertex(0,0);
  const outline: T.Vector3[] = [];
  for (let k=1;k<=rings;k++) {
    const r = k/rings;
    for (let i=0;i<count;i++) {
      const a = 2*Math.PI*i/count;
      const p = sheetVertex(r*Math.cos(a), r*Math.sin(a));
      if (k === rings) outline.push(p);
      const b = 1 + (k-1)*count + i, c = 1 + (k-1)*count + (i+1)%count;
      if (k===1) paper.indices.push(0,b,c);
      else paper.indices.push(b-count,b,c, b-count,c,c-count);
    }
  }

  // A single fibrous frame, darker and thicker at each pole.
  const sides = 6;
  function join(a: number,b: number) {
    for (let j=0;j<sides;j++) {
      const k = (j+1)%sides;
      rim.indices.push(a+j,b+j,a+k, a+k,b+j,b+k);
    }
  }
  for(let i=0;i<count;i++) {
    const p = outline[i];
    const t = outline[(i+1)%count].clone().sub(outline[(i+count-1)%count]).normalize();
    const side = new T.Vector3(t.y,-t.x,0).normalize();
    const normal = side.clone().cross(t);
    const pole = Math.pow(Math.sin(2*Math.PI*i/count), 14);
    const radius = .005 + .002*random.next() + pole*.003;
    const light = .88 + .30*random.next() - pole*.28;
    for(let j=0;j<sides;j++) {
      const theta = j*Math.PI*2/sides;
      const v = p.clone().addScaledVector(side, radius*Math.cos(theta)).addScaledVector(normal, radius*Math.sin(theta));
      rim.p.push(v.x,v.y,v.z);
      rim.colors.push(light,light*.96,light*.91);
      rim.uv.push(i/count,j/sides);
    }
    join(i*sides, ((i+1)%count)*sides);
  }
  // A little remnant of the style above the top of the frame.
  const length = .036 + random.next()*.033, drift = random.next()*.038 - .019;
  for(let i=0;i<=4;i++) {
    const q = i/4, r = .011*(1-.94*q);
    for(let j=0;j<sides;j++) {
      const a = 2*Math.PI*j/sides;
      rim.p.push(r*Math.cos(a)+drift*q*q, height+q*length, r*Math.sin(a)+.008*q);
      rim.uv.push(q,j/sides);
      rim.colors.push(.59,.54,.49);
    }
    if (i) join((count+i-1)*sides,(count+i)*sides);
  }

  return {
    body: finish("living-line/silver-paper",paper),
    detail: finish("living-line/silver-rim",rim),
    dress(material: T.MeshStandardMaterial) {
      // Fibres are intrinsic to the membrane. Keep the studio's exact alpha
      // for previews and cutouts. Edge light hints at a thin, satin surface.
      material.onBeforeCompile = shader => {
        shader.uniforms.paperPhase = {value: phase};
        shader.vertexShader = "varying vec2 vPaper;\n" + shader.vertexShader.replace(
          "#include <begin_vertex>", "#include <begin_vertex>\nvPaper=uv;");
        shader.fragmentShader = `
          varying vec2 vPaper;
          uniform float paperPhase;
          float fluff(vec2 pos){
            vec3 p=fract(pos.xyx*vec3(.1031,.1030,.0973));
            p+=dot(p,p.yzx+33.33);
            return fract((p.x+p.y)*p.z);
          }
          float fibres(vec2 p){
            vec2 a=floor(p),t=smoothstep(vec2(0.),vec2(1.),fract(p));
            return mix(mix(fluff(a),fluff(a+vec2(1,0)),t.x),
              mix(fluff(a+vec2(0,1)),fluff(a+vec2(1)),t.x),t.y);
          }
        ` + shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
          vec2 p=vPaper+paperPhase;
          float size=length(fwidth(p));
          vec2 weave=p+vec2(.035*sin(6.*p.y+2.*p.x),.06*cos(4.*p.x));
          float grain=(fibres(weave*vec2(81.,13.))-.5)*(1.-smoothstep(.007,.03,size));
          float fleck=(fibres(p*143.)-.5)*(1.-smoothstep(.004,.016,size));
          float cloud=fibres(p*6.)-.5;
          diffuseColor.rgb*=1.+.24*grain+.17*fleck+.15*cloud;
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.,.94,.78),smoothstep(.82,1.,length(vPaper)));
        `).replace("#include <opaque_fragment>",`
          float sheen=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          outgoingLight+=diffuseColor.rgb*vec3(.83,.92,1.)*(.21+.28*sheen*sheen);
          #include <opaque_fragment>
        `);
      };
      material.customProgramCacheKey = () => "lunaria-paper-v2";
    },
  };
}
