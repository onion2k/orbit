import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {Mesh,MeshPhysicalNodeMaterial,Vector3,type Material} from 'three/webgpu';
import {LayerEngine} from './LayerEngine';
import {createLayer} from './layers';
import {CogMechanism} from './CogMechanism';
import {poseAt,rotate} from './geometry';
function make(outside=false){const engine=new LayerEngine(),layer=createLayer();layer.settings.outside=outside;engine.sync([layer]);const runtime=engine.runtimes.get(layer.id)!;return {engine,layer,runtime,cogs:new CogMechanism(runtime)};}
test('both fixed and moving cogs have tinted physical plastic, not washed-out white paint',()=>{
 const {engine,cogs}=make();const moving=cogs.gear.getObjectByName('moving-cog-body')as Mesh;
 for(const mesh of [cogs.fixed,moving]){
  const material=mesh.material as MeshPhysicalNodeMaterial;
  assert.ok(material.isMeshPhysicalNodeMaterial);assert.ok(material.transmission>.3&&material.transmission<1);
  assert.ok(material.clearcoat>.5);assert.ok(material.ior>1.4&&material.ior<1.6);
  assert.ok(material.attenuationColor.r!==material.attenuationColor.b);assert.ok(mesh.geometry.getAttribute('position').count>100);
 }
 cogs.dispose();engine.dispose();
});
test('the fixed internal cog has an open center while the external cog has a solid body',()=>{
 for(const outside of [false,true]){
  const {engine,cogs}=make(outside),positions=cogs.fixed.geometry.getAttribute('position'),normals=cogs.fixed.geometry.getAttribute('normal');let coversCenter=false;
  for(let i=0;i<positions.count;i+=3){
   if(normals.getZ(i)<.999||normals.getZ(i+1)<.999||normals.getZ(i+2)<.999)continue;
   const a={x:positions.getX(i),y:positions.getY(i)},b={x:positions.getX(i+1),y:positions.getY(i+1)},c={x:positions.getX(i+2),y:positions.getY(i+2)};
   const cross=(p:typeof a,q:typeof a)=>p.x*q.y-p.y*q.x;
   const signed=[cross(a,b),cross(b,c),cross(c,a)];
   if(signed.every(v=>v>=-1e-6)||signed.every(v=>v<=1e-6))coversCenter=true;
  }
  assert.equal(coversCenter,outside);cogs.dispose();engine.dispose();
 }
});
test('handles render after the plastic bodies in the same overlay pass',()=>{
 const {engine,cogs,runtime}=make();cogs.update(50,runtime.layer.pens,1,0);
 const moving=cogs.gear.getObjectByName('moving-cog-body')as Mesh;
 for(const handle of cogs.handles){const material=handle.material as Material;assert.equal(material.transparent,true);assert.equal(material.opacity,1);assert.equal(material.depthWrite,false);assert.ok(handle.renderOrder>moving.renderOrder);}
 assert.equal(cogs.penRims.length,runtime.layer.pens.length);cogs.dispose();engine.dispose();
});
test('mirrored GPU cog transforms keep the rolling contact point aligned',()=>{
 for(const outside of [false,true]){
  const {engine,cogs,runtime}=make(outside);
  for(const distance of [0,100,400,900]){
   const pose=poseAt(runtime.track,runtime.mesh.gear,distance,outside),local=rotate({x:pose.point.x-pose.center.x,y:pose.point.y-pose.center.y},-pose.angle);
   cogs.update(distance,runtime.layer.pens,1,0);cogs.group.updateMatrixWorld(true);
   const world=cogs.gear.localToWorld(new Vector3(local.x,-local.y,0));
   assert.ok(Math.hypot(world.x-pose.point.x,world.y+pose.point.y)<1e-7);
  }
  cogs.dispose();engine.dispose();
 }
});
