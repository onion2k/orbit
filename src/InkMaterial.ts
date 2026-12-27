import {Color,MeshBasicNodeMaterial} from 'three/webgpu';
import {positionLocal,normalLocal,modelScale,vec3,uniform,attribute,mix} from 'three/tsl';
import {INK_RADIUS,inkRadius} from './renderQuality';

export class InkMaterial extends MeshBasicNodeMaterial{
 readonly extraRadius=uniform(0);
 private readonly stops=Array.from({length:6},()=>uniform(new Color()));
 private readonly scale=uniform(0);
 constructor(color:string,gradient=false){
  super({color,toneMapped:false});
  if(gradient){
   const t=attribute('traceIndex','float').mul(this.scale);
   let ink=this.stops[0].rgb;
   for(let i=1;i<6;i++)ink=mix(ink,this.stops[i].rgb,t.sub(i-1).clamp(0,1));
   this.colorNode=ink;
  }
  // Enlarge only the cross-section in the vertex shader. Sampled paths and
  // GPU buffers stay intact while zooming. Divide by object scale so the
  // endpoint caps and the tube chunks get the same world-space expansion.
  this.positionNode=positionLocal.add(vec3(normalLocal.xy.mul(this.extraRadius).div(modelScale.xy),0));
 }
 setInk(color:string,extra:string[]|undefined,samples:number){
  if(!extra){this.color.set(color);return;}
  this.scale.value=extra.length/Math.max(1,samples);
  this.stops[0].value.set(color);
  for(let i=1;i<6;i++)this.stops[i].value.set(extra[Math.min(i,extra.length)-1]);
 }
 setPixelScale(unitsPerPixel:number){this.extraRadius.value=inkRadius(unitsPerPixel)-INK_RADIUS;}
}
