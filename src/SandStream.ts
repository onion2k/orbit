import {BufferGeometry,BufferAttribute,DynamicDrawUsage,Group,Mesh,type Material} from 'three/webgpu';
import {pathTangent} from './pathSampling';
import type {Point} from './geometry';
// A concave channel with two small banks of displaced sand, not a tube.
const PROFILE=[[-1,0,1],[-.83,.16,1.05],[-.66,.27,1.14],[-.38,-.22,.72],[0,-.65,.45],[.38,-.22,.78],[.66,.27,1.1],[.83,.16,1.04],[1,0,1]];
const SIDES=PROFILE.length,RINGS=1024;
type Chunk={geometry:BufferGeometry;position:BufferAttribute;shade:BufferAttribute;rings:number;globalStart:number;dirtyStart:number;dirtyEnd:number};
export class SandStream{
 readonly group=new Group();private chunks:Chunk[]=[];private consumed=0;
 constructor(readonly source:Point[],private material:Material,private width:number,private depth:number){}
 get pending(){return this.source.length-this.consumed;}
 private createChunk(start:number){
  const geometry=new BufferGeometry(),position=new BufferAttribute(new Float32Array(RINGS*SIDES*3),3).setUsage(DynamicDrawUsage),shade=new BufferAttribute(new Float32Array(RINGS*SIDES),1).setUsage(DynamicDrawUsage),indices=new Uint16Array((RINGS-1)*(SIDES-1)*6);
  for(let ring=0;ring<RINGS-1;ring++)for(let side=0;side<SIDES-1;side++){const a=ring*SIDES+side,b=(ring+1)*SIDES+side;indices.set([a,b,b+1,a,b+1,a+1],(ring*(SIDES-1)+side)*6);}
  geometry.setAttribute('position',position);geometry.setAttribute('sandShade',shade);geometry.setIndex(new BufferAttribute(indices,1));geometry.setDrawRange(0,0);
  const mesh=new Mesh(geometry,this.material);mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;this.group.add(mesh);
  const chunk={geometry,position,shade,rings:0,globalStart:start,dirtyStart:Infinity,dirtyEnd:0};this.chunks.push(chunk);return chunk;
 }
 private ring(chunk:Chunk,local:number,global:number){
  const p=this.source[global],t=pathTangent(this.source,global),nx=-t.y,ny=t.x;
  for(let i=0;i<SIDES;i++){
   const [offset,height,shade]=PROFILE[i];
   chunk.position.setXYZ(local*SIDES+i,p.x+nx*offset*this.width/2,-p.y+ny*offset*this.width/2,height*this.depth);
   const bank=i===0||i===SIDES-1?0:Math.sin(offset*Math.PI)*.09*(nx*.7-ny*.7);
   chunk.shade.setX(local*SIDES+i,1+(shade+bank-1)*Math.min(1.6,Math.max(.25,this.depth/.8)));
  }
  chunk.dirtyStart=Math.min(chunk.dirtyStart,local);chunk.dirtyEnd=Math.max(chunk.dirtyEnd,local+1);
 }
 sync(budget:number){
  const end=Math.min(this.source.length,this.consumed+budget);
  if(this.consumed&&this.pending)for(const chunk of this.chunks.slice(-2)){const index=this.consumed-1-chunk.globalStart;if(index>=0&&index<chunk.rings)this.ring(chunk,index,this.consumed-1);}
  while(this.consumed<end){let chunk=this.chunks.at(-1);if(!chunk||chunk.rings===RINGS){chunk=this.createChunk(Math.max(0,this.consumed-1));if(this.consumed){this.ring(chunk,0,this.consumed-1);chunk.rings=1;}}this.ring(chunk,chunk.rings,this.consumed);chunk.rings++;this.consumed++;}
  for(const chunk of this.chunks)if(chunk.dirtyStart!==Infinity){
   chunk.position.addUpdateRange(chunk.dirtyStart*SIDES*3,(chunk.dirtyEnd-chunk.dirtyStart)*SIDES*3);chunk.shade.addUpdateRange(chunk.dirtyStart*SIDES,(chunk.dirtyEnd-chunk.dirtyStart)*SIDES);chunk.position.needsUpdate=chunk.shade.needsUpdate=true;chunk.geometry.setDrawRange(0,Math.max(0,chunk.rings-1)*(SIDES-1)*6);chunk.dirtyStart=Infinity;chunk.dirtyEnd=0;
  }
  return end;
 }
 dispose(){for(const chunk of this.chunks)chunk.geometry.dispose();this.group.clear();this.chunks=[];}
}
