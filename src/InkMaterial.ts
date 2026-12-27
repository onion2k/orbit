import {MeshBasicNodeMaterial} from 'three/webgpu';
import {positionLocal,normalLocal,modelScale,vec3,uniform} from 'three/tsl';
import {INK_RADIUS,inkRadius} from './renderQuality';

export class InkMaterial extends MeshBasicNodeMaterial{
 readonly extraRadius=uniform(0);
 constructor(color:string){
  super({color,toneMapped:false});
  // Enlarge only the cross-section in the vertex shader. Sampled paths and
  // GPU buffers stay intact while zooming. Divide by object scale so the
  // endpoint caps and the tube chunks get the same world-space expansion.
  this.positionNode=positionLocal.add(vec3(normalLocal.xy.mul(this.extraRadius).div(modelScale.xy),0));
 }
 setPixelScale(unitsPerPixel:number){this.extraRadius.value=inkRadius(unitsPerPixel)-INK_RADIUS;}
}
