import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {makeTrack,poseAt,rotate,inside,type Settings,type Shape} from './geometry';
import {makeMesh,toothPhase,checkToothFit} from './teeth';
const base:Settings={shape:'Circle',gear:'Circle',size:54,aspect:.65,outside:false,turns:9,detail:5,rounding:.22};
test('closed pitch curves have matching tooth spacing and integer counts',()=>{
 for(const shape of ['Circle','Oval','Square','Rectangle','Triangle','Rounded polygon','Star','Flower'] as Shape[]){
  const track=makeTrack({...base,shape});
  for(const outside of [false,true])for(const b of [54,35.1]){
   const mesh=makeMesh(track,54,b,outside);
   assert.ok(Math.abs(mesh.gear.perimeter/mesh.gearCount-mesh.pitch)<1e-8);
   assert.ok(Math.abs(track.length/mesh.trackCount-mesh.pitch)<1e-8);
   for(const profile of [mesh.fixed,mesh.moving]){
    assert.equal(profile.points.length,profile.count*18);
    assert.ok(profile.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
   }
  }
 }
});
test('tooth and gap phases stay opposed over multiple track and gear revolutions',()=>{
 const track=makeTrack(base);
 for(const outside of [false,true]){
  const mesh=makeMesh(track,54,35.1,outside);
  for(let i=0;i<100;i++)assert.ok(Math.abs(toothPhase(mesh,track.length*i/9,outside).sum+.5)<1e-10);
 }
});
test('circular teeth do not penetrate opposing material over a complete tooth engagement',()=>{
 const track=makeTrack(base);
 for(const outside of [false,true]){
  const mesh=makeMesh(track,54,54,outside);
  for(let step=0;step<=48;step++){
   const pose=poseAt(track,mesh.gear,step/48*mesh.pitch,outside);
   for(const point of mesh.moving.points){
    const q=rotate(point,pose.angle),p={x:pose.center.x+q.x,y:pose.center.y+q.y};
    assert.notEqual(inside(p,mesh.fixed.points),outside,`intersection outside=${outside}, step=${step}`);
   }
  }
 }
});

test('tooth clearance accepts curated presets and blocks a tight noncircular pair',()=>{
 for(const [shape,a,b,laps]of [['Circle',54,54,9],['Oval',36,23.4,8],['Square',24,24,12],['Flower',16,16,10]]as const){
  const track=makeTrack({...base,shape});const mesh=makeMesh(track,a,b,false,shape==='Flower'?10:18);
  assert.ok(checkToothFit(track,mesh,false,laps),shape);
 }
 const track=makeTrack({...base,shape:'Star'}),mesh=makeMesh(track,24,15.6,false);
 assert.equal(checkToothFit(track,mesh,false),false);
});
