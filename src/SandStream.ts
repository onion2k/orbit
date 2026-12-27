import {BufferGeometry,BufferAttribute,DynamicDrawUsage,Group,Mesh,type Material} from 'three/webgpu';
import type {Point} from './geometry';
// As in Clockwork, each rake mark is a flat, slightly overlapping rectangle.
// The material supplies five furrows; later marks level the older surface.
const MARKS=2048,VERTICES=4;
type Chunk={geometry:BufferGeometry;position:BufferAttribute;across:BufferAttribute;light:BufferAttribute;marks:number;dirtyStart:number;dirtyEnd:number};
export class SandStream{
 readonly group=new Group();private chunks:Chunk[]=[];private consumed=0;
 constructor(readonly source:Point[],private material:Material,private width:number){}
 get pending(){return Math.max(0,this.source.length-1-this.consumed);}
 private createChunk(){
  const geometry=new BufferGeometry(),position=new BufferAttribute(new Float32Array(MARKS*VERTICES*3),3).setUsage(DynamicDrawUsage),across=new BufferAttribute(new Float32Array(MARKS*VERTICES),1),light=new BufferAttribute(new Float32Array(MARKS*VERTICES),1).setUsage(DynamicDrawUsage),indices=new Uint16Array(MARKS*6);
  for(let i=0;i<MARKS;i++){const a=i*4;across.setX(a,0);across.setX(a+1,1);across.setX(a+2,0);across.setX(a+3,1);indices.set([a,a+2,a+3,a,a+3,a+1],i*6);}
  geometry.setAttribute('position',position);geometry.setAttribute('sandAcross',across);geometry.setAttribute('sandLight',light);geometry.setIndex(new BufferAttribute(indices,1));geometry.setDrawRange(0,0);
  const mesh=new Mesh(geometry,this.material);mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;this.group.add(mesh);
  const chunk={geometry,position,across,light,marks:0,dirtyStart:Infinity,dirtyEnd:0};this.chunks.push(chunk);return chunk;
 }
 private mark(chunk:Chunk,local:number,global:number){
  const a=this.source[global],b=this.source[global+1],dx=b.x-a.x,dy=a.y-b.y,length=Math.hypot(dx,dy),tx=length>1e-8?dx/length:1,ty=length>1e-8?dy/length:0,nx=-ty,ny=tx,pad=Math.min(this.width*.05,length*.5);
  for(let i=0;i<VERTICES;i++){
   const atEnd=i>=2,offset=(i%2?1:-1)*this.width/2,extension=atEnd?pad:-pad,p=atEnd?b:a;
   chunk.position.setXYZ(local*VERTICES+i,p.x+tx*extension+nx*offset,-p.y+ty*extension+ny*offset,0);chunk.light.setX(local*VERTICES+i,nx*-.52+ny*.5);
  }
  chunk.dirtyStart=Math.min(chunk.dirtyStart,local);chunk.dirtyEnd=Math.max(chunk.dirtyEnd,local+1);
 }
 sync(budget:number){
  const end=Math.min(Math.max(0,this.source.length-1),this.consumed+budget);
  while(this.consumed<end){let chunk=this.chunks.at(-1);if(!chunk||chunk.marks===MARKS)chunk=this.createChunk();this.mark(chunk,chunk.marks,this.consumed);chunk.marks++;this.consumed++;}
  for(const chunk of this.chunks)if(chunk.dirtyStart!==Infinity){
   chunk.position.addUpdateRange(chunk.dirtyStart*VERTICES*3,(chunk.dirtyEnd-chunk.dirtyStart)*VERTICES*3);chunk.light.addUpdateRange(chunk.dirtyStart*VERTICES,(chunk.dirtyEnd-chunk.dirtyStart)*VERTICES);chunk.position.needsUpdate=chunk.light.needsUpdate=true;chunk.geometry.setDrawRange(0,chunk.marks*6);chunk.dirtyStart=Infinity;chunk.dirtyEnd=0;
  }
  return end;
 }
 dispose(){for(const chunk of this.chunks)chunk.geometry.dispose();this.group.clear();this.chunks=[];}
}
