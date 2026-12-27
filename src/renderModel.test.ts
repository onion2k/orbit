import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {LayerEngine} from './LayerEngine';
import {createLayer,duplicateLayer} from './layers';
import {appearanceOf,layerHeights} from './appearance';
function ready(engine:LayerEngine){for(const runtime of engine.runtimes.values())runtime.clearance={state:'ready',fits:true,pitchFits:true};}
test('material changes retain sampled paths and per-layer progress',()=>{
 const engine=new LayerEngine(),a=createLayer(),b=createLayer(1,[a]);engine.sync([a,b]);ready(engine);engine.advance(.5,true,false,1);
 const before=engine.runtimes.get(a.id)!,paths=before.paths,distance=before.distance;
 const changed={...a,appearance:{...appearanceOf(a),kind:'sand' as const,grooveWidth:7,grooveDepth:1.2}};engine.sync([changed,b]);
 assert.equal(engine.runtimes.get(a.id)!.paths,paths);assert.equal(before.distance,distance);
 engine.sync([{...changed,settings:{...a.settings,size:70}},b]);
 assert.equal(engine.runtimes.get(a.id)!.distance,0);assert.ok(engine.runtimes.get(b.id)!.distance>0);engine.dispose();
});
test('duplicating a partial path produces independent sample arrays',()=>{
 const engine=new LayerEngine(),a=createLayer();engine.sync([a]);ready(engine);engine.advance(.5,true,false,1);
 const copy=duplicateLayer(a,[a]);engine.copy(a.id,copy);engine.sync([a,copy]);
 const source=engine.runtimes.get(a.id)!,duplicate=engine.runtimes.get(copy.id)!;
 assert.equal(source.distance,duplicate.distance);assert.deepEqual(source.paths,duplicate.paths);assert.notEqual(source.paths[0][0],duplicate.paths[0][0]);
 engine.restart(copy.id);assert.ok(source.paths[0].length>1);assert.equal(duplicate.paths[0].length,0);engine.dispose();
});
test('very long finishes reuse a complete cycle without unbounded geometry',()=>{
 const engine=new LayerEngine(),layer=createLayer();layer.settings.turns=10_000;engine.sync([layer]);ready(engine);
 for(let i=0;i<100&&!engine.allComplete();i++)engine.advance(0,false,true,1);
 const runtime=engine.runtimes.get(layer.id)!;assert.equal(runtime.distance,runtime.total);assert.ok(runtime.paths[0].length<25_000);assert.ok(runtime.paths[0].length>100);engine.dispose();
});
test('layer order determines physical height and hidden layers leave no gap',()=>{
 const a=createLayer(),b=createLayer(1,[a]);let heights=layerHeights([a,b]);assert.ok(heights.get(b.id)!>heights.get(a.id)!);
 heights=layerHeights([b,a]);assert.ok(heights.get(a.id)!>heights.get(b.id)!);
 assert.equal(layerHeights([{...a,visible:false},b]).get(b.id),layerHeights([b]).get(b.id));
 const copy=duplicateLayer(a,[a]);copy.appearance!.grooveWidth=9;assert.equal(a.appearance!.grooveWidth,6.4);
});
