import {Group,Mesh,MeshBasicNodeMaterial,MeshPhysicalNodeMaterial,Shape,Path,Vector2,ExtrudeGeometry,SphereGeometry,TorusGeometry,type Material,type Object3D,type BufferGeometry} from 'three/webgpu';
import {TubeStream} from './TubeStream';
import {trackAt,poseAt,penAt,type Point} from './geometry';
import type {Runtime} from './LayerEngine';
import {inkAt,type Pen} from './layers';
const DEPTH=2.2;
function contour(points:Point[]){return points.map(p=>new Vector2(p.x,-p.y));}
function material(color:string,opacity=1){
 // Keep the whole editing overlay in one transparent pass. Otherwise Three.js
 // draws opaque handles before the transparent cog body, washing them out.
 return new MeshBasicNodeMaterial({color,opacity,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
}
function plastic(color:string,attenuation:string){
 return new MeshPhysicalNodeMaterial({color,metalness:0,roughness:.2,transmission:.58,thickness:DEPTH,ior:1.47,attenuationColor:attenuation,attenuationDistance:2.5,clearcoat:.85,clearcoatRoughness:.14,transparent:true,opacity:.92,depthTest:false,depthWrite:false});
}
function body(shape:Shape,color:string,attenuation:string,order:number,pitch:number){
 const result=new Mesh(new ExtrudeGeometry(shape,{depth:DEPTH,bevelEnabled:true,bevelThickness:.25,bevelSize:Math.min(.22,pitch*.015),bevelSegments:2}),plastic(color,attenuation));result.renderOrder=order;return result;
}
function border(points:Point[],color:string,order:number){
 const closed=[...points,points[0]],stream=new TubeStream(closed,material(color),.85,.12);stream.sync(Infinity);
 stream.group.position.z=DEPTH+.2;stream.group.traverse(object=>{object.renderOrder=order;const mesh=object as Mesh;mesh.castShadow=false;mesh.receiveShadow=false;});return stream.group;
}
function fixedShape(runtime:Runtime){
 const {mesh,track,layer}=runtime;if(layer.settings.outside)return {shape:new Shape(contour(mesh.fixed.points)),rim:null};
 const count=Math.min(2048,track.points.length),margin=14+mesh.depth*1.5,rim:Point[]=[];
 for(let i=0;i<count;i++){const {point,tangent}=trackAt(track,i/count*track.length);rim.push({x:point.x+tangent.y*margin,y:point.y-tangent.x*margin});}
 const shape=new Shape(contour(rim));shape.holes.push(new Path(contour(mesh.fixed.points)));return {shape,rim};
}
export class CogMechanism{
 readonly group=new Group();readonly gear=new Group();readonly fixed:Mesh;
 readonly handles:Mesh[]=[];readonly arms:Mesh[]=[];readonly penRims:Mesh[]=[];
 readonly penCount:number;
 private center:Mesh;
 constructor(readonly runtime:Runtime){
  this.group.name='editing-mechanism';this.gear.name='moving-cog';this.penCount=runtime.layer.pens.length;
  const fixed=fixedShape(runtime);this.fixed=body(fixed.shape,'#8ab7c9','#3b8eb0',10000,runtime.mesh.pitch);this.fixed.name='fixed-cog';this.group.add(this.fixed);
  this.group.add(border(runtime.mesh.fixed.points,'#356b80',10001));if(fixed.rim)this.group.add(border(fixed.rim,'#4c7a8a',10001));
  const moving=body(new Shape(contour(runtime.mesh.moving.points)),'#edbe5d','#cc8b21',10002,runtime.mesh.pitch);moving.name='moving-cog-body';this.gear.add(moving,border(runtime.mesh.moving.points,'#98661f',10003));this.group.add(this.gear);
  this.center=new Mesh(new SphereGeometry(1,12,8),material('#98661f'));this.center.renderOrder=10005;this.group.add(this.center);
  const hub=new Mesh(new TorusGeometry(Math.max(2,runtime.mesh.gear.b*.12),.5,6,32),plastic('#e4b34d','#cc8b21'));hub.position.z=DEPTH+.3;hub.renderOrder=10003;hub.name='moulded-hub';this.gear.add(hub);
  for(const pen of runtime.layer.pens){
   const rim=new Mesh(new TorusGeometry(1,.1,6,24),plastic('#efc677','#cc8b21'));rim.renderOrder=10005;rim.name='moulded-pen-rim';this.penRims.push(rim);this.group.add(rim);
   const arm=new Mesh(new SphereGeometry(1,8,6),material(pen.color,.85));arm.renderOrder=10004;arm.name='pen-arm';this.arms.push(arm);this.group.add(arm);
   const handle=new Mesh(new SphereGeometry(1,16,10),material(pen.color));handle.renderOrder=10006;handle.name='pen-handle';this.handles.push(handle);this.group.add(handle);
  }
 }
 update(distance:number,pens:Pen[],unitsPerPixel:number,activePen:number){
  const r=this.runtime,pose=poseAt(r.track,r.mesh.gear,distance,r.layer.settings.outside);this.gear.position.set(pose.center.x,-pose.center.y,0);this.gear.rotation.z=-pose.angle;
  this.center.position.set(pose.center.x,-pose.center.y,3);this.center.scale.setScalar(unitsPerPixel*2.5);
  pens.forEach((pen,i)=>{
   const ink=inkAt(pen,distance/Math.min(r.total,r.cycleDistance));
   const p=penAt(pose,r.mesh.gear,pen),dx=p.x-pose.center.x,dy=-(p.y-pose.center.y),length=Math.hypot(dx,dy),arm=this.arms[i];
   arm.position.set((pose.center.x+p.x)/2,-(pose.center.y+p.y)/2,2.8);arm.scale.set(Math.max(unitsPerPixel,length/2),unitsPerPixel*.8,.12);arm.rotation.z=Math.atan2(dy,dx);(arm.material as MeshBasicNodeMaterial).color.set(ink);
   const rim=this.penRims[i];rim.position.set(p.x,-p.y,DEPTH+.4);rim.scale.setScalar(Math.min(r.mesh.gear.b*.3,unitsPerPixel*7));
   const handle=this.handles[i];handle.position.set(p.x,-p.y,3);handle.scale.setScalar(unitsPerPixel*(i===activePen?5.5:4.5));(handle.material as MeshBasicNodeMaterial).color.set(ink);
  });
 }
 dispose(){
  const geometries=new Set<BufferGeometry>(),materials=new Set<Material>();
  this.group.traverse((object:Object3D)=>{const mesh=object as Mesh;if(mesh.geometry)geometries.add(mesh.geometry);if(mesh.material)for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])materials.add(m);});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.group.clear();
 }
}
