import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {sampleDistances,pathSampleStep,MAX_PATH_POINTS,pathTangent,writeTubeRing} from './pathSampling';
test('incremental sampling is independent of animation-frame boundaries',()=>{
 const whole=sampleDistances(0,10,1.25,10),chunked:number[]=[];let previous=0;
 for(const target of [.2,1.6,2.1,4.8,7.2,10]){const points=sampleDistances(previous,target,1.25,10);chunked.push(...points);if(points.length)previous=points[points.length-1];}
 assert.deepEqual(chunked,whole);assert.deepEqual(sampleDistances(10,10,1.25,10),[]);
});
test('sampling includes a non-grid endpoint and bounds long-cycle storage',()=>{
 assert.deepEqual(sampleDistances(5,6.1,1.25,6.1),[6.1]);
 const length=20_000_000,step=pathSampleStep(length),samples=sampleDistances(0,length,step,length);
 assert.ok(samples.length<MAX_PATH_POINTS);assert.equal(samples.at(-1),length);
});
test('tube rings have the requested radius and unit normals, including stationary points',()=>{
 const points=[{x:0,y:0},{x:0,y:0},{x:4,y:0}],positions=new Float32Array(24),normals=new Float32Array(24);
 for(let i=0;i<points.length;i++){
  const tangent=pathTangent(points,i);assert.ok(Number.isFinite(tangent.x)&&Number.isFinite(tangent.y));
  writeTubeRing(positions,normals,0,points[i],tangent,3,3,8);
  for(let j=0;j<8;j++){const index=j*3;assert.ok(Math.abs(Math.hypot(positions[index]-points[i].x,positions[index+1]+points[i].y,positions[index+2])-3)<1e-6);assert.ok(Math.abs(Math.hypot(...normals.slice(index,index+3))-1)<1e-6);}
 }
});
