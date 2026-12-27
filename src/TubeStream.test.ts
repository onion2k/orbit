import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {MeshBasicNodeMaterial,Mesh} from 'three/webgpu';
import {TubeStream} from './TubeStream';
test('incremental tube chunks share boundary rings and retain earlier buffer allocations',()=>{
 const points=Array.from({length:1030},(_,i)=>({x:i,y:Math.sin(i/20)})),material=new MeshBasicNodeMaterial(),stream=new TubeStream(points,material,2,2);
 stream.sync(1000);assert.equal(stream.pending,30);
 const first=stream.group.children.filter(o=>o instanceof Mesh&&o.geometry.type==='BufferGeometry')[0]as Mesh;
 const array=first.geometry.getAttribute('position').array;
 stream.sync(1000);assert.equal(stream.pending,0);assert.equal(first.geometry.getAttribute('position').array,array);
 const meshes=stream.group.children.filter(o=>o instanceof Mesh&&o.geometry.type==='BufferGeometry')as Mesh[];
 assert.equal(meshes.length,2);assert.equal(meshes.reduce((n,m)=>n+m.geometry.drawRange.count,0),(points.length-1)*8*6);
 const lastRing=meshes[0].geometry.getAttribute('position').array.slice(1023*8*3,1024*8*3),firstRing=meshes[1].geometry.getAttribute('position').array.slice(0,8*3);
 assert.deepEqual(lastRing,firstRing);stream.dispose();material.dispose();
});
