import {Color,DataTexture,RepeatWrapping,LinearMipmapLinearFilter,LinearFilter,MeshBasicNodeMaterial} from 'three/webgpu';
import {attribute,texture,positionWorld,uniform,mix} from 'three/tsl';
let grain:DataTexture|null=null;
function sandTexture(){
 if(grain)return grain;
 const size=256,data=new Uint8Array(size*size*4);let seed=74193;
 for(let i=0;i<size*size;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const value=Math.round(32+(seed>>>24)*.875),offset=i*4;
  data[offset]=data[offset+1]=data[offset+2]=value;data[offset+3]=255;
 }
 grain=new DataTexture(data,size,size);grain.wrapS=grain.wrapT=RepeatWrapping;grain.generateMipmaps=true;grain.minFilter=LinearMipmapLinearFilter;grain.magFilter=LinearFilter;grain.needsUpdate=true;return grain;
}
export class SandMaterial extends MeshBasicNodeMaterial{
 readonly sandColor=uniform(new Color());
 constructor(color:string,groove=false){
  super({toneMapped:false});this.sandColor.value.set(color);
  const grains=texture(sandTexture(),positionWorld.xy.div(192)).r;
  const shade=groove?attribute('sandShade','float'):uniform(1);
  this.colorNode=this.sandColor.mul(mix(.78,1.22,grains)).mul(shade);
 }
 setColor(color:string){this.sandColor.value.set(color);}
}
