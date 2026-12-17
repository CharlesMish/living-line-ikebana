import * as T from "three";
import { FERN_V3, LEAFY_V2, SILVER_V2 } from "../core/specimen.ts";

export function isGreenStem(version: string) {
  return version === LEAFY_V2 || version === FERN_V3 || version === SILVER_V2;
}

/** Young skin has fine longitudinal fibres and occasional flecks. The
 * coordinates are the same attached rings used by Winter Bark. Only
 * uncut material distance and local circumference enter the pattern. */
export function dressGreenStem(material: T.MeshStandardMaterial, seed: number,
  radius: number, length: number, version: string) {
  const previous = material.onBeforeCompile;
  const variant = material.customProgramCacheKey();
  const stock = new T.Vector4((seed % 997) / 37, radius, length,
    version === SILVER_V2 ? 2 : version === FERN_V3 ? 1 : 0);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.shootStock = {value: stock};
    shader.vertexShader = "attribute vec4 barkFrame; varying vec4 vShoot;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvShoot=barkFrame;");
    shader.fragmentShader = `
      varying vec4 vShoot;
      uniform vec4 shootStock;
      float shootHash(vec3 p){
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float shootField(vec3 p){
        vec3 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(mix(shootHash(i),shootHash(i+vec3(1,0,0)),f.x),
          mix(shootHash(i+vec3(0,1,0)),shootHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(shootHash(i+vec3(0,0,1)),shootHash(i+vec3(1,0,1)),f.x),
          mix(shootHash(i+vec3(0,1,1)),shootHash(i+1.),f.x),f.y),f.z);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec2 ring=vShoot.xy/max(.001,length(vShoot.xy));
      float z=vShoot.z;
      float u=clamp(z/shootStock.z,0.,1.);
      float r=max(.3,shootStock.y*20.);
      vec3 local=vec3(ring*r,z);
      float dry=step(1.5,shootStock.w);
      float fern=1.-abs(shootStock.w-1.);
      float soft=1.-smoothstep(.08,.5,length(fwidth(local)));
      float phase=shootStock.x;
      float blush=shootField(local*vec3(2.,2.,4.)+phase);
      vec3 cell=local*vec3(12.,12.,37.)+phase;
      float fleck=smoothstep(.72,.88,shootField(cell));
      float fibre=shootField(local*vec3(19.,19.,5.)+blush*.8+phase);
      float flute=cos(7.*atan(ring.y,ring.x+.00001)+phase+sin(z*5.)*.24);
      vec3 tint=diffuseColor.rgb;
      vec3 base=mix(vec3(.22,.092,.035),vec3(.31,.215,.091),dry);
      tint=mix(tint,base,(1.-dry*.6)*(.32*(1.-smoothstep(0.,.55,u))+.26*smoothstep(.54,.98,blush)));
      tint*=1.+(blush-.5)*.24+soft*((fibre-.5)*(.42+.26*dry)+.07*flute);
      tint=mix(tint,vec3(.65,.48,.18),soft*fleck*(.40+.24*fern));
      if(vShoot.w<.5) diffuseColor.rgb=tint;
      else if(vShoot.w<1.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.55,.24),.57);
    `);
  };
  material.customProgramCacheKey = () => "quiet-green-stem-v1:" + variant;
}
