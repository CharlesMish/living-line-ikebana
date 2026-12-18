import * as T from "three";
import {ThreeStudio} from "../../src/presentation/ThreeStudio.ts";
import {pruneBranch} from "../../src/core/prune.ts";
import {oldCut} from "../../src/presentation/woodGrowth.ts";
import {WoodStock} from "../../src/core/woodStock.ts";
import {sampleBranch} from "../../src/core/arcLength.ts";
import {HABITS} from "../../src/core/specimen.ts";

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
const forms=HABITS.map(h=>{
 const graph=stock.reserve(h,1).graph;
 const show=(g: typeof graph)=>["wild-cherry","silver-rain"].map(tone=>
   ThreeStudio.createDisplayGroup([g],{botanicalTones:{"bare-branch":tone}}).group);
 const group=show(graph);
 const leader=graph.branches.get(graph.rootBranchId)!;
 const fork=[...graph.branches.values()].find(b=>b.parentId===leader.id)!;
 const cut=pruneBranch(graph,leader.id,fork.parentDistance+.20);
 const cutGroup=show(cut);
 const stub=cut.branches.get(leader.id)!;
 const end=sampleBranch(stub,stub.activeLength);
 return {group,cutGroup,end,leader,scar:oldCut(graph,leader),station:fork.parentDistance/leader.activeLength};
});
let form=0,mode=1,finish=0;
const range=(id:string)=>get(id) as HTMLInputElement;
const turn=range('turn'), light=range('light'), detail=range('detail');
function fork(){detail.value=String(forms[form].station*100)}
fork();
function draw(){
 const w=stage.clientWidth,h=stage.clientHeight, cols=window.matchMedia("(max-width:684px)").matches?1:2;
 const dpi=Math.min(2.5,window.devicePixelRatio*1.5,3500/w);
 const cw=Math.round(w*dpi/cols),ch=Math.round(h*dpi);
 if(renderer.domElement.width!==cw*cols||renderer.domElement.height!==ch) renderer.setSize(cw*cols,ch,false);
 const {group:intact,leader,cutGroup,end}=forms[form];
 const views=mode===3?cutGroup:intact;
 const r=+turn.value*Math.PI/180, lamp=+light.value*Math.PI/180;
 key.position.set(Math.sin(lamp)*10,6.7,Math.cos(lamp)*10);
 contact.visible=mode===0;
 contact.position.x=-.23*Math.sin(lamp);

 const focus=mode===3?end.position:sampleBranch(leader,leader.activeLength*Number(detail.value)/100).position;
 const c=mode===0?new T.Vector3(0,[2.14,3.17,2.62][form],0):new T.Vector3(focus.x,focus.y,focus.z).applyAxisAngle(new T.Vector3(0,1,0),r);
 let width=mode===0?Math.max(8.65,7.65*cw/ch):Math.max(mode===1?1.02:.42,(mode===1?.96:.41)*cw/ch);
 if(mode===0 && form===0) c.x=-.24;
 const eye=new T.Vector3(0,mode===0?3.9:1.7,14);
 if(mode===3){
   const t=end.tangent;
   eye.set(t.x,t.y,t.z).multiplyScalar(13).add(new T.Vector3(0,2,13));
   width*=.80;
 }
 camera.position.copy(c).add(eye);
 camera.lookAt(c);
 camera.left=-(camera.right=width*.5);
 camera.bottom=-(camera.top=width*.5*ch/cw);
 camera.updateProjectionMatrix();
 renderer.setScissorTest(true);
 for(let i=0;i<cols;i++){
   renderer.setViewport(i*cw,0,cw,ch);renderer.setScissor(i*cw,0,cw,ch);
   const group=views[cols===1?finish:i];
   scene.add(group); group.rotation.y=r;
   renderer.render(scene,camera);
   scene.remove(group);
 }
 get('label').textContent=['Low shelf','High fork','Returning elbow'][form];
 get('id').textContent='No. '+(8100+form);
 detail.disabled=mode===0||mode===3;
}
let frame=0;
function update(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
for(const [id,select] of Object.entries({
 forms:(i:number)=>{form=i;fork();turn.value='0';get("scar").hidden=!forms[form].scar},
 distance:(i:number)=>{mode=i;if(i===1)fork()},
 finish:(i:number)=>finish=i,
})){
 const buttons=[...get(id).querySelectorAll('button')];
 buttons.forEach((b,i)=>b.onclick=()=>{buttons.forEach(v=>v.setAttribute("aria-pressed",String(v===b)));select(i);update()});
}
for(const elem of [light,turn,detail]) elem.oninput=update;
get('scar').onclick=()=>{
 const f=forms[form];if(!f.scar)return;
 get("distance").querySelectorAll("button")[2].click();
 detail.value=String(f.scar.at/f.leader.activeLength*100);
 turn.value="0";light.value="-42";update()
};
get('reset').onclick=()=>{light.value='-42';turn.value='0';fork();update()};
let drag:{x:number,angle:number,id:number}|undefined;
stage.onpointerdown=e=>{if(e.button!==0||drag)return;stage.setPointerCapture(e.pointerId);drag={x:e.clientX,angle:+turn.value,id:e.pointerId}};
stage.onpointermove=e=>{if(drag?.id===e.pointerId){turn.value=String(((drag.angle+(e.clientX-drag.x)*.58)%360+540)%360-180);update()}};
stage.onlostpointercapture=()=>drag=undefined;
new ResizeObserver(update).observe(stage);
draw();
