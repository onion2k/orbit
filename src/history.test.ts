import test from 'node:test';
import assert from 'node:assert/strict';
import {createLayer} from './layers';
import {LayerEngine} from './LayerEngine';
import {EditHistory} from './history';

function setup(){
 const layers=[createLayer(),createLayer(1)];
 const artwork={layers,selectedId:layers[0].id,activePen:0,background:'#ffffff',sandColor:'#bbccaa'};
 const engine=new LayerEngine();
 engine.sync(layers);
 return {engine,artwork,history:new EditHistory()};
}

test('undo restores edited geometry without rewinding other layers, including rapid redo',()=>{
 const {engine,artwork,history}=setup();
 const [a,b]=artwork.layers;
 engine.runtimes.get(a.id)!.distance=80;
 history.record(artwork,engine);
 const edited={...artwork,layers:[{...a,settings:{...a.settings,size:32}},b]};
 engine.sync(edited.layers);
 engine.runtimes.get(a.id)!.distance=12;
 engine.runtimes.get(b.id)!.distance=50;
 const before=history.step('undo',edited,engine)!;
 assert.equal(engine.snapshots()[a.id].distance,80);
 assert.equal(engine.snapshots()[b.id].distance,50);
 const after=history.step('redo',before,engine)!;
 assert.equal(engine.snapshots()[a.id].distance,12);
 history.step('undo',after,engine);
 assert.equal(engine.snapshots()[a.id].distance,80);
});

test('one drag is one undo and a new edit discards redo',()=>{
 const {engine,artwork,history}=setup();
 const gesture={};
 history.record(artwork,engine,gesture);
 history.record({...artwork,background:'#999999'},engine,gesture);
 const before=history.step('undo',{...artwork,background:'#000000'},engine)!;
 assert.equal(before.background,'#ffffff');
 assert.equal(history.canUndo,false);
 assert.equal(history.canRedo,true);
 history.record(before,engine);
 assert.equal(history.canRedo,false);
});
