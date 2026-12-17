import * as T from "three";
import { Mulberry32 } from "../core/prng.ts";

/** The two ends of a berry are different. +Y carries the dry style, -Y
 * cups the end of the stalk. Coordinates and pigment stay local to the fruit. */
export function berryFruit(seed: number, radius: number) {
  const random = new Mulberry32(seed);
  const phase = random.next()*Math.PI*2;
  const ripe = random.next(), tall = .895+.145*random.next();
  const skin = new T.SphereGeometry(radius,40,28);
  skin.name = "living-line/berry-skin";
  const p=skin.getAttribute("position");
  const colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)/radius, y=p.getY(i)/radius, z=p.getZ(i)/radius;
    const angle=Math.atan2(z,x), ring=Math.sqrt(x*x+z*z);
    const rib=Math.sin(angle*5+phase)*.021 + .024*Math.cos(3*angle-.8*y);
    const r=radius*(1+rib*ring-.035*y);
    const dip=Math.exp(-ring*ring*27);
    p.setXYZ(i,x*r+.019*radius*y,y*radius*(tall-.114*dip),z*r);
    const cheek=.5+.5*(Math.cos(phase)*x+Math.sin(phase)*z);
    const warm=(1-ripe)*.49+.37*cheek+.11*(1-y);
    const value=(1.04-.41*ripe+.27*cheek)*(.97+.075*y)*(1-.61*dip);
    colors.set([value,value*(.4+warm*1.95),value*(1.44-1.07*warm)],3*i);
  }
  skin.setAttribute("color",new T.BufferAttribute(colors,3));
  skin.computeVertexNormals();
  // Weld only the normals of the two sides of the UV seam and the poles.
  const n=skin.getAttribute("normal");
  for(let row=0;row<=28;row++){
    const a=row*41;
    const v=new T.Vector3().fromBufferAttribute(n,a).add(new T.Vector3().fromBufferAttribute(n,a+40)).normalize();
    for(let k=0;k<=40;k++){
      if(row===0 || row===28) n.setXYZ(a+k,0,row===0?1:-1,0);
      else if(k===0 || k===40) n.setXYZ(a+k,v.x,v.y,v.z);
    }
  }

  // One continuous little cap at each end. Five unequal lobes turn back
  // against the skin. The muted tissue uses its own pigment under every tone.
  const tissue=new T.BufferGeometry();
  tissue.name="living-line/berry-cup-and-style";
  const points:number[]=[], tints:number[]=[], indices:number[]=[];
  function cap(side:number, profile:number[][]) {
    const step=40, base=points.length/3;
    for(let j=0;j<profile.length;j++){
      const [width,h,flare,color]=profile[j];
      for(let i=0;i<step;i++){
        const a=2*Math.PI*i/step;
        const petal=Math.pow(.5+.5*Math.cos(5*a+phase+.32*Math.sin(a*3)),2.8);
        const tip=petal*(.85+.18*Math.cos(2*a+phase));
        const r=width+flare*tip;
        const y=side*(tall+h-.48*flare*tip);
        points.push(radius*(r*Math.cos(a)+side*.018),radius*y,radius*r*Math.sin(a));
        const tint=new T.Color(color).multiplyScalar(.82+.24*tip+.11*random.next());
        tints.push(tint.r,tint.g,tint.b);
        if(j){
          const k=base+j*step+i, next=base+j*step+(i+1)%step;
          indices.push(k-step,next-step,k,k,next-step,next);
        }
      }
    }
  }
  cap(-1, [[0,.23,0,0x5d3924],[.095,.21,0,0x70482a],[.146,.094,.012,0x79502f],
    [.235,.008,.058,0x897039],[.252,-.03,.17,0x63572e],[.215,-.088,.17,0x453322]]);
  cap(1, [[0,.046,0,0x382119],[.049,.017,0,0x4c2819],[.082,-.067,.008,0x341917],
    [.119,-.018,.024,0x5a3220],[.133,-.03,.081,0x663b20],[.129,-.108,.054,0x311716]]);
  tissue.setAttribute("position",new T.Float32BufferAttribute(points,3));
  tissue.setAttribute("color",new T.Float32BufferAttribute(tints,3));
  tissue.setIndex(indices);
  tissue.computeVertexNormals();
  return {skin,tissue,ripe};
}

/** Restrained wax bloom, isolated pale pores and soft edge light. No alpha
 * blending. Preview opacity and the transparent cutout keep their semantics. */
export function dressFruit(mat:T.MeshStandardMaterial, seed:number, ripe:number) {
  mat.roughness=.315+.12*ripe;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.fruitPhase={value:(seed%997)*.103};
    shader.vertexShader="varying vec3 vCheek;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nvCheek=position;");
    shader.fragmentShader=`
      uniform float fruitPhase;
      varying vec3 vCheek;
      float fruitHash(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec3 fpos=vCheek*165.+fruitPhase;
      vec3 cell=floor(fpos);
      float f=fruitHash(cell);
      float fade=1.-smoothstep(.32,1.1,length(fwidth(fpos)));
      float pore=(1.-smoothstep(.044,.153,length(fract(fpos)-.5)))*step(.56,f)*fade;
      float wax=.5+.5*sin(fpos.y*.46+sin(fpos.x*.52)+cos(fpos.z*.34));
      diffuseColor.rgb*=.922+.128*wax+.084*fade*(fruitHash(floor(fpos*6.))-.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.29,.095),.58*pore);
    `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
      roughnessFactor+=.043*wax+.15*pore;
    `).replace("#include <opaque_fragment>",`
      float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=diffuseColor.rgb*vec3(.36,.16,.06)*edge*edge;
      #include <opaque_fragment>
    `);
  };
  mat.customProgramCacheKey=()=>"fruit-cheek-v2";
}
