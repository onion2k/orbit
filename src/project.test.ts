import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createLayer,createBlankLayer} from './layers';
import {LayerEngine} from './LayerEngine';
import {parseProject,serializeProject,type Project} from './project';
function fixture():Project{const a=createLayer(),b=createBlankLayer([a]);a.position={x:325,y:-125};a.appearance={kind:'sand',rakeWidth:24,grooveDepth:1.2};b.visible=false;return{format:'orbit-project',version:1,savedAt:new Date().toISOString(),layers:[a,b],distances:{[a.id]:123,[b.id]:0},selectedId:b.id,background:'#fafafa',sandColor:'#d8c39b',show:false,speed:4,viewAngle:'overhead',viewport:{center:{x:125,y:-40},extent:900},grid:{visible:true,snap:true,size:25}};}
test('project round trip retains all layers, placement, styling, progress and studio settings',()=>{const p=fixture(),r=parseProject(serializeProject(p));const expected=JSON.parse(JSON.stringify(p));for(const l of expected.layers){delete l.settings.name;delete l.settings.label;}assert.deepEqual(JSON.parse(JSON.stringify(r)),expected);});
test('invalid files, unsupported versions, unsafe numbers and duplicate ids are rejected',()=>{for(const mutate of [(p:any)=>p.version=2,(p:any)=>p.layers=[],(p:any)=>p.layers[0].position.x=Infinity,(p:any)=>p.layers[0].settings.detail=999,(p:any)=>p.layers[1].id=p.layers[0].id,(p:any)=>p.distances[p.layers[1].id]=1,(p:any)=>p.layers[0].pens[0].color='url(evil)',(p:any)=>p.selectedId='missing']){const p=fixture();mutate(p);assert.throws(()=>parseProject(JSON.stringify(p)));}assert.throws(()=>parseProject('not json'));});
test('restore preserves pending progress in saves and regenerates deterministic traces while paused',()=>{const p=fixture(),e=new LayerEngine();e.sync(p.layers);for(const r of e.runtimes.values())r.clearance={state:'ready',fits:true,pitchFits:true};e.advance(.5,true,false,1);const original=e.runtimes.get(p.layers[0].id)!,paths=structuredClone(original.paths),distance=original.distance;
 const restored=new LayerEngine();restored.restore(p.layers,{[p.layers[0].id]:distance});assert.equal(restored.snapshots()[p.layers[0].id].distance,distance);for(const r of restored.runtimes.values())r.clearance={state:'ready',fits:true,pitchFits:true};restored.advance(0,false,false,1);assert.deepEqual(restored.runtimes.get(p.layers[0].id)!.paths,paths);assert.equal(restored.runtimes.get(p.layers[0].id)!.distance,distance);assert.ok(restored.runtimes.get(p.layers[1].id)!.paths.every(path=>path.length===0));e.dispose();restored.dispose();});

test('legacy tilted projects open overhead without changing artwork or placement',()=>{const legacy={...fixture(),viewAngle:'tilted'};const restored=parseProject(JSON.stringify(legacy));assert.equal(restored.viewAngle,'overhead');assert.deepEqual(restored.layers.map(l=>l.position),legacy.layers.map(l=>l.position));assert.deepEqual({...restored.distances},legacy.distances);});

test('retired wire projects load as ink while preserving paths and positions',()=>{
 const p=fixture(),legacy=JSON.parse(JSON.stringify(p));legacy.layers[0].appearance={kind:'wire',diameter:3,finish:'gold',roughness:.4};delete legacy.sandColor;
 const restored=parseProject(JSON.stringify(legacy));assert.equal(restored.layers[0].appearance?.kind,'ink');assert.equal(restored.sandColor,'#d4c4a7');assert.deepEqual(restored.layers[0].position,p.layers[0].position);assert.deepEqual({...restored.distances},p.distances);
});

test('older single-groove gardens migrate to wider five-tine rakes',()=>{const old=JSON.parse(JSON.stringify(fixture()));old.layers[0].appearance={kind:'sand',grooveWidth:6.4,grooveDepth:1.1};const project=parseProject(JSON.stringify(old));assert.equal(project.layers[0].appearance?.rakeWidth,24);assert.equal(project.layers[0].appearance?.grooveDepth,1.1);assert.deepEqual(project.layers[0].position,old.layers[0].position);});

test('gradient stops and project palettes round-trip and reject malformed colours and sizes',()=>{
 const p=fixture(),pen=p.layers[1].pens[0];
 pen.stops=['#00ccaa','#ffccaa'];
 p.palettes=[{name:'Tide',colors:[pen.color,...pen.stops]}];
 const parsed=parseProject(serializeProject(p));
 assert.deepEqual(parsed.palettes,p.palettes);
 assert.deepEqual(parsed.layers[1].pens[0],pen);
 for(const stops of [[],['pink'],Array(6).fill('#000000')]){
  pen.stops=stops;
  assert.throws(()=>parseProject(serializeProject(p)));
 }
 delete pen.stops;
 p.palettes[0].colors=['#000000','not a colour'];
 assert.throws(()=>parseProject(serializeProject(p)));
});
