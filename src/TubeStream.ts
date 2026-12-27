import {BufferGeometry,BufferAttribute,DynamicDrawUsage,Group,Mesh,SphereGeometry,type Material} from 'three/webgpu';
import {pathTangent,writeTubeRing} from './pathSampling';
import type {Point} from './geometry';
const SIDES=8,RINGS=1024;
type Chunk={geometry:BufferGeometry;mesh:Mesh;position:BufferAttribute;normal:BufferAttribute;rings:number;globalStart:number;dirtyStart:number;dirtyEnd:number};
export class TubeStream{
 readonly group=new Group();
 readonly source:Point[];
 private chunks:Chunk[]=[];
 private consumed=0;
 private capGeometry:SphereGeometry;
 private start:Mesh;
 private tip:Mesh;
 constructor(source:Point[],private material:Material,private radius:number,private verticalRadius:number,private shadows=true,private gradient=false){
  this.source=source;this.capGeometry=new SphereGeometry(1,8,6);this.start=new Mesh(this.capGeometry,material);this.tip=new Mesh(this.capGeometry,material);
  if(gradient){
   this.tip.geometry=this.capGeometry.clone();
   for(const cap of [this.start,this.tip]){
    cap.geometry.setAttribute('traceIndex',new BufferAttribute(new Float32Array(cap.geometry.getAttribute('position').count),1));
   }
  }
  for(const cap of [this.start,this.tip]){cap.scale.set(radius,radius,verticalRadius);cap.castShadow=this.shadows;cap.receiveShadow=this.shadows;cap.visible=false;this.group.add(cap);}
 }
 get pending(){return this.source.length-this.consumed;}
 private createChunk(start:number){
  const geometry=new BufferGeometry(),position=new BufferAttribute(new Float32Array(RINGS*SIDES*3),3).setUsage(DynamicDrawUsage),normal=new BufferAttribute(new Float32Array(RINGS*SIDES*3),3).setUsage(DynamicDrawUsage),indices=new Uint16Array((RINGS-1)*SIDES*6);
  for(let ring=0;ring<RINGS-1;ring++)for(let side=0;side<SIDES;side++){
   const a=ring*SIDES+side,b=(ring+1)*SIDES+side,c=(ring+1)*SIDES+(side+1)%SIDES,d=ring*SIDES+(side+1)%SIDES,offset=(ring*SIDES+side)*6;
   indices.set([a,c,b,a,d,c],offset);
  }
  if(this.gradient){
   // Use the global sample number so adjacent chunks share the same colour.
   const indices=new Float32Array(RINGS*SIDES);
   for(let i=0;i<RINGS;i++)indices.fill(start+i,i*SIDES,(i+1)*SIDES);
   geometry.setAttribute('traceIndex',new BufferAttribute(indices,1));
  }
  geometry.setAttribute('position',position);geometry.setAttribute('normal',normal);geometry.setIndex(new BufferAttribute(indices,1));geometry.setDrawRange(0,0);
  const mesh=new Mesh(geometry,this.material);mesh.frustumCulled=false;mesh.castShadow=this.shadows;mesh.receiveShadow=this.shadows;this.group.add(mesh);
  const chunk={geometry,mesh,position,normal,rings:0,globalStart:start,dirtyStart:Infinity,dirtyEnd:0};this.chunks.push(chunk);return chunk;
 }
 private ring(chunk:Chunk,local:number,global:number){
  writeTubeRing(chunk.position.array as Float32Array,chunk.normal.array as Float32Array,local*SIDES*3,this.source[global],pathTangent(this.source,global),this.radius,this.verticalRadius,SIDES);
  chunk.dirtyStart=Math.min(chunk.dirtyStart,local*SIDES*3);chunk.dirtyEnd=Math.max(chunk.dirtyEnd,(local+1)*SIDES*3);
 }
 sync(budget:number){
  if(!this.pending)return this.consumed;
  const end=Math.min(this.source.length,this.consumed+budget);
  // Updating the previous tail ring gives a continuous frame at chunk joins.
  if(this.consumed&&this.pending){for(const chunk of this.chunks.slice(-2)){const index=this.consumed-1-chunk.globalStart;if(index>=0&&index<chunk.rings)this.ring(chunk,index,this.consumed-1);}}
  while(this.consumed<end){
   let chunk=this.chunks[this.chunks.length-1];
   if(!chunk||chunk.rings===RINGS){chunk=this.createChunk(Math.max(0,this.consumed-1));if(this.consumed){this.ring(chunk,0,this.consumed-1);chunk.rings=1;}}
   this.ring(chunk,chunk.rings,this.consumed);chunk.rings++;this.consumed++;
  }
  for(const chunk of this.chunks)if(chunk.dirtyStart!==Infinity){
   for(const attribute of [chunk.position,chunk.normal]){attribute.addUpdateRange(chunk.dirtyStart,chunk.dirtyEnd-chunk.dirtyStart);attribute.needsUpdate=true;}
   chunk.geometry.setDrawRange(0,Math.max(0,chunk.rings-1)*SIDES*6);chunk.dirtyStart=Infinity;chunk.dirtyEnd=0;
  }
  if(this.gradient&&this.consumed){
   const index=this.tip.geometry.getAttribute('traceIndex');
   index.array.fill(this.consumed-1);index.needsUpdate=true;
  }
  if(this.consumed){const first=this.source[0],last=this.source[this.consumed-1];this.start.position.set(first.x,-first.y,0);this.tip.position.set(last.x,-last.y,0);this.start.visible=this.tip.visible=true;}
  return end;
 }
 dispose(){for(const chunk of this.chunks)chunk.geometry.dispose();if(this.gradient)this.tip.geometry.dispose();this.capGeometry.dispose();this.group.clear();this.chunks=[];}
}
