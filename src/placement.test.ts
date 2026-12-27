import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createLayer,createBlankLayer,duplicateLayer,layerEditKind} from './layers';
import {LayerEngine} from './LayerEngine';
import {appearanceOf} from './appearance';
import {snapPoint,fitViewport,zoomViewport,pinchViewport,gridSegments,positionOf,initialGrid} from './placement';
function ready(engine:LayerEngine){for(const runtime of engine.runtimes.values())runtime.clearance={state:'ready',fits:true,pitchFits:true};}
test('ink is the initial style and the fallback for legacy layer data',()=>{
 const layer=createLayer();assert.equal(appearanceOf(layer).kind,'ink');assert.equal(appearanceOf({...layer,appearance:undefined}).kind,'ink');
});
test('blank layers stay empty during global playback and Finish until explicitly started',()=>{
 const engine=new LayerEngine(),layer=createBlankLayer();engine.sync([layer]);ready(engine);
 engine.advance(1,true,false,64);engine.advance(1,false,true,64);
 let runtime=engine.runtimes.get(layer.id)!;assert.equal(runtime.distance,0);assert.ok(runtime.paths.every(path=>path.length===0));assert.equal(engine.hasWork(),false);
 engine.sync([{...layer,started:true}]);engine.advance(.5,true,false,1);runtime=engine.runtimes.get(layer.id)!;assert.ok(runtime.distance>0);assert.ok(runtime.paths[0].length>1);engine.dispose();
});
test('repositioning a layer preserves its paths, progress, and other layers',()=>{
 const engine=new LayerEngine(),a=createLayer(),b=createLayer(1,[a]);engine.sync([a,b]);ready(engine);engine.advance(.5,true,false,1);
 const original=engine.runtimes.get(a.id)!,other=engine.runtimes.get(b.id)!,paths=original.paths,distance=original.distance;
 const moved={...a,position:{x:300,y:-125}};assert.equal(layerEditKind(a,moved),'none');engine.sync([moved,b]);
 assert.equal(engine.runtimes.get(a.id),original);assert.equal(original.paths,paths);assert.equal(original.distance,distance);assert.equal(engine.runtimes.get(b.id),other);engine.dispose();
});
test('duplicated placement is copied independently, including blank layers',()=>{
 const layer=createBlankLayer();layer.position={x:250,y:-100};const copy=duplicateLayer(layer,[layer]);assert.equal(copy.started,false);assert.deepEqual(positionOf(copy),positionOf(layer));copy.position!.x=500;assert.equal(layer.position.x,250);
});
test('grid snapping aligns positive and negative coordinates and can be disabled',()=>{
 const grid={...initialGrid,snap:true,size:25};assert.deepEqual(snapPoint({x:38,y:-38},grid),{x:50,y:-50});assert.deepEqual(snapPoint({x:13,y:-18},{...grid,snap:false}),{x:13,y:-18});
});
test('fit includes offset layers, while export bounds omit blank and hidden layers',()=>{
 const engine=new LayerEngine(),a=createLayer(),blank=createBlankLayer([a]);blank.position={x:10_000,y:10_000};engine.sync([a,blank]);ready(engine);engine.advance(.5,true,false,1);
 assert.ok(engine.bounds([a,blank])!.maxX>10_000);assert.ok(engine.bounds([a,blank],true)!.maxX<500);
 const b={...a,id:'offset',position:{x:900,y:-400}};engine.sync([a,b]);ready(engine);const bounds=engine.bounds([a,b])!;
 for(const aspect of [.5,1,2]){const view=fitViewport(bounds,aspect),halfWidth=view.extent*Math.max(1,aspect),halfHeight=view.extent*Math.max(1,1/aspect);assert.ok(bounds.minX>=view.center.x-halfWidth&&bounds.maxX<=view.center.x+halfWidth);assert.ok(bounds.minY>=view.center.y-halfHeight&&bounds.maxY<=view.center.y+halfHeight);}
 assert.ok(engine.bounds([a,{...b,visible:false}])!.maxX<500);engine.dispose();
});
test('zoom keeps an anchor at the same projected position',()=>{
 const view={center:{x:100,y:-40},extent:310},anchor={x:225,y:90},next=zoomViewport(view,.8,anchor);
 assert.ok(Math.abs((anchor.x-view.center.x)/view.extent-(anchor.x-next.center.x)/next.extent)<1e-10);assert.ok(Math.abs((anchor.y-view.center.y)/view.extent-(anchor.y-next.center.y)/next.extent)<1e-10);
});
test('grid lines remain on a world lattice and stay bounded when zoomed out',()=>{
 const grid=gridSegments({center:{x:-317,y:222},extent:10_000},2,10);assert.ok(grid.minor.length+grid.major.length<800);
 for(const point of [...grid.minor,...grid.major]){assert.ok(Math.abs(point.x/grid.step-Math.round(point.x/grid.step))<1e-8);assert.ok(Math.abs(point.y/grid.step-Math.round(point.y/grid.step))<1e-8);}
});

test('pinching preserves the anchor while moving the midpoint pans at the new scale',()=>{
 const view={center:{x:100,y:50},extent:300},anchor={x:200,y:-50};
 const zoomed=pinchViewport(view,100,200,anchor,{x:0,y:0});assert.equal(zoomed.extent,150);assert.deepEqual(zoomed.center,{x:150,y:0});
 const panned=pinchViewport(view,100,200,anchor,{x:20,y:-40});assert.deepEqual(panned.center,{x:140,y:20});
 assert.equal(pinchViewport(view,100,100000,anchor,{x:0,y:0}).extent,40);
 assert.ok(Number.isFinite(pinchViewport(view,0,0,anchor,{x:0,y:0}).extent));
});
