import { FRUIT_OFFSET } from "../../src/core/berryTwigV2.ts";
import * as T from "three";
import {ThreeStudio} from "../../src/presentation/ThreeStudio.ts";
import {pruneBranch} from "../../src/core/prune.ts";
import {WoodStock} from "../../src/core/woodStock.ts";
import {sampleBranch} from "../../src/core/arcLength.ts";
import {BERRY_HABITS} from "../../src/core/specimen.ts";

const get=(id:string)=>document.getElementById(id)!;
const stage=get("stage"), renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
stage.prepend(renderer.domElement);
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.04;
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,55);
const scene=new T.Scene();
const key=new T.DirectionalLight(0xfff3d8,3),fill=new T.DirectionalLight(0xcddce0,.8);
fill.position.set(6,4,-5);
scene.add(new T.HemisphereLight(0xfffaec,0x657064,1.95),key,fill);
// A soft contact shadow keeps the bowl seated on the paper.
const contact=new T.Mesh(new T.PlaneGeometry(8.4,8.4),new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 vertexShader:"varying vec2 xy; void main(){ xy=2.*uv-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
 fragmentShader:"varying vec2 xy; void main(){ float u=length(xy); gl_FragColor=vec4(.22,.17,.12,.28*(1.-smoothstep(.32,.78,u))+.1*(1.-smoothstep(.36,1.,u))); }"
}));
contact.rotation.x=-Math.PI/2;
contact.position.y=-.025;
scene.add(contact);
const stock=new WoodStock({x:0,y:.55,z:0});
const forms=BERRY_HABITS.map(h=>{
  const graph=stock.reserve(h,1).graph;
  // Frame the intact spray once. A snip never recentres the survivors.
  const sprays=new Map<string,{ids:string[],bounds:T.Box3}>();
  for(const fruit of graph.organs.values()){
    const stem=graph.branches.get(fruit.branchId)!;
    const id=stem.parentId!;
    if(!sprays.has(id)) sprays.set(id,{ids:[],bounds:new T.Box3()});
    const spray=sprays.get(id)!;
    spray.ids.push(fruit.id);
    const f=sampleBranch(stem,fruit.distance);
    const center=new T.Vector3().copy(f.position).addScaledVector(f.tangent,FRUIT_OFFSET*fruit.scale);
    spray.bounds.expandByPoint(center);
    spray.bounds.expandByPoint(new T.Vector3().copy(stem.points[0]));
  }
  return {history:[{graph,index:0}],sprays:[...sprays.values()],index:0};
});
const range=(id:string)=>get(id) as HTMLInputElement;
const button=(id:string)=>get(id) as HTMLButtonElement;
const turn=range("turn"), light=range("light");
let form=0,detail=true;
let display:ReturnType<typeof ThreeStudio.createDisplayGroup>;
const current=()=>forms[form];
const plant=()=>current().history.at(-1)!.graph;
const spray=()=>current().sprays[current().index];
const live=()=>spray().ids.map(id=>plant().organs.get(id)!).filter(o=>o.active);
const axis=new T.Vector3(0,1,0);
function draw(){
  const w=stage.clientWidth,h=stage.clientHeight,split=!matchMedia("(max-width:660px)").matches;
  const dpi=Math.min(2.5,devicePixelRatio*1.6,3500/w);
  const width=Math.round(w*dpi),height=Math.round(h*dpi);
  if(renderer.domElement.width!==width||renderer.domElement.height!==height) renderer.setSize(width,height,false);
  const r=+turn.value*Math.PI/180, lamp=+light.value*Math.PI/180;
  key.position.set(Math.sin(lamp)*10,6.7,Math.cos(lamp)*10);
  contact.position.x=-.23*Math.sin(lamp);
  display.group.rotation.y=r;
  renderer.setScissorTest(true);
  for(const close of split?[false,true]:[detail]){
    const cut=Math.round(.45*width), x=split&&close?cut:0;
    const cw=split?(close?width-cut:cut):width;
    const box=spray().bounds, span=box.getSize(new T.Vector3());
    const focus=close?box.getCenter(new T.Vector3()):new T.Vector3([-.37,0,-.42][form],[2.21,2.84,1.67][form],0);
    focus.applyAxisAngle(axis,r);
    const field=close?Math.max(Math.hypot(span.x,span.z)+.49,(span.y+.52)*cw/height)
                     :Math.max([7.98,6.96,8.1][form],[6.78,7.99,5.96][form]*cw/height);
    contact.visible=!close;
    camera.position.copy(focus).add(new T.Vector3(0,close?1:3.9,14));
    camera.lookAt(focus);
    camera.left=-(camera.right=field*.5);
    camera.bottom=-(camera.top=field*.5*height/cw);
    camera.updateProjectionMatrix();
    renderer.setViewport(x,0,cw,height);
    renderer.setScissor(x,0,cw,height);
    renderer.render(scene,camera);
  }
}
let frame=0;
function update(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
function refresh(){
  if(display){scene.remove(display.group);display.dispose()}
  display=ThreeStudio.createDisplayGroup([plant()]);
  scene.add(display.group);
  const n=live().length, a=current();
  get("count").textContent=n===1?"1 berry":n+" berries";
  get("name").textContent=["Last Four","Red Ladder","Rainfall"][form];
  get("next").hidden=a.sprays.length===1;
  get("next").textContent="Spray "+(a.index+1)+" / "+a.sprays.length+" →";
  button("snip").disabled=n===0;
  button("undo").disabled=a.history.length===1;
  update();
}
get("snip").onclick=()=>{
  const o=live()[0];
  if(!o)return;
  current().history.push({graph:pruneBranch(plant(),o.branchId,.05),index:current().index});
  refresh();
};
get("next").onclick=()=>{current().index=(current().index+1)%current().sprays.length;refresh()};
get("undo").onclick=()=>{
  if(current().history.length>1)current().index=current().history.pop()!.index;
  refresh();
};
get("reset").onclick=()=>{
  turn.value="0";light.value="-44";current().index=0;current().history.length=1;refresh();
};
for(const [id,select] of Object.entries({
  forms:(i:number)=>{form=i;turn.value="0"},
  modes:(i:number)=>{detail=!!i;stage.classList.toggle("detail",detail)},
})){
  const buttons=[...get(id).querySelectorAll("button")];
  buttons.forEach((b,i)=>b.onclick=()=>{
    buttons.forEach(v=>v.setAttribute("aria-pressed",String(v===b)));select(i);refresh();
  });
}
turn.oninput=light.oninput=update;
let drag:{x:number,angle:number,id:number}|undefined;
stage.onpointerdown=e=>{if(e.button!==0||drag)return;stage.setPointerCapture(e.pointerId);drag={x:e.clientX,angle:+turn.value,id:e.pointerId}};
stage.onpointermove=e=>{if(drag?.id===e.pointerId){turn.value=String(((drag.angle+(e.clientX-drag.x)*.58)%360+540)%360-180);update()}};
stage.onlostpointercapture=()=>drag=undefined;
new ResizeObserver(update).observe(stage);
refresh();
