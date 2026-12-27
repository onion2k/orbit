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

test('gradient sample indices follow the tip and stay continuous at chunk boundaries',()=>{
 const points=Array.from({length:1030},(_,x)=>({x,y:0}));
 const material=new MeshBasicNodeMaterial(),stream=new TubeStream(points,material,1,1,false,true);
 stream.sync(800);
 const index=(child:number,vertex=0)=>(stream.group.children[child] as Mesh).geometry.getAttribute('traceIndex').getX(vertex);
 assert.equal(index(1),799);
 stream.sync(800);
 assert.equal(index(0),0);
 assert.equal(index(1),1029);
 assert.equal(index(2,1024*8-1),1023);
 assert.equal(index(3),1023);
 assert.equal(index(3,8),1024);
 stream.dispose();material.dispose();
});
