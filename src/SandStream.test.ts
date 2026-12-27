import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {Mesh} from 'three/webgpu';
import {SandStream} from './SandStream';
import {SandMaterial} from './SandMaterial';
const meshes=(stream:SandStream)=>stream.group.children as Mesh[];
test('sand paths form a recessed channel with raised banks and seamless surface edges',()=>{
 const material=new SandMaterial('#d8c39b',true),stream=new SandStream([{x:0,y:0},{x:10,y:0}],material,8,1);stream.sync(Infinity);
 const geometry=meshes(stream)[0].geometry,p=geometry.getAttribute('position'),shade=geometry.getAttribute('sandShade');
 assert.equal(p.getY(0),-4);assert.equal(p.getY(8),4);assert.equal(p.getZ(0),0);assert.equal(p.getZ(8),0);assert.ok(p.getZ(4)<0);assert.ok(p.getZ(2)>0);assert.ok(p.getZ(6)>0);assert.equal(shade.getX(0),1);assert.equal(shade.getX(8),1);assert.ok(shade.getX(4)<.6);
 assert.equal(geometry.drawRange.count,48);assert.equal(meshes(stream)[0].castShadow,false);stream.dispose();material.dispose();
});
test('sand appends bounded chunks without cracks or replacing earlier buffers',()=>{
 const points=Array.from({length:1030},(_,i)=>({x:i,y:Math.sin(i/20)})),material=new SandMaterial('#d8c39b',true),stream=new SandStream(points,material,6.4,.8);stream.sync(1000);
 const first=meshes(stream)[0].geometry,positions=first.getAttribute('position').array;assert.equal(stream.pending,30);stream.sync(1000);assert.equal(stream.pending,0);assert.equal(first.getAttribute('position').array,positions);assert.equal(meshes(stream).length,2);
 const second=meshes(stream)[1].geometry;
 assert.deepEqual(positions.slice(1023*9*3,1024*9*3),second.getAttribute('position').array.slice(0,9*3));assert.deepEqual(first.getAttribute('sandShade').array.slice(1023*9,1024*9),second.getAttribute('sandShade').array.slice(0,9));
 assert.equal(meshes(stream).reduce((n,m)=>n+m.geometry.drawRange.count,0),(points.length-1)*8*6);stream.dispose();material.dispose();
});
test('depth changes channel relief and shading without changing the source path',()=>{
 const points=[{x:0,y:0},{x:10,y:0}],material=new SandMaterial('#d8c39b',true),shallow=new SandStream(points,material,6,.2),deep=new SandStream(points,material,6,1.6);shallow.sync(Infinity);deep.sync(Infinity);
 const a=meshes(shallow)[0].geometry,b=meshes(deep)[0].geometry;
 assert.ok(b.getAttribute('position').getZ(4)<a.getAttribute('position').getZ(4));assert.ok(b.getAttribute('sandShade').getX(4)<a.getAttribute('sandShade').getX(4));assert.equal(shallow.source,points);assert.equal(deep.source,points);assert.equal(material.toneMapped,false);assert.ok(material.colorNode);
 material.setColor('#bfa77b');assert.equal(material.sandColor.value.getHexString(),'bfa77b');shallow.dispose();deep.dispose();material.dispose();
});
