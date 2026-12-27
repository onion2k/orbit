import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {LayerEngine} from './LayerEngine';
import {createLayer} from './layers';
import {drawLayerThumbnail} from './layerThumbnail';
function context(){
 const colors:string[]=[],c={strokeStyle:'',lineWidth:0,clearRect(){},save(){},restore(){},translate(){},scale(){},beginPath(){},moveTo(){},lineTo(){},stroke(){colors.push(this.strokeStyle);}};
 return{c:c as unknown as CanvasRenderingContext2D,colors};
}
test('pen removal thumbnails use matching runtime paths and colors before and after engine sync',()=>{
 const engine=new LayerEngine(),layer=createLayer(),other=createLayer(1,[layer]);engine.sync([layer,other]);
 for(const r of engine.runtimes.values())r.clearance={state:'ready',fits:true,pitchFits:true};
 engine.advance(.5,true,false,1);const runtime=engine.runtimes.get(layer.id)!,unchanged=engine.runtimes.get(other.id)!,otherPaths=unchanged.paths,otherDistance=unchanged.distance;
 // This is the interval between committing the removed pen and synchronizing
 // the engine: thumbnail effects run before the parent's synchronization effect.
 const edited={...layer,pens:layer.pens.slice(1)},before=context();
 drawLayerThumbnail(before.c,runtime);assert.deepEqual(before.colors,layer.pens.map(p=>p.color));
 engine.sync([edited,other]);const after=context();drawLayerThumbnail(after.c,runtime);
 assert.deepEqual(after.colors,[edited.pens[0].color]);assert.equal(runtime.paths.length,1);assert.equal(runtime.distance,0);
 assert.equal(unchanged.paths,otherPaths);assert.equal(unchanged.distance,otherDistance);
 engine.advance(.5,true,false,1);assert.ok(runtime.paths[0].length>1);engine.dispose();
});
