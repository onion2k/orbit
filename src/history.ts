import {layerEditKind,type Layer,type Palette} from './layers';
import type {LayerEngine} from './LayerEngine';

export type Artwork={
 layers:Layer[];palettes?:Palette[];
 selectedId:string;
 activePen:number;
 background:string;
 sandColor:string;
};
type Entry={artwork:Artwork;distances:Map<string,number>;restart?:string};

function capture(artwork:Artwork,engine:LayerEngine,restart?:string):Entry{
 // Layers are immutable. Keep references and distances, never sampled paths.
 const distances=new Map<string,number>();
 for(const layer of artwork.layers){
  const runtime=engine.runtimes.get(layer.id);
  distances.set(layer.id,runtime?.restoreDistance??runtime?.distance??0);
 }
 return {artwork,distances,restart};
}

export class EditHistory{
 private past:Entry[]=[];
 private future:Entry[]=[];
 private group?:object;
 get canUndo(){return this.past.length>0}
 get canRedo(){return this.future.length>0}

 record(artwork:Artwork,engine:LayerEngine,group?:object,restart?:string){
  if(group&&group===this.group)return;
  this.group=group;
  this.past.push(capture(artwork,engine,restart));
  if(this.past.length>100)this.past.shift();
  this.future=[];
 }

 step(direction:'undo'|'redo',current:Artwork,engine:LayerEngine){
  const [from,to]=direction==='undo'?[this.past,this.future]:[this.future,this.past];
  const entry=from.pop();
  if(!entry)return;
  this.group=undefined;
  to.push(capture(current,engine,entry.restart));
  const previous=new Map(current.layers.map(layer=>[layer.id,layer]));
  engine.sync(entry.artwork.layers);
  for(const layer of entry.artwork.layers){
   const before=previous.get(layer.id);
   // Moving, styling or reordering a layer must not rewind its animation.
   if(before&&layer.id!==entry.restart&&before.started===layer.started&&layerEditKind(before,layer)==='none')continue;
   engine.restart(layer.id);
   const runtime=engine.runtimes.get(layer.id)!;
   runtime.restoreDistance=Math.min(runtime.total,entry.distances.get(layer.id)??0);
  }
  return entry.artwork;
 }
}
