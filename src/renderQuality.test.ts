import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {Mesh} from 'three/webgpu';
import {displayPixelRatio,inkRadius,INK_RADIUS,MIN_INK_PIXELS,MAX_DISPLAY_PIXELS} from './renderQuality';
import {InkMaterial} from './InkMaterial';
import {TubeStream} from './TubeStream';

test('phone rendering uses native 3x and 4x density instead of a 2x cap',()=>{
 assert.equal(displayPixelRatio(368,579,3),3);assert.equal(displayPixelRatio(368,579,4),4);assert.equal(displayPixelRatio(800,700,2),2);assert.equal(displayPixelRatio(368,579,2.625),2.625);
});
test('display buffers stay within the pixel budget and reject invalid device densities',()=>{
 for(const [w,h,dpr]of [[4000,2400,3],[2000,1200,4],[368,579,8]]){const ratio=displayPixelRatio(w,h,dpr);assert.ok(w*h*ratio*ratio<=MAX_DISPLAY_PIXELS+.01);assert.ok(ratio<=4);}
 for(const dpr of [0,-1,NaN,Infinity])assert.equal(displayPixelRatio(368,579,dpr),1);
});
test('ink preserves authored width when zoomed in and stays legible when zoomed out',()=>{
 assert.equal(inkRadius(.5),INK_RADIUS);assert.equal(inkRadius(0),INK_RADIUS);
 for(const scale of [1,2,10,100])assert.ok(inkRadius(scale)*2/scale>=MIN_INK_PIXELS);
});
test('ink adjusts stroke coverage without rebuilding or changing sampled geometry',()=>{
 const material=new InkMaterial('#b75b46'),points=[{x:0,y:0},{x:10,y:5},{x:20,y:0}],stream=new TubeStream(points,material,INK_RADIUS,.025,false);stream.sync(Infinity);
 const mesh=stream.group.children.find(o=>o instanceof Mesh&&o.geometry.type==='BufferGeometry') as Mesh,position=mesh.geometry.getAttribute('position'),original=position.array.slice();
 material.setPixelScale(2);assert.ok(material.extraRadius.value>0);assert.equal(mesh.geometry.getAttribute('position'),position);assert.deepEqual(position.array,original);assert.deepEqual(stream.source,points);
 material.setPixelScale(.5);assert.equal(material.extraRadius.value,0);assert.equal(material.toneMapped,false);assert.equal(material.color.getHexString(),'b75b46');assert.ok(material.positionNode);
 assert.ok(stream.group.children.every(o=>!o.castShadow&&!o.receiveShadow));stream.dispose();material.dispose();
});
