import {makeTrack,poseAt,penAt,type Track} from './geometry';
import {makeMesh,type Mesh} from './teeth';
import {clearanceLaps,finishDistance,repeatLaps} from './playback';
import {pathSampleStep,sampleDistances} from './pathSampling';
import type {Point} from './geometry';
import {positionOf,translateBounds,mergeBounds,type Bounds} from './placement';
import {geometryKey,layerEditKind,type Layer} from './layers';
export type Clearance={state:'checking'|'ready'|'error';pitchFits:boolean;fits:boolean};
export type LayerSnapshot={distance:number;total:number;progress:number;clearance:Clearance};
export type Runtime={layer:Layer;track:Track;mesh:Mesh;paths:Point[][];sampledDistance:number;cycleDistance:number;sampleStep:number;distance:number;total:number;clearance:Clearance;checkKey:string;worker:Worker|null;restoreDistance?:number};
const pending=():Clearance=>({state:'checking',pitchFits:false,fits:false});
export class LayerEngine{
 runtimes=new Map<string,Runtime>();
 draggingLayer:string|null=null;
 private create(layer:Layer,source?:Runtime){
  const track=source?.track??makeTrack(layer.settings);
  const s=layer.settings,mesh=source?.mesh??makeMesh(track,s.size,s.gear==='Oval'?s.size*s.aspect:s.size,s.outside,s.toothPitch);
  const runtime:Runtime={layer,track,mesh,paths:source?source.paths.map(path=>path.map(point=>({...point}))):layer.pens.map(()=>[]),sampledDistance:source?.sampledDistance??0,cycleDistance:track.length*repeatLaps(mesh.trackCount,mesh.gearCount),sampleStep:pathSampleStep(track.length*repeatLaps(mesh.trackCount,mesh.gearCount)),distance:source?.distance??0,total:track.length*s.turns,clearance:source?.clearance.state==='ready'?{...source.clearance}:pending(),checkKey:'',worker:null,restoreDistance:source?.restoreDistance};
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
  for(const [id,runtime]of this.runtimes)if(!ids.has(id)){runtime.worker?.terminate();this.runtimes.delete(id);}
  for(const layer of layers){
   let runtime=this.runtimes.get(layer.id);
   if(!runtime){this.create(layer);continue;}
   const before=runtime.layer,kind=layerEditKind(before,layer),newGeometry=geometryKey(before.settings)!==geometryKey(layer.settings);
   runtime.layer=layer;
   if(newGeometry){runtime.worker?.terminate();runtime=this.create(layer);continue;}
   runtime.total=runtime.track.length*layer.settings.turns;
   if((kind==='restart'&&this.draggingLayer!==layer.id)||runtime.distance>runtime.total)this.restart(layer.id);
   this.check(runtime);
  }
 }
 copy(sourceId:string,target:Layer){const source=this.runtimes.get(sourceId);if(source)this.create(target,source);}
 restore(layers:Layer[],distances:Record<string,number>){
  this.dispose();this.sync(layers);for(const [id,r]of this.runtimes)r.restoreDistance=Math.min(r.total,distances[id]??0);
 }
 restart(id:string){const r=this.runtimes.get(id);if(r){r.restoreDistance=undefined;r.distance=0;r.paths=r.layer.pens.map(()=>[]);r.sampledDistance=0;}}
 private traceTo(runtime:Runtime,target:number){
  const to=Math.min(runtime.total,target),end=Math.min(runtime.cycleDistance,runtime.total),sampleTo=Math.min(to,end);
  if(to<=runtime.distance)return;
  if(runtime.paths[0].length===0)runtime.layer.pens.forEach((pen,i)=>runtime.paths[i].push(penAt(poseAt(runtime.track,runtime.mesh.gear,0,runtime.layer.settings.outside),runtime.mesh.gear,pen)));
  const samples=sampleDistances(runtime.sampledDistance,sampleTo,runtime.sampleStep,end);
  for(const distance of samples){const pose=poseAt(runtime.track,runtime.mesh.gear,distance,runtime.layer.settings.outside);runtime.layer.pens.forEach((pen,i)=>{const point=penAt(pose,runtime.mesh.gear,pen),last=runtime.paths[i].at(-1);if(!last||Math.hypot(point.x-last.x,point.y-last.y)>1e-7)runtime.paths[i].push(point);});}
  if(samples.length)runtime.sampledDistance=samples[samples.length-1];
  runtime.distance=to;
 }
 advance(dt:number,running:boolean,finishing:boolean,speed:number){
  for(const r of this.runtimes.values())if(r.restoreDistance!==undefined&&r.clearance.state==='ready'){const target=r.restoreDistance;r.restoreDistance=undefined;if(target>0)this.traceTo(r,target);}
  const active=[...this.runtimes.values()].filter(r=>r.layer.visible&&r.layer.started!==false&&r.clearance.fits&&r.distance<r.total&&r.layer.id!==this.draggingLayer);
  const pens=active.reduce((count,r)=>count+r.layer.pens.length,0);
  if(!running&&!finishing)return;
  for(const r of active){this.traceTo(r,finishing?finishDistance(r.distance,r.total,pens):r.distance+dt*100*speed);if(finishing&&r.sampledDistance>=r.cycleDistance)r.distance=r.total;}
 }
 snapshots(){return Object.fromEntries([...this.runtimes].map(([id,r])=>[id,{distance:r.restoreDistance??r.distance,total:r.total,progress:(r.restoreDistance??r.distance)/r.total,clearance:{...r.clearance}}]))as Record<string,LayerSnapshot>;}
 hasWork(){return [...this.runtimes.values()].some(r=>r.layer.visible&&r.layer.started!==false&&r.distance<r.total&&(r.clearance.state==='checking'||r.clearance.fits));}
 allComplete(){return [...this.runtimes.values()].every(r=>r.layer.started===false||r.distance>=r.total);}
 extent(layers:Layer[]){return Math.max(310,...layers.filter(l=>l.visible).map(l=>{const r=this.runtimes.get(l.id);return 310+(l.settings.outside?(r?.mesh.gear.a??l.settings.size)*2:0);}));}
 bounds(layers:Layer[],artworkOnly=false):Bounds|null{
  const bounds:Bounds[]=[];
  for(const layer of layers){
   const r=this.runtimes.get(layer.id);if(!r||!layer.visible||layer.opacity===0||(artworkOnly&&!r.paths.some(path=>path.length>0)))continue;
   let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
   if(artworkOnly){for(const path of r.paths)for(const point of path){minX=Math.min(minX,point.x);minY=Math.min(minY,point.y);maxX=Math.max(maxX,point.x);maxY=Math.max(maxY,point.y);}}
   else for(const point of r.track.points){minX=Math.min(minX,point.x);minY=Math.min(minY,point.y);maxX=Math.max(maxX,point.x);maxY=Math.max(maxY,point.y);}
   const padding=artworkOnly?8:(layer.settings.outside?r.mesh.gear.a*2:0)+r.mesh.depth+22;
   bounds.push(translateBounds({minX:minX-padding,minY:minY-padding,maxX:maxX+padding,maxY:maxY+padding},positionOf(layer)));
  }
  return mergeBounds(bounds);
 }
 dispose(){for(const runtime of this.runtimes.values()){runtime.worker?.terminate();}this.runtimes.clear();}
}
