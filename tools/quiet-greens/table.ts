import {woodName} from "../../src/app/woodStudy.ts";
import * as T from "three";
import {ThreeStudio} from "../../src/presentation/ThreeStudio.ts";
import {pruneBranch} from "../../src/core/prune.ts";
import {WoodStock} from "../../src/core/woodStock.ts";
import {LEAFY_HABITS, FERN_HABITS, SILVER_HABITS} from "../../src/core/specimen.ts";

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

const habits = [...LEAFY_HABITS, ...FERN_HABITS, ...SILVER_HABITS];
const notes = [
  "A little amber at the edge of the oldest leaf.",
  "Two arms opening in different planes.",
  "The youngest leaves are still folded.",
  "Opposing feathers meet a little out of step.",
  "Follow the turn of the leaves over the rim.",
  "The youngest feathers trace the scroll.",
  "A satin glint along a dry seam.",
  "The lower discs hang in the lee of the stem.",
  "Two discs left among five empty stalks.",
];
const starts = [0, 1, 2, 4, 5, 8, 1, 5, 0];
const forms=habits.map((habit,i)=>{
  const graph=stock.reserve(habit,1).graph;
  return {graph, history:[{graph, index:starts[i]}], ids:[...graph.organs.keys()],
    focus:[] as T.Vector3[], index:starts[i]};
});
const turn=get("turn") as HTMLInputElement, light=get("light") as HTMLInputElement;
const snip=get("snip") as HTMLButtonElement, undo=get("undo") as HTMLButtonElement;
const tabs=(id:string)=>[...get(id).querySelectorAll("button")];
const select=(id:string,n:number)=>tabs(id).forEach((b,i)=>b.setAttribute("aria-pressed",String(n===i)));
let which=0, detail=false;
const current=()=>forms[which], plant=()=>current().history.at(-1)!.graph;
const family=()=>Math.floor(which/3);
const focused=()=>plant().organs.get(current().ids[current().index])!;
const compact=()=>matchMedia("(max-width:680px)").matches;
let display: ReturnType<typeof ThreeStudio.createDisplayGroup>;
const hits=new Map<string,T.Mesh>(), axis=new T.Vector3(0,1,0);
const bowlCamera=camera.clone();

function rebuild(){
  if(display){scene.remove(display.group);display.dispose()}
  display=ThreeStudio.createDisplayGroup([plant()]);
  scene.add(display.group);
  hits.clear();
  display.group.updateMatrixWorld(true);
  display.group.traverse(o=>{
    if(o instanceof T.Mesh && o.userData.targetKind==="organ" && plant().organs.get(o.userData.organId)?.active)
      hits.set(o.userData.organId,o);
  });
  // The camera tracks the original centre, even after the stalk is cut.
  const a=current();
  if(!a.focus.length){
    a.focus=a.ids.map(id=>{
      const mesh=hits.get(id)!;
      mesh.geometry.computeBoundingBox();
      return mesh.localToWorld(mesh.geometry.boundingBox!.getCenter(new T.Vector3()));
    });
    if(habits[which]==="crozier"){
      const tip=plant().branches.get(plant().rootBranchId)!.points.at(-1)!;
      a.focus[starts[which]]=new T.Vector3(tip.x,tip.y,tip.z);
    }
  }
}
function draw(){
  const w=stage.clientWidth,h=stage.clientHeight;
  const dpi=Math.min(2.5,devicePixelRatio*1.6,3650/w);
  const width=Math.round(w*dpi),height=Math.round(h*dpi);
  if(renderer.domElement.width!==width||renderer.domElement.height!==height) renderer.setSize(width,height,false);
  const r=+turn.value*Math.PI/180,lamp=+light.value*Math.PI/180;
  key.position.set(Math.sin(lamp)*10,6.7,Math.cos(lamp)*10);
  contact.position.x=-.23*Math.sin(lamp);
  display.group.rotation.y=r;
  renderer.setScissorTest(true);
  const split=!compact();
  for(const close of split?[false,true]:[detail]){
    const cut=Math.round(.46*width),x=split&&close?cut:0;
    const cw=split?(close?width-cut:cut):width;
    const view=close?camera:bowlCamera;
    const focus=close?current().focus[current().index].clone():
      new T.Vector3(0,[2.57,1.97,1.82,2.31,1.88,2.06,2.56,2.10,2.59][which],0);
    focus.applyAxisAngle(axis,r);
    const scroll=which===5 && current().index===starts[which];
    const size=scroll?1.72:Math.max(.56,(family()===2?.93:1.45)*focused().scale);
    const field=close?size*Math.max(1,cw/height):
      Math.max(which===4||which===7?7.65:6.95,[7.65,6.62,5.96,7.14,6.12,6.7,7.62,6.56,7.62][which]*cw/height);
    contact.visible=!close;
    view.position.copy(focus).add(new T.Vector3(0,close?.94:3.9,14));
    view.lookAt(focus);
    view.left=-(view.right=field*.5);
    view.bottom=-(view.top=field*.5*height/cw);
    view.updateProjectionMatrix();
    renderer.setViewport(x,0,cw,height);
    renderer.setScissor(x,0,cw,height);
    renderer.render(scene,view);
  }
}
let frame=0;
function update(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
function refresh(){
  const f=family(), a=current();
  document.querySelector("main")!.dataset.family=String(f);
  stage.classList.toggle("detail",detail);
  select("families",f);select("forms",which%3);select("modes",Number(detail));
  tabs("forms").forEach((b,i)=>{
    const n=f*3+i;
    b.innerHTML="<span>0"+(n+1)+"</span>"+woodName(habits[n]);
  });
  get("name").textContent=woodName(habits[which]);
  get("note").textContent=notes[which];
  get("number").textContent="Specimen "+a.graph.seed;
  const what=["Leaf","Feather","Disc"][f];
  get("focus").textContent=what+" "+(a.index+1)+" / "+a.ids.length;
  snip.disabled=!focused().active;
  snip.textContent=snip.disabled?"Snipped":"Snip";
  snip.setAttribute("aria-label","Snip "+what.toLowerCase()+" "+(a.index+1));
  undo.disabled=a.history.length===1;
  update();
}
function change(n:number){which=n;turn.value="0";rebuild();refresh()}
tabs("families").forEach((b,i)=>b.onclick=()=>change(i*3));
tabs("forms").forEach((b,i)=>b.onclick=()=>change(family()*3+i));
tabs("modes").forEach((b,i)=>b.onclick=()=>{detail=!!i;refresh()});
function inspect(i:number){
  const a=current();
  a.index=(i+a.ids.length)%a.ids.length;
  if(compact()) detail=true;
  refresh();
}
get("prev").onclick=()=>inspect(current().index-1);
get("next").onclick=()=>inspect(current().index+1);
snip.onclick=()=>{
  if(!focused().active)return;
  const graph=pruneBranch(plant(),focused().branchId,.05);
  current().history.push({graph,index:current().index});
  rebuild();refresh();
};
undo.onclick=()=>{
  if(current().history.length>1)current().index=current().history.pop()!.index;
  rebuild();refresh();
};
get("reset").onclick=()=>{
  turn.value="0";light.value="-46";current().history.length=1;current().index=starts[which];
  detail=false;rebuild();refresh();
};
turn.oninput=light.oninput=update;
let drag:{x:number,y:number,angle:number,id:number,moved:boolean}|undefined;
stage.onpointerdown=e=>{
  if(e.button!==0||drag)return;
  stage.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,angle:+turn.value,id:e.pointerId,moved:false};
};
stage.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x;
  if(!drag.moved && Math.hypot(dx,e.clientY-drag.y)<4)return;
  drag.moved=true;
  turn.value=String(((drag.angle+dx*.53)%360+540)%360-180);update();
};
stage.onpointerup=e=>{
  if(drag?.id!==e.pointerId||drag.moved)return;
  const rect=stage.getBoundingClientRect(), u=(e.clientX-rect.left)/rect.width,v=(e.clientY-rect.top)/rect.height;
  const close=compact()?detail:u>=.46;
  const x=compact()?u:close?(u-.46)/.54:u/.46;
  const ray=new T.Raycaster();
  ray.setFromCamera(new T.Vector2(x*2-1,1-2*v),close?camera:bowlCamera);
  const hit=ray.intersectObjects([...hits.values()],false)[0];
  if(hit)inspect(current().ids.indexOf(hit.object.userData.organId));
};
stage.onlostpointercapture=()=>drag=undefined;
new ResizeObserver(update).observe(stage);
change(0);
