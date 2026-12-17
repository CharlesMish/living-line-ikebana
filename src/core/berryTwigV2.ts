import { sampleBranch } from "./arcLength.ts";
import { addBranch } from "./generatorSupport.ts";
import { BERRY_TWIG_RESPONSE as R } from "./materialResponse.ts";
import { add, lerp, normalize, scale, subtract, vec3, type Vec3 } from "./math.ts";
import { Mulberry32 } from "./prng.ts";
import { BERRY_V2, berryIdentity } from "./specimen.ts";
import type { Branch, PlantGraph } from "./types.ts";

// The end of the pedicel sits just inside the fruit. The tray drawing,
// renderer and cutting all use the same attachment.
export const FRUIT_OFFSET = .083;
export const FRUIT_RADIUS = .104;

type Knot = [number,number,number];
// Distance along the fruiting shoot, then offset of the fruit centre.
type Fruit = [number,number,number,number];

/** A fruit is borne on its own prunable stalk. The uncut graph, including
 * empty shoots, is finished before any pointer transaction acquires it. */
export function createBerryTwigV2(id: string, seed: number, base: Vec3): PlantGraph {
  seed >>>= 0;
  const {key,habit} = berryIdentity(seed);
  const graph: PlantGraph = {
    id, seed, schemaVersion:2, generatorVersion:BERRY_V2, rootBranchId:key+":leader",
    branches:new Map(), organs:new Map(),
  };
  const lengths: Record<string,number> = {};
  const random = new Mulberry32(seed);
  const vary = (v:number) => (2*random.next()-1)*v;
  const yaw = vary(.27), c=Math.cos(yaw), s=Math.sin(yaw);
  const span = (habit==="rain" ? .90 : 1)+vary(.075), height=1+vary(.076), breeze=vary(.059);
  const hand = random.next()<.5 ? -1 : 1;
  const rotate = (x:number,y:number,z:number) => vec3(hand*(c*x-s*z),y,s*x+c*z);
  function wood(name:string, parent:Branch|null, at:number, radius:number, knots:Knot[]) {
    const distance=parent ? parent.activeLength*(at+vary(.009)) : 0;
    const start=parent ? sampleBranch(parent,distance).position : base;
    const reach=parent ? 1+vary(.083) : 1;
    const path=[start,...knots.map(([x,y,z])=>add(start,rotate(
      (x*span+breeze*y)*reach+vary(.022),y*height*reach+vary(.023),z+vary(.034))))];
    const points=[start];
    for(let i=1;i<path.length-1;i++){
      const a=lerp(path[i],path[i-1],.27), b=lerp(path[i],path[i+1],.27);
      points.push(a,lerp(lerp(a,path[i],.5),lerp(path[i],b,.5),.5),b);
    }
    points.push(path.at(-1)!);
    return addBranch(graph,{
      id:key+":"+name,label:name,kind:parent ? radius>.025?"lateral":"twig" : "trunk",
      parentId:parent?.id??null,parentDistance:distance,points,radius,stiffness:parent?R.cluster:R.wood,
    });
  }
  function fruit(shoot:Branch, layout:Fruit[]) {
    layout.forEach(([fraction,x,y,z],index)=>{
      const tag=shoot.id+":"+(index+1);
      const at=(fraction+vary(.009))*shoot.activeLength;
      const anchor=sampleBranch(shoot,at).position;
      const centre=add(anchor,rotate(x+vary(.012),y+vary(.012),z+vary(.016)));
      const size=.93+vary(.106);
      // An arched wiry stalk, with its final segment pointing into the fruit.
      const bend=add(lerp(anchor,centre,.36),rotate(vary(.023),.049+vary(.022),vary(.036)));
      const axis=normalize(subtract(centre,bend));
      const tip=subtract(centre,scale(axis,FRUIT_OFFSET*size));
      const stalk=addBranch(graph,{
        id:tag+":stem",label:"berry stem",kind:"pedicel",parentId:shoot.id,parentDistance:at,
        radius:.0095+vary(.0013),stiffness:R.stem,
        points:[anchor,lerp(lerp(anchor,bend,.72),lerp(bend,tip,.12),.5),lerp(bend,tip,.44),tip],
      });
      const organ=tag+":fruit";
      graph.organs.set(organ,{id:organ,kind:"berry",branchId:stalk.id,distance:stalk.activeLength,
        spin:vary(Math.PI),scale:size,active:true});
    });
  }
  if(habit==="four"){
    const stem=wood("leader",null,0,.085,[
      [-.15,.66,.12],[-.14,1.29,.08],[.37,2.05,-.05],[.81,2.84,-.19],
      [1.65,3.27,-.18],[2.14,3.79,.12],[2.82,3.87,.22],[3.41,4.20,.13],
    ]);
    wood("remnant",stem,.49,.023,[[.07,.41,-.17],[-.08,.71,-.28]]);
    wood("spur",stem,.72,.016,[[.32,-.08,-.29],[.44,-.04,-.47]]);
    const last=wood("last spray",stem,.843,.027,[[.18,-.08,.15],[.52,-.13,.26],[.81,-.02,.32]]);
    fruit(last,[[.19,-.064,-.24,.19],[.41,.015,-.376,.035],[.64,.065,-.225,-.16],[.89,.16,-.19,.095]]);
  } else if(habit==="ladder"){
    const stem=wood("leader",null,0,.074,[
      [.11,.84,.04],[-.14,1.59,.16],[.04,2.42,.04],[-.26,3.13,-.24],
      [-.28,3.89,-.33],[.09,4.62,-.21],[.27,5.31,.03],
    ]);
    const lower=wood("low spray",stem,.31,.04,[[.57,.23,.04],[.92,.62,.29],[1.46,.8,.48]]);
    wood("low thorn",lower,.48,.014,[[.15,.37,-.21],[.42,.64,-.25]]);
    const far=wood("middle spray",stem,.55,.034,[[-.45,.52,.22],[-1.02,.67,.51],[-1.28,.96,.62]]);
    const high=wood("high spray",stem,.776,.028,[[.41,.13,.35],[.74,.42,.51],[.93,.78,.39]]);
    const cluster=(shoot:Branch,side:number)=>{
      const bunch:Fruit[]=[
        [.49,.017,.23,.21],[.61,.13,-.186,.11],[.73,.137,.17,.061],
        [.865,.16,-.216,.28],[.971,.24,.046,.125],
      ];
      if(random.next()<.45) bunch.splice(0,1);
      fruit(shoot,bunch.map(([f,x,y,z])=>[f,x*side,y,z]));
    };
    cluster(lower,1);cluster(far,-1);cluster(high,1);
  } else {
    const stem=wood("leader",null,0,.082,[
      [.14,.6,-.03],[.53,1.58,-.2],[1.13,2.18,-.38],[1.76,2.49,-.23],
      [2.49,2.57,.03],[3.12,2.26,.32],[3.37,1.66,.46],[3.81,1.33,.22],
    ]);
    wood("back spur",stem,.38,.022,[[-.12,.54,-.24],[-.46,.94,-.35],[-.51,1.25,-.55]]);
    const near=wood("long pendant",stem,.554,.031,[[.12,-.32,.35],[.056,-.84,.49],[.25,-1.47,.64]]);
    const far=wood("short pendant",stem,.821,.024,[[-.08,-.39,-.31],[.015,-.87,-.44]]);
    const drops:Fruit[]=[[.23,-.215,-.19,.11],[.39,.195,-.237,-.1],[.62,-.195,-.172,.07],[.82,.171,-.202,.18],[.963,-.045,-.31,.06]];
    fruit(near, drops.slice(random.next()<.5?0:1));
    fruit(far,[[.33,-.23,-.16,.06],[.636,.159,-.263,.12],[.98,-.095,-.269,.05]]);
  }
  for(const b of graph.branches.values()){
    lengths[b.id]=b.activeLength;
    for(const axis of ["x","y","z"] as const) if(Object.is(b.referenceNormal[axis],-0)) b.referenceNormal[axis]=0;
  }
  graph.specimen=Object.freeze({key,habit,lengths:Object.freeze(lengths)});
  return graph;
}
