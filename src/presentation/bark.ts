import * as T from "three";
import { Mulberry32 } from "../core/prng.ts";
import type { OldCut } from "./woodGrowth.ts";
import type { Branch, PlantGraph } from "../core/types.ts";
import type { BotanicalTones } from "./botanicalTones.ts";

const timber = new Set(["japanese-white-pine-v1", "one-branch-v1", "lobed-leaf-v1", "berry-twig-v1"]);

// Surface treatment only. These cuttings keep their original silhouettes,
// branch geometry and picking meshes. Petioles and fruit stems stay smooth.
export function isTimber(graph: PlantGraph, branch: Branch) {
  return timber.has(graph.generatorVersion) &&
    (branch.kind === "trunk" || branch.kind === "lateral" || branch.kind === "twig");
}

// Never share mutable scene state between Studio, Garden or Photograph.
export function barkMode(graph: PlantGraph, tones?: BotanicalTones) {
  if (graph.generatorVersion === "berry-twig-v2") return 2;
  if (graph.generatorVersion === "japanese-white-pine-v1") return 3;
  if (timber.has(graph.generatorVersion)) return 4;
  const tone = tones?.["bare-branch"];
  if (tone === "silver-rain") return 2;
  if (tone === "wild-cherry" || (!tone && graph.specimen)) return 1;
  return 0;
}
const W = 256, H = 1024;
const clamp = (v: number) => Math.max(0, Math.min(1,v));
function fade(v: number) { const t = clamp(v); return t*t*(3-2*t); }
function field(nx: number, ny: number, random: Mulberry32) {
  const grid = Float32Array.from({length:nx*ny}, () => random.next()*2-1);
  return (u: number,v: number) => {
    const x=u*nx, y=v*ny, i=Math.floor(x), j=Math.floor(y);
    const a=fade(x-i), b=fade(y-j);
    const row=(k:number) => {
      const m=((k+ny)%ny)*nx;
      return grid[m+(i+nx)%nx]*(1-a)+grid[m+(i+1+nx)%nx]*a;
    };
    return row(j)*(1-b)+row(j+1)*b;
  };
}

// Older pine bark breaks into small irregular plates. Use a repeating
// field of centres so a fissure can cross either edge of the stock map.
function pinePlates(random: Mulberry32) {
  const cols = 10, rows = 19;
  const centres = Array.from({ length: cols * rows }, () => ({
    x: .15 + .70 * random.next(), y: .15 + .70 * random.next(), tint: random.next() - .5,
  }));
  return (u: number, v: number) => {
    const x = u * cols, y = v * rows, i = Math.floor(x), j = Math.floor(y);
    let first = Infinity, second = Infinity, tint = 0;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const c = centres[(b + rows) % rows * cols + (a + cols) % cols];
      const d = (a + c.x - x) ** 2 + (b + c.y - y) ** 2;
      if (d < first) {
        second = first;
        first = d;
        tint = c.tint;
      } else second = Math.min(second, d);
    }
    return { gap: Math.sqrt(second) - Math.sqrt(first), tint };
  };
}

// Bake a periodic circumference. Channels contain tone, height, pale tissue
// and patina. There is no illumination in the map.
function bake(silver:boolean, pine=false) {
  const random=new Mulberry32(pine ? 7198 : silver ? 2765 : 5166);
  const cloud=field(5,13,random), drift=field(9,18,random), flakes=field(17,52,random),
    scales=field(40,134,random), hair=field(113,470,random), long=field(48,31,random),
    scratches=field(125,137,random), line=field(9,340,random), split=field(21,15,random);
  const plates = pine && pinePlates(random);
  const data=new Uint8Array(W*H*4);
  const marks=new Float32Array(W*H);
  // Interrupted lenticels with a dark opening and a slightly raised lower lip.
  for(let i=0;i<(silver?33:187);i++){
    const cx=Math.floor(random.next()*W),cy=Math.floor(random.next()*H);
    const r=3+Math.pow(random.next(),2)*22,h=1.2+random.next()*2.3;
    const tilt=random.next()*.26-.13;
    for(let x=-Math.ceil(r);x<=r;x++) for(let y=-10;y<=10;y++){
      const depth=clamp(1-(x/r)**2);
      const v=(y-x*tilt+.6*depth+random.next()*.8)/(h*(.35+.65*depth));
      const idx=(cy+y+H)%H*W+(cx+x+W)%W;
      if(Math.abs(v)<1.3) marks[idx]=Math.sqrt(depth)*(fade((1.3-Math.abs(v))/.6)-1.95*fade((.42-Math.abs(v-.06))/.35));
    }
  }
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const i=y*W+x, u=x/W, v=y/H;
    const a=cloud(u,v), d=drift(u,v), f=flakes(u,v), small=scales(u,v), fine=hair(u,v);
    const grit=random.next()-.5;
    const s=u+.013*d+.004*f+.0017*small, t=v+.004*a+.002*d+.00065*small;
    const fibre=long(s,t), scratch=scratches(s,t), stripe=line(u,t);
    const m=marks[i], patch=a+.55*f+.38*small+.18*fine+.16*grit;
    const fissure=fade((.20-Math.abs(split(s,t)+.08*fibre+.03*scratch))/.18)*fade((.35+d+.23*f)/.55);
    const grain=.045*fine+.06*grit+.045*scratch;
    let tone,height,light,patina;
    if (plates) {
      const { gap, tint } = plates(s+.007*f+.003*small+.0015*scratch, t+.005*f+.0015*small+.001*fine);
      const edge = fade((.119+.038*fine-gap)/.10) * fade((.53+.56*f+.38*small+.34*d)/.79);
      const chip = fade((.11-Math.abs(gap-.14))/.09) * fade((.4+small+.5*fibre)/.8);
      const plate = .17*tint+.09*fibre+.07*f+.05*small+.07*d+.09*a;
      tone=.51+plate+grain-.37*edge+.07*chip-.18*fissure;
      height=.50+.53*plate+.56*grain-.31*edge+.11*chip-.16*fissure;
      light=.23*chip+.13*fade((fibre+.4*f-.3)*3);
      patina=fade((patch-.38)*3.1);
    } else if(silver){
      const plate=.17*fibre+.07*f+.07*small+.13*d+.09*a;
      tone=.49+plate+grain-.40*fissure+.16*m;
      height=.51+.46*plate+.54*grain-.32*fissure+.19*m;
      light=.27*fade((fibre+.48*f+.25*small-.3)*3)+.42*Math.max(0,m);
      patina=fade((patch-.52)*3.7);
    }else{
      const peel=.075*stripe+.06*f+.07*fibre+.13*a+.10*d;
      tone=.42+peel+grain+.29*m-.08*fissure;
      height=.49+.48*peel+.5*grain+.32*m-.07*fissure;
      light=Math.max(0,m)*.90+fade((stripe+.32*f-.75)*4)*.15;
      patina=.42*fade((patch-.32)*2.5);
    }
    data[i*4]=255*clamp(tone);
    data[i*4+1]=255*clamp(height);
    data[i*4+2]=255*clamp(light);
    data[i*4+3]=255*clamp(patina);
  }
  const texture=new T.DataTexture(data,W,H);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipMapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}
let red:T.DataTexture, grey:T.DataTexture, pine:T.DataTexture;

export function barkCoords(geometry:T.BufferGeometry, stations:readonly number[], cut:boolean, sides:number) {
  const n=stations.length, count=n*sides+2*(sides+1);
  if(geometry.getAttribute("position").count!==count) return;
  let attribute=geometry.getAttribute("barkFrame");
  if(!attribute || attribute.count!==count){
    if(attribute) geometry.dispose();
    attribute=new T.BufferAttribute(new Float32Array(count*4),4);
    geometry.setAttribute("barkFrame",attribute);
  }
  for(let i=0;i<count;i++){
    const cap=i-n*sides, k=cap<0 ? i%sides : cap%(sides+1)-1;
    const angle=k*2*Math.PI/sides, index=cap<0 ? Math.floor(i/sides) : cap<=sides ? 0 : n-1;
    attribute.setXYZW(i,k<0?0:Math.cos(angle),k<0?0:Math.sin(angle),stations[index],cap<0?0:cap<=sides||cut?1:2);
  }
  attribute.needsUpdate=true;
}

export function dressBark(mat:T.MeshStandardMaterial, seed:number, radius:number, length:number, mode:{ value:number }, old?:OldCut, pineShoot=false) {
  if (pineShoot) mat.defines = { ...mat.defines, PINE_SHOOT: 1 };
  const previous=mat.onBeforeCompile;
  const params=new T.Vector4((seed&65535)/65536,(seed>>>16)/65536,radius,length);
  mat.onBeforeCompile=(shader,renderer)=>{
    previous.call(mat,shader,renderer);
    shader.uniforms.barkMode=mode;
    shader.uniforms.oldCut={value:old ? new T.Vector4(old.at,old.angle,old.halfLength,old.halfAngle) : new T.Vector4(-1,0,1,1)};
    shader.uniforms.barkStock={value:params};
    shader.uniforms.redMap={value:red??=bake(false)};
    shader.uniforms.greyMap={value:mode.value===3 ? (pine??=bake(true,true)) : (grey??=bake(true))};
    shader.vertexShader="attribute vec4 barkFrame; varying vec4 vBark;\n"+shader.vertexShader
      .replace("#include <begin_vertex>","#include <begin_vertex>\nvBark=barkFrame;");
    if (pineShoot) {
      shader.vertexShader="attribute vec4 pineJoin; varying vec4 vJoin;\n"+shader.vertexShader
        .replace("vBark=barkFrame;","vBark=barkFrame; vJoin=pineJoin;");
    }
    shader.fragmentShader=`
      #ifdef PINE_SHOOT
        varying vec4 vJoin;
      #endif
      varying vec4 vBark;
      uniform vec4 barkStock, oldCut;
      uniform sampler2D redMap, greyMap;
      uniform float barkMode;
    `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      float relief=0., barkGloss=0.;
      if(barkMode>.5){
        float silver=step(1.5,barkMode)*(1.-step(3.5,barkMode));
        float age=smoothstep(.009,.082,barkStock.z*(1.-.73*vBark.z/barkStock.w));
        vec2 coord=vec2(atan(vBark.y,vBark.x+1e-7)/6.2831853, vBark.z/(1.16+7.*barkStock.z))+barkStock.xy;
        vec2 dx=dFdx(coord),dy=dFdy(coord);
        dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
        vec4 tissue=silver>.5?textureGrad(greyMap,coord,dx,dy):textureGrad(redMap,coord,dx,dy);
        float mottling=(tissue.r-.45)*(.54+.62*age);
        vec3 wood=mix(vec3(.155,.064,.032),mix(vec3(.090,.035,.024),vec3(.132,.118,.094),silver),.35+.65*age);
        wood*=exp2(mottling*3.7);
        wood=mix(wood,mix(vec3(.285,.147,.085),vec3(.084,.108,.073),silver),tissue.a*(.36+.5*age));
        wood=mix(wood,mix(vec3(.39,.238,.142),vec3(.45,.398,.305),silver),tissue.b*(.57+.43*age));
        if(barkMode>3.5){
          // Keep the selected tint of each deciduous branch.
          wood=diffuse*exp2((tissue.r-.42)*(2.4+1.7*age));
          wood=mix(wood,vec3(.33,.214,.126),tissue.b*(.34+.42*age));
          wood=mix(wood,vec3(.105,.112,.074),tissue.a*.58);
        }else if(barkMode>2.5){
          // Ash-grey plates on the leader, cinnamon on the young shoots.
          wood=mix(vec3(.165,.079,.036),vec3(.112,.099,.084),smoothstep(.04,.64,age));
          wood*=exp2((tissue.r-.46)*(1.55+3.1*age));
          wood=mix(wood,vec3(.092,.122,.081),tissue.a*(.20+.64*age));
          wood=mix(wood,vec3(.39,.322,.239),tissue.b*(.18+.74*age));
          wood=mix(diffuse*exp2((textureGrad(redMap,coord,dx,dy).r-.42)*2.4),wood,.13+.87*smoothstep(.08,.48,age));
        }
        // Irregular ridges at the foot of each side shoot. The folds use
        // local stock distance, including on the far side of a trial cut.
        float neck=vBark.z/barkStock.z+.29*vBark.x-.24*vBark.y+.20*(tissue.r-.5);
        float collar=(1.-step(.065,barkStock.z))*(1.-smoothstep(1.2,3.4,neck));
        float fold=sin(neck*12.+1.3*sin(neck*4.+barkStock.x*8.)+2.1*vBark.x*vBark.y);
        float ridge=collar*fold*(.39+.32*tissue.r+.16*vBark.y);
        wood*=1.-.18*collar+.26*ridge;
        wood+=vec3(.038,.023,.012)*collar*pow(max(0.,fold),4.);

        relief=.00053*ridge+(tissue.g-.5)*(.0016+.0022*silver)*(.34+.66*age);
        if(barkMode>2.5 && barkMode<3.5) relief*=.15+1.12*age;
        #ifdef PINE_SHOOT
          vec2 patchUV=vec2(atan(vJoin.y,vJoin.x+1.e-7)/6.2831853,vJoin.z);
          vec2 px=dFdx(patchUV),py=dFdy(patchUV);
          px.x-=floor(px.x+.5);py.x-=floor(py.x+.5);
          vec4 plate=textureGrad(greyMap,patchUV,px,py);
          vec3 root=vec3(.116,.095,.074)*exp2((plate.r-.46)*3.35);
          root=mix(root,vec3(.092,.122,.081),plate.a*.52);
          root=mix(root,vec3(.39,.322,.239),plate.b*.56);
          wood=mix(wood,root,vJoin.w);
          relief=mix(relief,(plate.g-.5)*.0021,vJoin.w);
        #endif
        barkGloss=mix(.59,.83,silver)+.23*tissue.b+.09*tissue.a;
        if(oldCut.x>0.){
          // Dark, shrunken old centre with a raised, interrupted roll of living
          // bark. Anatomical features keep their place under either tone.
          float delta=atan(vBark.y,vBark.x+1.e-7)-oldCut.y;
          float x=sin(delta)/oldCut.w;
          if(cos(delta)<0.) x=3.;
          float y=(vBark.z-oldCut.x)/oldCut.z+.13*x;
          float raw=length(vec2(x,y));
          vec2 scarUV=vec2(x*.37,y*.083)+barkStock.xy;
          vec2 sx=dFdx(scarUV),sy=dFdy(scarUV);
          if(raw<1.55){
            float fleck=textureGrad(redMap,scarUV,sx,sy).r-.4;
            float grain=(tissue.r-.45)*.35+fleck;
            float r=raw+.072*grain+.082*sin(5.*y+2.*x)*sin(4.*x)-.08*x*y+.07*y;
            float roll=exp(-pow(abs(r-.81)*3.55,2.));
            float lip=exp(-pow(abs(r-.58-.03*x)*13.,2.));
            float boundary=exp(-pow(abs(r-1.07)*11.,2.));
            float heart=1.-smoothstep(.46,.60,r);
            float stitch=x+.095*sin(y*7.)-.27*y+.18*grain;
            float seam=(1.-smoothstep(.018,.084,abs(stitch)))*(1.-smoothstep(.28,.57,abs(y+.11)));
            seam+=.62*(1.-smoothstep(.01,.051,abs(stitch-.65*y+.04)))*smoothstep(.09,.19,y);
            vec3 knot=mix(vec3(.105,.046,.020),vec3(.087,.062,.036),silver);
            knot*=.91+.18*sin(31.*r+grain*5.)+.88*grain;
            wood=mix(wood, mix(vec3(.118,.047,.024),vec3(.139,.121,.081),silver)*(.9+.83*grain),
              (1.-smoothstep(.83,1.24,r))*.75);
            wood=mix(wood,knot*(1.-.82*seam),heart);
            wood*=1.-.38*boundary-.52*lip;
            wood+=roll*mix(vec3(.102,.042,.015),vec3(.103,.079,.049),silver)*(.66+.44*y+grain+.16*sin(x*9.+4.*y));
            relief+=.0012*roll-.0011*lip-.00128*heart-.00072*seam*heart+.00064*fleck*(1.-smoothstep(.89,1.29,r));
            if(barkMode>2.5 && barkMode<3.5) relief*=.15+1.12*age;
        barkGloss=mix(barkGloss,.87,heart);
          }
        }
        diffuseColor.rgb=wood*vColor.rgb;
        if(vBark.w>.5){
          relief=0.;
          if(vBark.w<1.5){
            float r=length(vBark.xy);
            vec2 face=vBark.xy;
            vec2 uvFace=face*vec2(.53,.13)+barkStock.xy;
            float grain=textureGrad(redMap,uvFace,dFdx(uvFace),dFdy(uvFace)).r-.4;
            float axis=length(face+vec2(.11,-.06))+.024*grain;
            float rings=axis*(25.+10.*barkStock.x)+.4*sin(face.x*11.)+.42*sin(face.y*8.);
            vec3 heart=mix(vec3(.52,.264,.119),vec3(.75,.50,.235),smoothstep(.26,.75,axis));
            heart*=1.+.28*grain-.115*pow(.5+.5*cos(rings),5.)-.42*(1.-smoothstep(.04,.095,axis));
            vec3 rim=mix(wood,mix(vec3(.083,.035,.02),vec3(.112,.095,.061),silver),.66);
            diffuseColor.rgb=mix(heart,rim,smoothstep(.785,.825,r+.05*grain));
          }else diffuseColor.rgb=vec3(.107,.041,.021);
        }
      }
    `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
      if(barkMode>.5) roughnessFactor=barkGloss;
    `).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
      if(barkMode>.5){
        vec3 p=-dFdx(vViewPosition),q=-dFdy(vViewPosition);
        vec3 a=cross(q,normal),b=cross(normal,p);
        float det=dot(p,a);
        vec3 grad=sign(det)*(dFdx(relief)*a+dFdy(relief)*b);
        normal=normalize(max(1.e-11,abs(det))*normal-grad);
      }
    `);
  };
  mat.customProgramCacheKey=()=>pineShoot ? "pine-shoot" : "winter-bark-study";
}
