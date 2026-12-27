import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {repeatLaps,clearanceLaps,finishDistance,MAX_REVOLUTIONS} from './playback';
import {makeTrack,poseAt,penAt,type Shape} from './geometry';
import {makeMesh} from './teeth';
test('full cycle uses the reduced tooth ratio, including coprime pairs beyond 24 laps',()=>{
 assert.equal(repeatLaps(73,19),19);
 assert.equal(repeatLaps(120,48),2);
 assert.equal(repeatLaps(121,53),53);
 assert.equal(repeatLaps(100,20),1);
});
test('full cycles return each pen to its starting position on every path',()=>{
 for(const shape of ['Circle','Oval','Square','Rectangle','Triangle','Rounded polygon','Star','Flower']as Shape[]){
  const track=makeTrack({shape,gear:'Circle',size:54,aspect:.65,outside:false,turns:9,detail:5,rounding:.22});
  for(const outside of [false,true])for(const b of [54,35.1]){
   const mesh=makeMesh(track,54,b,outside),laps=repeatLaps(mesh.trackCount,mesh.gearCount);
   const a=penAt(poseAt(track,mesh.gear,0,outside),mesh.gear,{x:.7,y:.2});
   const z=penAt(poseAt(track,mesh.gear,track.length*laps,outside),mesh.gear,{x:.7,y:.2});
   assert.ok(Math.hypot(a.x-z.x,a.y-z.y)<1e-5,`${shape} outside=${outside} b=${b}`);
  }
 }
});
test('long durations screen only nonrepeating clearance states',()=>{
 assert.equal(clearanceLaps(121,53,true,MAX_REVOLUTIONS),1);
 assert.equal(clearanceLaps(121,53,false,MAX_REVOLUTIONS),53);
 assert.equal(clearanceLaps(121,53,false,3),3);
});
test('Finish bounds work per frame and reaches exactly the selected duration',()=>{
 let distance=0;const total=15_000;
 for(let i=0;i<100&&distance<total;i++){
  const next=finishDistance(distance,total,6);
  assert.ok(next-distance<=1000);
  assert.ok(next<=total);
  distance=next;
 }
 assert.equal(distance,total);
 assert.equal(finishDistance(total,total,2),total);
});
