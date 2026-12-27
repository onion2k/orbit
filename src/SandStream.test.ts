import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {Mesh} from 'three/webgpu';
import {SandStream} from './SandStream';
import {SandMaterial} from './SandMaterial';
import {sandHeight,sandShade,SAND_TINES} from './sandProfile';
const meshes=(stream:SandStream)=>stream.group.children as Mesh[];
test('rake marks cover the full width with continuous cross-stroke shading coordinates',()=>{
 const material=new SandMaterial('#d4c4a7',true),stream=new SandStream([{x:0,y:0},{x:10,y:0}],material,24);stream.sync(Infinity);
 const geometry=meshes(stream)[0].geometry,p=geometry.getAttribute('position'),across=geometry.getAttribute('sandAcross'),light=geometry.getAttribute('sandLight');
 assert.equal(p.getY(0),-12);assert.equal(p.getY(1),12);assert.equal(p.getZ(0),0);assert.equal(p.getZ(1),0);assert.equal(across.getX(0),0);assert.equal(across.getX(1),1);assert.equal(light.getX(0),light.getX(1));assert.equal(geometry.drawRange.count,6);assert.equal(meshes(stream)[0].castShadow,false);stream.dispose();material.dispose();
});
test('rake marks append bounded chunks that overlap at joins without replacing earlier buffers',()=>{
 const points=Array.from({length:2054},(_,i)=>({x:i,y:0})),material=new SandMaterial('#d4c4a7',true),stream=new SandStream(points,material,24);stream.sync(2000);
 const first=meshes(stream)[0].geometry,positions=first.getAttribute('position').array;assert.equal(stream.pending,53);stream.sync(Infinity);assert.equal(stream.pending,0);assert.equal(first.getAttribute('position').array,positions);assert.equal(meshes(stream).length,2);
 const second=meshes(stream)[1].geometry;assert.ok(first.getAttribute('position').getX(2047*4+2)>second.getAttribute('position').getX(0));assert.equal(first.getAttribute('position').getY(2047*4+2),second.getAttribute('position').getY(0));assert.equal(first.getAttribute('sandLight').getX(2047*4),second.getAttribute('sandLight').getX(0));assert.equal(meshes(stream).reduce((n,m)=>n+m.geometry.drawRange.count,0),(points.length-1)*6);stream.dispose();material.dispose();
});
test('rake relief changes through uniforms while retaining the sampled path and geometry',()=>{
 const points=[{x:0,y:0},{x:10,y:0}],material=new SandMaterial('#d4c4a7',true),stream=new SandStream(points,material,24);stream.sync(Infinity);const geometry=meshes(stream)[0].geometry,positions=geometry.getAttribute('position').array;
 material.setRelief(24,1.6);assert.equal(material.depth.value,1.6);assert.equal(material.rakeWidth.value,24);assert.equal(geometry.getAttribute('position').array,positions);assert.equal(stream.source,points);assert.equal(material.toneMapped,false);assert.ok(material.colorNode);stream.dispose();material.dispose();
});
test('the Clockwork rake profile has five valleys with level outer edges',()=>{
 assert.equal(SAND_TINES,5);assert.equal(sandHeight(0),0);assert.equal(sandHeight(1),0);let valleys=0;
 for(let i=1;i<1000;i++){const h=sandHeight(i/1000);if(h<sandHeight((i-1)/1000)&&h<sandHeight((i+1)/1000))valleys++;}assert.equal(valleys,5);
 for(let i=0;i<5;i++)assert.ok(sandHeight((i+.5)/5)<0);for(let i=1;i<5;i++)assert.ok(sandHeight(i/5)>0);
});
test('relief shading follows light direction and increases with depth',()=>{
 assert.equal(sandShade(0,.5,1,24),1);assert.equal(sandShade(1,.5,1,24),1);
 const difference=(depth:number)=>Math.abs(sandShade(.14,.5,depth,24)-sandShade(.14,-.5,depth,24));assert.ok(difference(1.4)>difference(.2));
 for(let i=0;i<=1000;i++){const value=sandShade(i/1000,.6,2,1);assert.ok(Number.isFinite(value)&&value>0&&value<1.3);}
});
