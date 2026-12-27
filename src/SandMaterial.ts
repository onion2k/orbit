import {Color,DataTexture,RepeatWrapping,LinearMipmapLinearFilter,LinearFilter,MeshBasicNodeMaterial} from 'three/webgpu';
import {attribute,texture,positionWorld,uniform,mix,float,cos,pow,min,max,sqrt,smoothstep,fwidth,Fn} from 'three/tsl';
import {SAND_TINES} from './sandProfile';
let grain:DataTexture|null=null;
function sandTexture(){
 if(grain)return grain;
 const size=256,data=new Uint8Array(size*size*4);let seed=74193;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},noise=new Float32Array(size*size),ease=(x:number)=>x*x*(3-2*x);
 for(const [cells,weight]of [[4,.6],[8,.25],[16,.1],[32,.05]]){
  const grid=Float32Array.from({length:cells*cells},random),step=size/cells,at=(x:number,y:number)=>grid[(y%cells)*cells+(x%cells)];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=x/step,v=y/step,ix=Math.floor(u),iy=Math.floor(v),fx=ease(u-ix),fy=ease(v-iy),a=at(ix,iy)*(1-fx)+at(ix+1,iy)*fx,b=at(ix,iy+1)*(1-fx)+at(ix+1,iy+1)*fx;noise[y*size+x]+=weight*(a*(1-fy)+b*fy);}
 }
 for(let i=0;i<size*size;i++){const offset=i*4;data[offset]=Math.round(random()*255);data[offset+1]=Math.round(noise[i]*255);data[offset+2]=128;data[offset+3]=255;}
 grain=new DataTexture(data,size,size);grain.wrapS=grain.wrapT=RepeatWrapping;grain.generateMipmaps=true;grain.minFilter=LinearMipmapLinearFilter;grain.magFilter=LinearFilter;grain.needsUpdate=true;return grain;
}
const height=Fn(([raw]:any[])=>{
 const v=raw.clamp(0,1),edge=min(1,min(v,float(1).sub(v)).mul(1.6*SAND_TINES)),heaped=pow(max(0,cos(v.mul(Math.PI*2*SAND_TINES)).mul(.5).add(.5)),.75);
 return edge.mul(heaped.mul(.62).sub(.36));
});
export class SandMaterial extends MeshBasicNodeMaterial{
 readonly sandColor=uniform(new Color());readonly depth=uniform(.8);readonly rakeWidth=uniform(24);
 constructor(color:string,groove=false){
  super({toneMapped:false});this.sandColor.value.set(color);
  const fine=texture(sandTexture(),positionWorld.xy.div(128)).r,clouds=texture(sandTexture(),positionWorld.xy.div(1024)).g,grainColor=mix(.965,1.035,fine).mul(mix(.91,1.06,clouds));
  if(groove){
   const v=attribute('sandAcross','float'),light=attribute('sandLight','float'),h=height(v),slope=height(v.add(.002)).sub(height(v.sub(.002))).div(.004).mul(.055).mul(this.depth.div(.8)).mul(float(24).div(this.rakeWidth));
   const diffuse=max(0,float(.7).sub(slope.mul(light)).div(sqrt(float(1).add(slope.mul(slope))))),cavity=max(.18,float(1).add(min(0,h).mul(1.4).mul(this.depth.div(.8))));
   const fade=smoothstep(0,.08,min(v,float(1).sub(v))),detail=float(1).div(float(1).add(pow(fwidth(v).mul(SAND_TINES*1.5),2))),shade=mix(1,diffuse.mul(.643).add(.55).mul(cavity),fade.mul(detail));
   this.colorNode=this.sandColor.mul(grainColor).mul(shade);
  }else this.colorNode=this.sandColor.mul(grainColor);
 }
 setColor(color:string){this.sandColor.value.set(color);}
 setRelief(width:number,depth:number){this.rakeWidth.value=width;this.depth.value=depth;}
}
