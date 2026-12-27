import {makeTrack,poseAt,penAt,type Track} from './geometry';
import {makeMesh,type Mesh} from './teeth';
import {clearanceLaps,finishDistance} from './playback';
import {geometryKey,layerEditKind,type Layer} from './layers';
export const TRACE_SIZE=2048,TRACE_CENTER=TRACE_SIZE/2;
export type Clearance={state:'checking'|'ready'|'error';pitchFits:boolean;fits:boolean};
export type LayerSnapshot={distance:number;total:number;progress:number;clearance:Clearance};
export type Runtime={layer:Layer;track:Track;mesh:Mesh;fixed:Path2D;moving:Path2D;trace:HTMLCanvasElement;distance:number;total:number;clearance:Clearance;checkKey:string;worker:Worker|null};
const pending=():Clearance=>({state:'checking',pitchFits:false,fits:false});
function outline(points:{x:number;y:number}[]){const p=new Path2D();points.forEach((q,i)=>i?p.lineTo(q.x,q.y):p.moveTo(q.x,q.y));p.closePath();return p;}
export class LayerEngine{
 runtimes=new Map<string,Runtime>();
 draggingLayer:string|null=null;
 private create(layer:Layer,source?:Runtime){
  const trace=document.createElement('canvas');trace.width=trace.height=TRACE_SIZE;
  const track=source?.track??makeTrack(layer.settings);
  const s=layer.settings,mesh=source?.mesh??makeMesh(track,s.size,s.gear==='Oval'?s.size*s.aspect:s.size,s.outside,s.toothPitch);
  const runtime:Runtime={layer,track,mesh,fixed:source?.fixed??outline(mesh.fixed.points),moving:source?.moving??outline(mesh.moving.points),trace,distance:source?.distance??0,total:track.length*s.turns,clearance:source?.clearance.state==='ready'?{...source.clearance}:pending(),checkKey:'',worker:null};
  if(source)trace.getContext('2d')!.drawImage(source.trace,0,0);
  this.runtimes.set(layer.id,runtime);
  if(source&&source.clearance.state==='ready')runtime.checkKey=this.checkKey(runtime);
  else this.check(runtime);
  return runtime;
 }
 private checkKey(runtime:Runtime){
  const {layer,mesh}=runtime;
  return geometryKey(layer.settings)+'|'+clearanceLaps(mesh.trackCount,mesh.gearCount,mesh.gear.a===mesh.gear.b,layer.settings.turns);
 }
 private check(runtime:Runtime){
  const key=this.checkKey(runtime);if(runtime.checkKey===key)return;
  runtime.worker?.terminate();runtime.checkKey=key;runtime.clearance=pending();
  try{
   const worker=new Worker(new URL('./contact.worker.ts',import.meta.url),{type:'module'});runtime.worker=worker;
   worker.onmessage=(event:MessageEvent<Clearance>)=>{if(runtime.worker!==worker)return;runtime.clearance=event.data;worker.terminate();if(runtime.worker===worker)runtime.worker=null;};
   worker.onerror=()=>{if(runtime.worker!==worker)return;runtime.clearance={state:'error',pitchFits:false,fits:false};worker.terminate();if(runtime.worker===worker)runtime.worker=null;};
   worker.postMessage(runtime.layer.settings);
  }catch{runtime.clearance={state:'error',pitchFits:false,fits:false};}
 }
 sync(layers:Layer[]){
  const ids=new Set(layers.map(layer=>layer.id));
  for(const [id,runtime]of this.runtimes)if(!ids.has(id)){runtime.worker?.terminate();runtime.trace.width=0;this.runtimes.delete(id);}
  for(const layer of layers){
   let runtime=this.runtimes.get(layer.id);
   if(!runtime){this.create(layer);continue;}
   const before=runtime.layer,kind=layerEditKind(before,layer),newGeometry=geometryKey(before.settings)!==geometryKey(layer.settings);
   runtime.layer=layer;
   if(newGeometry){runtime.worker?.terminate();runtime.trace.width=0;runtime=this.create(layer);continue;}
   runtime.total=runtime.track.length*layer.settings.turns;
   if((kind==='restart'&&this.draggingLayer!==layer.id)||runtime.distance>runtime.total)this.restart(layer.id);
   this.check(runtime);
  }
 }
 copy(sourceId:string,target:Layer){const source=this.runtimes.get(sourceId);if(source)this.create(target,source);}
 restart(id:string){const r=this.runtimes.get(id);if(r){r.distance=0;r.trace.getContext('2d')!.clearRect(0,0,TRACE_SIZE,TRACE_SIZE);}}
 private traceTo(runtime:Runtime,target:number){
  const from=runtime.distance,to=Math.min(runtime.total,target);if(to<=from)return;
  const c=runtime.trace.getContext('2d')!,steps=Math.max(1,Math.ceil((to-from)/.65));c.lineWidth=.8;c.lineCap='round';
  for(const pen of runtime.layer.pens){
   c.strokeStyle=pen.color;c.beginPath();
   for(let i=0;i<=steps;i++){
    const point=penAt(poseAt(runtime.track,runtime.mesh.gear,from+(to-from)*i/steps,runtime.layer.settings.outside),runtime.mesh.gear,pen);
    if(i===0)c.moveTo(point.x+TRACE_CENTER,point.y+TRACE_CENTER);else c.lineTo(point.x+TRACE_CENTER,point.y+TRACE_CENTER);
   }
   c.stroke();
  }
  runtime.distance=to;
 }
 advance(dt:number,running:boolean,finishing:boolean,speed:number){
  const active=[...this.runtimes.values()].filter(r=>r.layer.visible&&r.clearance.fits&&r.distance<r.total&&r.layer.id!==this.draggingLayer);
  const pens=active.reduce((count,r)=>count+r.layer.pens.length,0);
  if(!running&&!finishing)return;
  for(const r of active)this.traceTo(r,finishing?finishDistance(r.distance,r.total,pens):r.distance+dt*100*speed);
 }
 snapshots(){return Object.fromEntries([...this.runtimes].map(([id,r])=>[id,{distance:r.distance,total:r.total,progress:r.distance/r.total,clearance:{...r.clearance}}]))as Record<string,LayerSnapshot>;}
 hasWork(){return [...this.runtimes.values()].some(r=>r.layer.visible&&r.distance<r.total&&(r.clearance.state==='checking'||r.clearance.fits));}
 allComplete(){return [...this.runtimes.values()].every(r=>r.distance>=r.total);}
 extent(layers:Layer[]){return Math.max(310,...layers.filter(l=>l.visible).map(l=>{const r=this.runtimes.get(l.id);return 310+(l.settings.outside?(r?.mesh.gear.a??l.settings.size)*2:0);}));}
 composite(c:CanvasRenderingContext2D,layers:Layer[]){
  for(const layer of layers){const r=this.runtimes.get(layer.id);if(!r||!layer.visible||layer.opacity===0)continue;c.globalAlpha=layer.opacity;c.drawImage(r.trace,-TRACE_CENTER,-TRACE_CENTER);}
  c.globalAlpha=1;
 }
 dispose(){for(const runtime of this.runtimes.values()){runtime.worker?.terminate();runtime.trace.width=0;}this.runtimes.clear();}
}
