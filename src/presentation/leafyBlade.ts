import * as T from "three";
import { Mulberry32 } from "../core/prng.ts";

function surface(name: string) {
  const position: number[] = [], color: number[] = [], index: number[] = [];
  return {
    vertex(p: T.Vector3, r: number, g: number, b: number) {
      position.push(p.x,p.y,p.z);
      color.push(r,g,b);
      return color.length/3-1;
    },
    index,
    build() {
      const geometry = new T.BufferGeometry();
      geometry.name = name;
      geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
      geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

/** The blade rises along the last tangent of the stalk. A younger, smaller
 * leaf has tighter folds. The mix of ages survives thinning and rebending. */
export function leafyBlade(seed: number, size = 1) {
  const random = new Mulberry32(seed);
  const vary = (amount: number) => amount * (2*random.next()-1);
  const young = T.MathUtils.smoothstep(1-size,.13,.52);
  const autumn = size > .98 && random.next()<.29;
  const phase = vary(Math.PI);
  const length = 1.11 + vary(.074);
  const width = .263 + vary(.031) - .039*young;
  const bow = .235 + vary(.102) - .15*young;
  const lean = vary(.115), kink = vary(.058), twist = vary(.49);
  const curl = .19 + vary(.07) + .27*young, skew = vary(.125);
  const pigment = .9 + vary(.16);
  const warmth = vary(.115);
  const body = surface("living-line/young-shoot-blade");
  const detail = surface("living-line/young-shoot-ribs");
  const { sin, cos, PI } = Math;

  // u is signed distance across the two unequal halves, t is distance
  // along the blade. The ribs pass through this same cupped surface.
  function sample(t: number, u: number) {
    const d = Math.abs(u);
    const wave = Math.max(0,sin(PI*t));
    const w = width * Math.pow(wave,.735) * (1+.29*(.46-t)) * (1-.16*t**8);
    const ripple = sin(18*t+phase+u*2.5);
    const serration = (.013*sin(t*137+u*4)+.018*ripple)*d**6;
    const x = u*w*(1+skew*u*(2*t-1)+serration);
    const fold = w*d*(curl+.12*d+.056*ripple)+.023*wave*d**5*sin(15*t+phase);
    const roll = twist*t + .08*sin(5*t);
    const center = lean*t*t + kink*wave;
    return new T.Vector3(
      center + x*cos(roll) - fold*sin(roll),
      length*t - .085*bow*t**5 - x*(2*lean*t + PI*kink*cos(PI*t)),
      .31*bow*wave - bow*t**3 + x*sin(roll) + fold*cos(roll),
    );
  }

  const rows = 56, cols = 16;
  const base = body.vertex(sample(0,0),.9,.88,.69);
  for (let j=1; j<rows; j++) {
    const t=j/rows;
    for (let i=0; i<=cols; i++) {
      const u=i*2/cols-1, d=Math.abs(u);
      const wash = .07*sin(17*t+u*5+phase)*sin(7*u-8*t);
      const green = pigment*(.87+.16*t+wash+.058*u+.105*d**8);
      const edge = autumn ? Math.max(0,(t-.49)*1.35 + .56*d**4 + wash*2) : 0;
      const light = green*(1+young*.52);
      const v = body.vertex(sample(t,u),
        light*(1+warmth+.62*young+edge*2.6),
        light*(1+.065*young-.10*edge),
        green*(1-warmth-.27*young-.4*edge));
      if (i===0) continue;
      if (j===1) body.index.push(base,v,v-1);
      else body.index.push(v-cols-2,v-cols-1,v, v-cols-2,v,v-1);
    }
  }
  const tip=body.vertex(sample(1,0),autumn?3:1.22,1.15,.8);
  for (let i=0;i<cols;i++) body.index.push(tip-cols-1+i,tip-cols+i,tip);

  // Fine raised ribs stay legible from the reverse face. Taper them into
  // the blade before the margins, so changing the curl leaves clean edges.
  function rib(points: T.Vector3[], width: number, primary: boolean) {
    const sides = primary ? 6 : 5;
    let radial = new T.Vector3(1,0,0);
    points.forEach((p,i) => {
      const tangent = points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize();
      const cross = new T.Vector3().crossVectors(tangent,radial).normalize();
      radial.crossVectors(cross,tangent).normalize();
      const t=i/(points.length-1), radius=width*(1-.91*t);
      const value=(primary ? .76 : .65)*(1-.32*t+.23*young);
      for(let k=0;k<sides;k++){
        const a=k*2*PI/sides;
        const q=p.clone().addScaledVector(radial,radius*cos(a)).addScaledVector(cross,radius*sin(a));
        const v=detail.vertex(q,value*(1+.37*young),value,value*.76);
        if(i){
          const w=k===sides-1?v+1-sides:v+1;
          detail.index.push(v-sides,w-sides,w,v-sides,w,v);
        }
      }
    });
  }
  rib(Array.from({length:rows},(_,i)=>sample(i/rows,0)),.0102,true);
  for (const side of [-1,1]) {
    for (let j=0; j<7; j++) {
      const from=.065+j*.104+(side === 1 ? .021 : 0)+vary(.017);
      const run=(.212+vary(.026))*(1-.35*from);
      const end=.91+vary(.042);
      rib(Array.from({length:14},(_,i)=>{
        const u=i/13;
        return sample(from+run*(u+.18*sin(PI*u*2)*.45),side*end*(1-(1-u)**1.56));
      }),.0037-.001*from,false);
    }
  }

  // Oil glands, soft colour pooling and a paler reverse. Object coordinates
  // keep these details fixed when a leaf turns or the camera moves.
  function dress(material: T.MeshStandardMaterial) {
    material.roughness=.535+.045*young;
    material.onBeforeCompile = shader => {
      shader.uniforms.shootPhase={value:phase};
      shader.vertexShader="varying vec2 bladeXY;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\nbladeXY=position.xy;");
      shader.fragmentShader=`
        uniform float shootPhase;
        varying vec2 bladeXY;
        float leafNoise(vec2 p){
          vec3 h=fract(vec3(p.xyx)*.1031);
          h+=dot(h,h.yzx+33.33);
          return fract((h.x+h.y)*h.z);
        }
        float leafCloud(vec2 p){
          vec2 f=fract(p), i=floor(p);
          f=f*f*(3.-2.*f);
          return mix(mix(leafNoise(i),leafNoise(i+vec2(1,0)),f.x),
                     mix(leafNoise(i+vec2(0,1)),leafNoise(i+1.),f.x),f.y);
        }
      `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec2 blade=bladeXY+shootPhase;
        vec2 pos=blade*49.;
        float closeUp=1.-smoothstep(.38,1.15,length(fwidth(pos)));
        float grain=leafCloud(pos*1.72)-.5;
        float net=abs(leafCloud(pos*.93+grain*.18)-.5);
        float fineVein=1.-smoothstep(.025,.064,net);
        float gland=step(.86,leafNoise(floor(pos)))*(1.-smoothstep(.048,.19,length(fract(pos)-.5)));
        diffuseColor.rgb*=1.+.18*(leafCloud(blade*19.)-.5)+.145*closeUp*grain;
        diffuseColor.rgb+=closeUp*(gland*vec3(.105,.072,.012)+fineVein*vec3(.009,.013,.003));
        if(!gl_FrontFacing)diffuseColor.rgb=diffuseColor.rgb*vec3(1.09,1.11,1.24)+vec3(.018,.022,.014);
      `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        roughnessFactor+=.116*closeUp*grain;
      `).replace("#include <opaque_fragment>",`
        outgoingLight+=diffuseColor.rgb*vec3(.146,.175,.084);
        #include <opaque_fragment>
      `);
    };
    material.customProgramCacheKey=()=>"living-line/leafy-shoot-v2";
  }
  return {body:body.build(), detail:detail.build(), dress};
}
