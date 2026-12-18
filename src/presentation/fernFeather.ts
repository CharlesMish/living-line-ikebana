import * as T from "three";
import { Mulberry32 } from "../core/prng.ts";

class Surface {
  readonly xyz: number[] = [];
  readonly rgb: number[] = [];
  readonly uv: number[] = [];
  readonly triangles: number[] = [];

  point(x:number, y:number, z:number, u:number, v:number, r:number, g:number, b:number) {
    this.xyz.push(x,y,z);
    this.rgb.push(r,g,b);
    this.uv.push(u,v);
  }

  // Join the last two transverse rows, with both ranks facing the same way.
  join(n:number, mirror=false) {
    const start=this.xyz.length/3-2*n;
    for(let i=start; i<start+n-1; i++) {
      const j=i+n;
      if(mirror) this.triangles.push(i,j,i+1,i+1,j,j+1);
      else this.triangles.push(i,i+1,j,i+1,j+1,j);
    }
  }

  finish(name:string) {
    const mesh=new T.BufferGeometry();
    mesh.name=name;
    mesh.setAttribute("position",new T.Float32BufferAttribute(this.xyz,3));
    mesh.setAttribute("color",new T.Float32BufferAttribute(this.rgb,3));
    mesh.setAttribute("uv",new T.Float32BufferAttribute(this.uv,2));
    mesh.setIndex(this.triangles);
    mesh.computeVertexNormals();
    return mesh;
  }
}

/** The pinna is held at its base on local +Y. Its divided margins and
 * tapered veins share the same curved midrib, even when folded in depth. */
export function fernFeather(seed:number, size=1) {
  const random = new Mulberry32(seed);
  const vary=(max:number)=>(2*random.next()-1)*max;
  const blade=new Surface(), veins=new Surface();
  // Young blades still clasp the rib and retain a forward curl.
  const young=Math.max(0,1-size/.58);
  const length=1.085+vary(.048)-.116*young;
  const twist=vary(.49), arc=(vary(1)<0 ? -1:1)*(.137+vary(.092)), fall=vary(.128);
  const gold=1+vary(.16), light=1+vary(.12);
  const frame=(t:number)=>{
    const x=arc*t*t, y=length*t, z=t*t*(.194+fall-.279*t+.47*young*t);
    const a=twist*t;
    const dx=Math.cos(a), dy=-dx*2*arc*t/length, dz=Math.sin(a);
    return {x,y,z,dx,dy,dz};
  };

  // The midrib thickens into the petiole, then tapers to a fine terminal blade.
  for(let i=0;i<=32;i++) {
    const t=i/32;
    const {x,y,z,dx,dy,dz}=frame(t);
    const rib=.0094-.0079*t;
    for(const u of [-1,0,1]){
      const d=rib*u, shade=(u ? .51 : .9)*(1-.24*t);
      veins.point(x+dx*d,y+dy*d,z+dz*d+(u ? .0008 : rib*.78),t,u,shade,shade,shade*.87);
    }
    if(i) veins.join(3);
  }

  // Each pinnule is individually cupped, with a longer leading shoulder.
  // UVs run from the midrib to the point, and from -1 to +1 across it.
  function pinnule(start:number, side:number, reach:number, width:number, advance:number) {
    const curl=vary(.022)-.018;
    const twistTip=vary(.01);
    const flick=vary(.014)+.022;
    const tone=light*(1+vary(.097)+.41*young);
    const steps=12, terminal=side===0;
    for(let i=0;i<=steps;i++) {
      const t=i/steps;
      const span=width*(.025+.97*Math.sin(Math.PI*(.12+.88*t))**.69);
      const r=reach*t*(1-young*.72);
      const ahead=advance*t+flick*t*t;
      const {x,y,z,dx,dy,dz}=frame(start+ahead/length);
      const ridge=curl*t*t+.014*Math.sin(Math.PI*t)+young*.95*reach*t;
      const x0=x+side*r*dx, y0=y+side*r*dy, z0=z+side*r*dz+ridge;
      const lightness=tone*(.73+.37*t+.19*start);
      const lateral=terminal ? 1 : -side*(advance+2*flick*t)/Math.hypot(reach,advance+2*flick*t);
      const along=terminal ? 0 : Math.sqrt(1-lateral*lateral);
      for(const u of [-1,-.54,0,.54,1]){
        const edge=Math.abs(u);
        const scallop=(i%2 ? 1 : .90)*(.95+.12*u);
        const d=span*u*(edge===1 ? scallop : 1);
        const v=lightness*(1-.12*edge+vary(.032));
        const h=twistTip*t*u - span*(.19*edge+.12*u*u);
        blade.point(x0+d*lateral*dx, y0+d*(along+lateral*dy), z0+d*lateral*dz+h, t,u,
          v*gold*(.83+.27*t+.28*young),v,v*(.91-.18*t));
      }
      if(i) blade.join(5,side>0);
      if(i<steps-1) {
        for(const u of [-1,1]){
          const d=.0024*(1-.91*t)*u;
          const v=.6-.3*t;
          veins.point(x0+d*lateral*dx,y0+d*(along+lateral*dy),z0+d*lateral*dz+.00074,
            t,u,v,v,v*.91);
        }
        if(i) veins.join(2,side>0);
      }
    }
  }

  // Distinct opposing ranks, increasingly swept forward and finely divided.
  const stagger=.023+vary(.012);
  for(let i=0;i<11;i++){
    const q=i/10;
    for(const side of [-1,1]) {
      const root=.028+.797*q+(side===1?stagger:0)+vary(.006);
      const reach=(.207+.039*Math.sin(q*5.1)-.116*q**1.67)*(1+vary(.083));
      const width=.044-.018*q*q+vary(.0024);
      const advance=.062+.033*q+vary(.012);
      pinnule(root,side,reach,width,advance);
    }
  }
  pinnule(.887,0,0,.026,.099);

  return {body:blade.finish("living-line/fern-pinnules"),
    detail:veins.finish("living-line/fern-veins"),dress};
}

// Faint forked veinlets and a paler reverse. Attenuate the lines before
// their spacing becomes subpixel in the bowl or in a small Garden view.
function dress(material:T.MeshStandardMaterial) {
  material.roughness=.64;
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 vFeather;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nvFeather=uv;");
    shader.fragmentShader="varying vec2 vFeather;\n"+shader.fragmentShader.replace(
      "#include <color_fragment>",`#include <color_fragment>
      float side = abs(vFeather.y);
      float along = vFeather.x * 6. - side * .82;
      float spacing = abs(fract(along)-.5);
      float fork = abs(spacing - .29 * smoothstep(.39,1.,side));
      float clarity = 1.-smoothstep(.04,.4,fwidth(along));
      float vein = (1.-smoothstep(.008,.055,fork))*clarity;
      diffuseColor.rgb *= 1.+vein*vec3(.29,.18,.1);
      if (!gl_FrontFacing) diffuseColor.rgb *= vec3(1.22,1.13,1.35);
      `);
  };
  material.customProgramCacheKey=()=>"fern-feather-v3";
}
