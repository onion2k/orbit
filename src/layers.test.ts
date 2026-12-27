import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createLayer,duplicateLayer,editLayer,moveLayer,removeLayer,layerEditKind} from './layers';
test('editing one layer preserves other layer objects and settings',()=>{
 const a=createLayer(),b=createLayer(1,[a]),layers=[a,b];
 const result=editLayer(layers,b.id,layer=>({...layer,settings:{...layer.settings,size:48}}));
 assert.equal(result[0],a);assert.equal(a.settings.size,54);
 assert.equal(result[1].settings.size,48);assert.equal(b.settings.size,36);
 assert.equal(layerEditKind(a,result[0]),'none');assert.equal(layerEditKind(b,result[1]),'restart');
});
test('duplicates get unique names and independent mechanism and pen data',()=>{
 const original=createLayer(),copy=duplicateLayer(original,[original]),second=duplicateLayer(original,[original,copy]);
 assert.notEqual(original.id,copy.id);assert.equal(copy.name,'Classic rosette copy');assert.equal(second.name,'Classic rosette copy 2');
 assert.deepEqual(copy.settings,original.settings);assert.deepEqual(copy.pens,original.pens);
 assert.notEqual(copy.settings,original.settings);assert.notEqual(copy.pens[0],original.pens[0]);
 copy.settings.size=100;copy.pens[0].color='#000000';
 assert.equal(original.settings.size,54);assert.equal(original.pens[0].color,'#b75b46');
});
test('opacity, visibility, renaming and order do not restart any layer',()=>{
 const a=createLayer(),b=createLayer(1,[a]);
 for(const patch of [{opacity:.3},{visible:false},{name:'My pattern'}])assert.equal(layerEditKind(a,{...a,...patch}),'none');
 const moved=moveLayer([a,b],a.id,1);
 assert.deepEqual(moved,[b,a]);assert.equal(moved[1],a);assert.equal(moved[0],b);
 assert.equal(layerEditKind(a,moved[1]),'none');
});
test('only pen and mechanism edits restart; duration edits preserve the trace when possible',()=>{
 const a=createLayer();
 assert.equal(layerEditKind(a,{...a,pens:a.pens.map((p,i)=>i===0?{...p,x:.1}:p)}),'restart');
 assert.equal(layerEditKind(a,{...a,settings:{...a.settings,turns:100}}),'duration');
});
test('deletion selects an adjacent layer and retains at least one layer',()=>{
 const a=createLayer(),b=createLayer(1,[a]),c=createLayer(2,[a,b]);
 assert.deepEqual(removeLayer([a,b,c],b.id,b.id),{layers:[a,c],selectedId:c.id});
 assert.deepEqual(removeLayer([a,b,c],b.id,a.id),{layers:[a,c],selectedId:a.id});
 assert.deepEqual(removeLayer([a],a.id,a.id),{layers:[a],selectedId:a.id});
 assert.deepEqual(removeLayer([a,b],'missing',a.id),{layers:[a,b],selectedId:a.id});
});

test('recolouring keeps the trace and duplicates own their gradient stops',()=>{
 const layer=createLayer(),copy=duplicateLayer(layer,[layer]);
 copy.pens[0].color='#000000';
 copy.pens[0].stops=['#ffffff','#ff0000'];
 assert.equal(layerEditKind(layer,copy),'none');
 const next=duplicateLayer(copy,[layer,copy]);
 next.pens[0].stops![0]='#123456';
 assert.equal(copy.pens[0].stops[0],'#ffffff');
});
