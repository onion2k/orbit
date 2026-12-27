import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {poseAt,rotate,type Settings,type Shape,type Point} from './geometry';
import {NumericSlider} from './NumericSlider';
import {Icon,type IconName} from './Icon';
import {MAX_REVOLUTIONS,repeatLaps} from './playback';
import {createLayer,createBlankLayer,duplicateLayer,editLayer,moveLayer,removeLayer,type Layer,type Pen} from './layers';
import {LayerEngine,type LayerSnapshot} from './LayerEngine';
import {LayerPanel} from './LayerPanel';
import {LayerPosition} from './LayerPosition';
import {MobileSettingsSheet} from './MobileSettingsSheet';
import {positionOf,snapPoint,cleanPoint,fitViewport,zoomViewport,pinchViewport,initialViewport,initialGrid,type Viewport,type GridSettings} from './placement';
import {appearanceOf,DEFAULT_SAND_COLOR,type Appearance} from './appearance';
import type {StudioRenderer} from './StudioRenderer';
import {AUTOSAVE_KEY,readAutosave,parseProject,serializeProject,type Project} from './project';
import {InkControls} from './InkControls';
import type {Palette} from './layers';
import {EditHistory} from './history';
import './style.css';
const shapes:Shape[]=['Circle','Oval','Square','Rectangle','Triangle','Rounded polygon','Star','Flower'];
const icons:IconName[]=['circle','oval','square','rectangle','triangle','polygon','star','flower'];
type MobilePanel='layers'|'pattern'|'pens'|'project';
const mobileQuery='(max-width:760px), (max-height:500px) and (max-width:1000px)';
type Pinch={viewport:Viewport;distance:number;midpoint:Point;anchor:Point;basis:{x:Point;y:Point};running:boolean;finishing:boolean};
type Gesture={edited:boolean;kind:'pen'|'pan'|'ring';id:string;running:boolean;finishing:boolean;pen:number;client:Point;basis:{x:Point;y:Point};origin:Point;center:Point};
function App(){
 const[recovery]=useState(readAutosave);
 const[engine]=useState(()=>{const e=new LayerEngine();if(recovery.project)e.restore(recovery.project.layers,recovery.project.distances);return e;});
 const[layers,applyLayers]=useState<Layer[]>(()=>recovery.project?.layers??[createLayer()]);
 const[selectedId,setSelectedId]=useState(recovery.project?.selectedId??layers[0].id);
 const[snapshots,setSnapshots]=useState<Record<string,LayerSnapshot>>({});
 const[running,setRunning]=useState(!recovery.project),[finishing,setFinishing]=useState(false),[show,setShow]=useState(recovery.project?.show??true),[speed,setSpeed]=useState(recovery.project?.speed??1),[activePen,setActivePen]=useState(0),[background,setBackground]=useState(recovery.project?.background??'#fcfaf5'),[sandColor,setSandColor]=useState(recovery.project?.sandColor??DEFAULT_SAND_COLOR),[mobilePanel,setMobilePanel]=useState<MobilePanel|null>(null);
 const canvas=useRef<HTMLCanvasElement>(null),lastTime=useRef(0),lastPulse=useRef(0);
 const studio=useRef<StudioRenderer|null>(null),exportingRef=useRef(false);
 const[backendChoice,setBackendChoice]=useState<'auto'|'webgl'>(()=>new URLSearchParams(location.search).get('renderer')==='webgl'?'webgl':'auto');
 const[graphics,setGraphics]=useState({state:'loading',backend:'',message:''}),[rendererAttempt,setRendererAttempt]=useState(0),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState('');
 const drag=useRef<Gesture|null>(null),spaceHeld=useRef(false),touches=useRef(new Map<number,Point>()),pinch=useRef<Pinch|null>(null);
 const dock=useRef<HTMLElement>(null),settingsPanel=useRef<HTMLElement>(null),projectPanel=useRef<HTMLDivElement>(null);
 const[viewport,setViewport]=useState<Viewport>(recovery.project?.viewport??initialViewport),[grid,setGrid]=useState<GridSettings>(recovery.project?.grid??initialGrid),[tool,setTool]=useState<'pan'|'ring'>('pan');
 const viewportRef=useRef(viewport);
 const projectInput=useRef<HTMLInputElement>(null),lastSaved=useRef(''),autosaveBlocked=useRef(Boolean(recovery.error));
 const[projectMessage,setProjectMessage]=useState(recovery.project?'Autosave restored · paused':recovery.error||'Autosave ready');
 const[projectError,setProjectError]=useState(recovery.error),[opening,setOpening]=useState(false);
 const [palettes,setPalettes]=useState<Palette[]>(recovery.project?.palettes??[]);
 const history=useRef(new EditHistory());
 const inputGroup=useRef<object|undefined>(undefined);
 function artwork(){return {layers,palettes,selectedId,activePen,background,sandColor};}
 function record(restart?:string){
  history.current.record(artwork(),engine,drag.current??inputGroup.current,restart);
 }
 function setLayers(edit:React.SetStateAction<Layer[]>){
  const next=typeof edit==='function'?edit(layers):edit;
  if(next===layers||next.every((layer,i)=>layer===layers[i]||JSON.stringify(layer)===JSON.stringify(layers[i]))&&next.length===layers.length)return;
  record();
  applyLayers(next);
 }
 function stepHistory(direction:'undo'|'redo'){
  if(exportingRef.current||drag.current||pinch.current||opening)return;
  const next=history.current.step(direction,artwork(),engine);
  if(!next)return;
  inputGroup.current=undefined;
  applyLayers(next.layers);setSelectedId(next.selectedId);setActivePen(next.activePen);
  setPalettes(next.palettes??[]);setBackground(next.background);setSandColor(next.sandColor);
  setFinishing(false);setRunning(false);setSnapshots(engine.snapshots());
 }
 useEffect(()=>{
  function shortcut(event:KeyboardEvent){
   if(event.defaultPrevented||event.altKey||!(event.ctrlKey||event.metaKey))return;
   const target=event.target as HTMLElement;
   if(target.isContentEditable||target.closest('textarea,select,input:not([type=range]):not([type=color]):not([type=checkbox])'))return;
   const key=event.key.toLowerCase();
   if(key!=='z'&&key!=='y')return;
   event.preventDefault();
   stepHistory(key==='y'||event.shiftKey?'redo':'undo');
  }
  window.addEventListener('keydown',shortcut);
  return()=>window.removeEventListener('keydown',shortcut);
 },[layers,selectedId,activePen,background,sandColor,opening,palettes]);
 function captureProject():Project{
  const distances:Record<string,number>=Object.create(null);for(const layer of layers){const r=engine.runtimes.get(layer.id);distances[layer.id]=r?.restoreDistance??r?.distance??0;}
  return{format:'orbit-project',version:1,savedAt:new Date().toISOString(),layers,palettes,distances,selectedId,background,sandColor,show,speed,viewAngle:'overhead',viewport:viewportRef.current,grid};
 }
 const captureRef=useRef(captureProject);captureRef.current=captureProject;
 useEffect(()=>{
  function save(){
   if(autosaveBlocked.current||drag.current||pinch.current)return;
   const project=captureRef.current(),content=JSON.stringify({...project,savedAt:''});if(content===lastSaved.current)return;
   try{localStorage.setItem(AUTOSAVE_KEY,serializeProject(project));lastSaved.current=content;setProjectMessage('Autosaved locally');setProjectError('');}
   catch{setProjectError('Autosave is unavailable or storage is full. Save a project file to keep your work.');}
  }
  const timer=window.setInterval(save,1000),hidden=()=>{if(document.visibilityState==='hidden')save();};
  window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',hidden);
  return()=>{clearInterval(timer);window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',hidden);};
 },[]);
 function saveProject(){
  const blob=new Blob([serializeProject(captureProject())],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='orbit-project.orbit';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setProjectMessage('Project file saved');
 }
 async function openProject(file:File){
  setOpening(true);
  try{
   if(file.size>2_000_000)throw Error('This project file is too large.');
   const project=parseProject(await file.text());
   // Keep the current project recoverable before replacing it.
   try{localStorage.setItem('orbit.project.before-open.v1',serializeProject(captureRef.current()));}catch{}
   drag.current=null;pinch.current=null;touches.current.clear();engine.draggingLayer=null;engine.restore(project.layers,project.distances);
   history.current=new EditHistory();applyLayers(project.layers);setPalettes(project.palettes??[]);setSelectedId(project.selectedId);setActivePen(0);setBackground(project.background);setSandColor(project.sandColor);setShow(project.show);setSpeed(project.speed);setView(project.viewport);setGrid(project.grid);setRunning(false);setFinishing(false);setSnapshots(engine.snapshots());autosaveBlocked.current=false;lastSaved.current='';setProjectError('');setProjectMessage('Project opened · paused');
  }catch(error){setProjectError(`Couldn’t open project. ${error instanceof Error?error.message:'Please try another file.'}`);}
  finally{setOpening(false);if(projectInput.current)projectInput.current.value='';}
 }
 function recoverPrevious(){
  try{const source=localStorage.getItem('orbit.project.before-open.v1');if(!source)throw Error('No previous project is available.');void openProject(new File([source],'previous.orbit'));}catch(error){setProjectError(error instanceof Error?error.message:'Couldn’t recover the previous project.');}
 }

 function closeMobilePanel(){const panel=mobilePanel;setMobilePanel(null);requestAnimationFrame(()=>dock.current?.querySelector<HTMLButtonElement>(`[data-panel="${panel}"]`)?.focus());}
 useEffect(()=>{
  if(!mobilePanel||!matchMedia(mobileQuery).matches)return;
  const container=mobilePanel==='project'?projectPanel.current:settingsPanel.current;
  const body=container?.querySelector<HTMLElement>('.panel-body');if(body)body.scrollTop=0;
  container?.querySelector<HTMLButtonElement>('.sheet-close')?.focus({preventScroll:true});
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();closeMobilePanel();}};
  document.addEventListener('keydown',escape);return()=>document.removeEventListener('keydown',escape);
 },[mobilePanel]);
 function setView(value:Viewport){viewportRef.current=value;setViewport(value);}
 const selected=layers.find(l=>l.id===selectedId)!,s=selected.settings,pens=selected.pens,appearance=appearanceOf(selected);
 const runtime=engine.runtimes.get(selectedId),mesh=runtime?.mesh;
 const selectedSnapshot=snapshots[selectedId],progress=selectedSnapshot?.progress??0;
 const clearance=selectedSnapshot?.clearance,checking=!clearance||clearance.state==='checking';
 const cycleLaps=mesh?repeatLaps(mesh.trackCount,mesh.gearCount):1;
 const selectedBlank=selected.started===false;
 const canFinish=layers.some(layer=>layer.visible&&layer.started!==false&&(snapshots[layer.id]?.progress??0)<1&&snapshots[layer.id]?.clearance.fits);
 useEffect(()=>{engine.sync(layers);setSnapshots(engine.snapshots());},[engine,layers]);
 useEffect(()=>()=>engine.dispose(),[engine]);
 useEffect(()=>{
  let cancelled=false;setGraphics({state:'loading',backend:'',message:''});
  const fail=()=>{if(cancelled)return;if(backendChoice==='auto')setBackendChoice('webgl');else setGraphics({state:'error',backend:'',message:'Graphics could not start. Try reloading or enabling graphics acceleration in your browser.'});};
  import('./StudioRenderer').then(module=>module.StudioRenderer.create(canvas.current!,backendChoice==='webgl',fail)).then(renderer=>{if(cancelled){renderer.dispose();return;}studio.current=renderer;setGraphics({state:'ready',backend:renderer.backend,message:''});}).catch(fail);
  return()=>{cancelled=true;studio.current?.dispose();studio.current=null;};
 },[backendChoice,rendererAttempt]);
 useEffect(()=>{
  let frame:number;
  function tick(time:number){
   const el=canvas.current;if(!el){frame=requestAnimationFrame(tick);return;}
   const dt=lastTime.current?Math.min((time-lastTime.current)/1000,.06):0;lastTime.current=time;
   if(!exportingRef.current)engine.advance(dt,running&&!drag.current,finishing&&!drag.current,speed);
   try{studio.current?.render({engine,layers,selectedId,activePen,show,background,sandColor,viewport,grid});}
   catch{studio.current?.dispose();studio.current=null;if(backendChoice==='auto')setBackendChoice('webgl');else setGraphics({state:'error',backend:'',message:'Graphics stopped. Retry to restore the view.'});}
   if(time-lastPulse.current>100){setSnapshots(engine.snapshots());lastPulse.current=time;}
   if(finishing&&!engine.hasWork())setFinishing(false);
   if(running&&engine.allComplete())setRunning(false);
   frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[engine,layers,selectedId,running,finishing,speed,show,background,sandColor,activePen,backendChoice,viewport,grid]);
 useEffect(()=>{
  const el=canvas.current;if(!el)return;
  const wheel=(event:WheelEvent)=>{if(exportingRef.current||!studio.current)return;event.preventDefault();const current=viewportRef.current,anchor=studio.current.worldAtScreen(event.clientX,event.clientY)??current.center;setView(zoomViewport(current,Math.exp(Math.max(-300,Math.min(300,event.deltaY))*.0015),anchor));};
  el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);
 },[backendChoice,rendererAttempt]);
 useEffect(()=>{
  const down=(event:KeyboardEvent)=>{if(event.code!=='Space')return;const target=event.target as HTMLElement;if(target?.isContentEditable||['INPUT','TEXTAREA','SELECT','BUTTON','SUMMARY'].includes(target?.tagName))return;event.preventDefault();spaceHeld.current=true;};
  const up=(event:KeyboardEvent)=>{if(event.code==='Space')spaceHeld.current=false;},blur=()=>{spaceHeld.current=false;};
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);};
 },[]);
 function place(id:string,point:Point){const position=snapPoint(point,grid);setLayers(old=>{const layer=old.find(l=>l.id===id);if(!layer)return old;const before=positionOf(layer);if(before.x===position.x&&before.y===position.y)return old;return editLayer(old,id,l=>({...l,position}));});}
 function fitAll(){const rect=canvas.current?.getBoundingClientRect();setView(fitViewport(engine.bounds(layers),rect?rect.width/rect.height:1));}
 function beginSelected(){change(selectedId,{started:true});setFinishing(false);setRunning(true);}
 function change(id:string,patch:Partial<Layer>){setLayers(old=>editLayer(old,id,layer=>({...layer,...patch})));}
 function update(key:keyof Settings,value:unknown){setLayers(old=>editLayer(old,selectedId,layer=>({...layer,settings:{...layer.settings,[key]:value}})));setFinishing(false);setRunning(true);}
 function updatePens(edit:(pens:Pen[])=>Pen[]){setLayers(old=>editLayer(old,selectedId,layer=>({...layer,pens:edit(layer.pens)})));if(!drag.current){setFinishing(false);setRunning(true);}}
 function restartSelected(){record(selectedId);engine.restart(selectedId);applyLayers(editLayer(layers,selectedId,l=>({...l,started:true})));setSnapshots(engine.snapshots());setFinishing(false);setRunning(true);}
 function select(id:string){setSelectedId(id);setActivePen(0);}
 function add(index:number|null){const layer=index===null?createBlankLayer(layers):createLayer(index,layers);layer.position=snapPoint(viewportRef.current.center,grid);setLayers([...layers,layer]);select(layer.id);setFinishing(false);if(index===null){setShow(true);setTool('ring');}else setRunning(true);}
 function duplicate(){const layer=duplicateLayer(selected,layers);engine.copy(selectedId,layer);setLayers([...layers,layer]);select(layer.id);}
 function remove(){const next=removeLayer(layers,selectedId,selectedId);setLayers(next.layers);select(next.selectedId);}
 function move(id:string,index:number){setLayers(old=>moveLayer(old,id,index));}
 function pointerPosition(e:React.PointerEvent<HTMLCanvasElement>):Point|null{return studio.current?.patternAtScreen(e.clientX,e.clientY)??null;}
 function pointerDown(e:React.PointerEvent<HTMLCanvasElement>){
  if(exportingRef.current||!studio.current||![0,1].includes(e.button))return;
  if(e.pointerType==='touch'){
   if(touches.current.size>=2)return;
   touches.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(touches.current.size===2){
    const [a,b]=[...touches.current.values()],midpoint={x:(a.x+b.x)/2,y:(a.y+b.y)/2},anchor=studio.current.worldAtScreen(midpoint.x,midpoint.y),basis=studio.current.screenBasis(midpoint.x,midpoint.y);
    if(!anchor||!basis)return;
    const current=drag.current;if(current?.kind==='pen'&&current.edited)engine.restart(current.id);
    pinch.current={viewport:viewportRef.current,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),midpoint,anchor,basis,running:current?.running??running,finishing:current?.finishing??finishing};
    drag.current=null;engine.draggingLayer=null;setRunning(false);setFinishing(false);e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);return;
   }
  }
  if(drag.current||pinch.current)return;
  const r=engine.runtimes.get(selectedId);if(!r)return;
  const basis=studio.current.screenBasis(e.clientX,e.clientY);if(!basis)return;e.preventDefault();
  const forcePan=e.button===1||spaceHeld.current;let pen=-1,min=24;
  if(!forcePan&&show&&selected.visible)pens.forEach((_,i)=>{const p=studio.current?.penAtScreen(i);if(!p)return;const d=Math.hypot(e.clientX-p.x,e.clientY-p.y);if(d<min){min=d;pen=i;}});
  const kind=forcePan?'pan':pen>=0?'pen':selected.visible&&(tool==='ring'||studio.current.hitFixedCog(e.clientX,e.clientY))?'ring':'pan';
  if(kind==='pen'){setActivePen(pen);engine.draggingLayer=selectedId;}
  drag.current={edited:false,kind,id:selectedId,running,finishing,pen,client:{x:e.clientX,y:e.clientY},basis,origin:{...positionOf(selected)},center:{...viewportRef.current.center}};
  setRunning(false);setFinishing(false);e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);
 }
 function pointerMove(e:React.PointerEvent<HTMLCanvasElement>){
  if(touches.current.has(e.pointerId))touches.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const gesturePinch=pinch.current;
  if(gesturePinch){
   if(touches.current.size!==2)return;
   const [a,b]=[...touches.current.values()],midpoint={x:(a.x+b.x)/2,y:(a.y+b.y)/2},dx=midpoint.x-gesturePinch.midpoint.x,dy=midpoint.y-gesturePinch.midpoint.y;
   const delta={x:gesturePinch.basis.x.x*dx+gesturePinch.basis.y.x*dy,y:gesturePinch.basis.x.y*dx+gesturePinch.basis.y.y*dy};
   setView(pinchViewport(gesturePinch.viewport,gesturePinch.distance,Math.hypot(a.x-b.x,a.y-b.y),gesturePinch.anchor,delta));return;
  }
  const gesture=drag.current;if(!gesture)return;
  if(gesture.kind!=='pen'){
   const dx=e.clientX-gesture.client.x,dy=e.clientY-gesture.client.y,delta={x:gesture.basis.x.x*dx+gesture.basis.y.x*dy,y:gesture.basis.x.y*dx+gesture.basis.y.y*dy};
   if(gesture.kind==='pan')setView({...viewportRef.current,center:cleanPoint({x:gesture.center.x-delta.x,y:gesture.center.y-delta.y})});
   else place(gesture.id,{x:gesture.origin.x+delta.x,y:gesture.origin.y+delta.y});
   return;
  }
  const r=engine.runtimes.get(gesture.id);if(!r)return;
  const p=pointerPosition(e);if(!p)return;const pose=poseAt(r.track,r.mesh.gear,r.distance,r.layer.settings.outside),q=rotate({x:p.x-pose.center.x,y:p.y-pose.center.y},-pose.angle);
  let x=q.x/r.mesh.gear.a,y=q.y/r.mesh.gear.b;const length=Math.hypot(x,y);if(length>.98){x*=.98/length;y*=.98/length;}
  gesture.edited=true;
  setLayers(old=>editLayer(old,gesture.id,layer=>({...layer,pens:layer.pens.map((pen,i)=>i===gesture.pen?{...pen,x,y}:pen)})));
 }
 function pointerUp(e:React.PointerEvent<HTMLCanvasElement>){
  touches.current.delete(e.pointerId);
  if(pinch.current){const previous=pinch.current;if(touches.current.size===0){pinch.current=null;setRunning(previous.running);setFinishing(previous.finishing);setSnapshots(engine.snapshots());}if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);return;}
  const current=drag.current;if(current){if(current.kind==='pen'&&current.edited)engine.restart(current.id);engine.draggingLayer=null;drag.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);setRunning(current.running);setFinishing(current.finishing);setSnapshots(engine.snapshots());}}
 async function exportPNG(){
  if(!studio.current||exportingRef.current)return;exportingRef.current=true;setExporting(true);setExportError('');
  try{engine.sync(layers);studio.current.render({engine,layers,selectedId,activePen,show,background,sandColor,viewport,grid});const blob=await studio.current.exportPNG(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='orbit-material-study.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  catch{setExportError('Couldn’t save the image. Please try again.');}
  finally{exportingRef.current=false;setExporting(false);}
 }
 function changeAppearance(patch:Partial<Appearance>){change(selectedId,{appearance:{...appearance,...patch}});}
 const slider=(label:string,key:keyof Settings,min:number,max:number,step=1,inputMax=max)=><NumericSlider label={label} name={key} min={min} max={max} step={step} inputMax={inputMax} value={Number(s[key])} onChange={value=>update(key,value)}/>;
 const playing=running||finishing;
 const status=selectedBlank?'Ready to draw':!selected.visible?'Layer hidden':checking?'Checking clearance…':progress===1?'Drawing complete':!clearance?.fits?'Adjust gear contact':finishing?'Finishing visible layers…':running?'Drawing':'Paused';
 const studioInfo=<><details><summary>About Orbit</summary><p>Each layer has its own pattern and pens. Editing the mechanism restarts the selected layer. Hidden layers are paused.</p><p>Both outlines use equal tooth spacing and whole tooth counts. Gear size snaps to the closest compatible count. Noncircular tooth contact and sampled clearance checks remain approximate. The studio prefers WebGPU and automatically falls back to WebGL2. Project files and local autosave preserve layers, placement, materials, and drawing progress. Undo and redo cover the last 100 edits in this session. Use Ctrl or Command + Z to undo and add Shift to redo. Restoring an edit pauses drawing. Opening a project or refreshing clears history.</p></details><details className="graphics-settings"><summary>Graphics compatibility</summary><label>Renderer<select aria-label="Graphics renderer" value={backendChoice} onChange={e=>setBackendChoice(e.target.value as 'auto'|'webgl')}><option value="auto">Automatic · WebGPU preferred</option><option value="webgl">WebGL2 compatibility</option></select></label></details></>;
 return <div className="app" data-mobile-panel={mobilePanel??'canvas'}
  onPointerDownCapture={event=>{
   const target=event.target as HTMLElement;
   inputGroup.current=target.matches('input[type=range],input[type=color]')?{}:undefined;
  }}
  onKeyDownCapture={()=>{inputGroup.current=undefined;}}>
  <header><a className="brand" href="./" aria-label="Orbit home"><Icon name="orbit" size={28}/><span>Orbit</span></a><div className="project">Drawing <span>{layers.length} {layers.length===1?'layer':'layers'}</span></div>
   <div className="history-actions" role="group" aria-label="Edit history">
    <button title="Undo" aria-label="Undo" disabled={exporting||opening||!history.current.canUndo} onClick={()=>stepHistory('undo')}><Icon name="undo"/></button>
    <button title="Redo" aria-label="Redo" disabled={exporting||opening||!history.current.canRedo} onClick={()=>stepHistory('redo')}><Icon name="redo"/></button>
   </div>
   <button disabled={graphics.state!=='ready'||exporting} onClick={exportPNG}><Icon name="export"/><span>{exporting?'Saving…':'Save PNG'}</span></button></header>
  <div ref={projectPanel} className="project-tools" id="project-panel" aria-label="Project tools"><div className="sheet-heading"><div><strong>Project</strong><small>Save, open, or recover a project</small></div><button className="sheet-close" aria-label="Close project tools" onClick={closeMobilePanel}><Icon name="close"/></button></div><button onClick={saveProject}><Icon name="save"/>Save project</button><button disabled={opening||exporting} onClick={()=>projectInput.current?.click()}><Icon name="project"/>{opening?'Opening…':'Open project'}</button><details><summary><Icon name="restart"/>Recovery<Icon name="down" size={16}/></summary><div className="recovery-menu"><button disabled={opening||exporting} onClick={recoverPrevious}>Restore project from before last open</button><p>Autosave stays in this browser. Project files are portable. Opened projects resume paused.</p></div></details><div className="mobile-info">{studioInfo}</div><span className="project-save-state" role="status"><Icon name="check" size={16}/>{projectMessage}</span><input ref={projectInput} type="file" accept=".orbit,.json,application/json" aria-label="Open Orbit project file" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void openProject(file);}}/></div>
  {projectError&&<p className="project-error" role="alert">{projectError}</p>}
  <main><section className="workspace">
   <div className="canvas-top"><span>{selected.name}</span><span className="selected-layer-caption">{s.shape} path</span></div>
   <div className="view-tools"><span className="graphics-badge" role="status">{graphics.state==='ready'?graphics.backend:graphics.state==='loading'?'Starting studio…':'Graphics unavailable'}</span></div>
   <div className="placement-tools"><div className="segmented"><button aria-label="Pan canvas" aria-pressed={tool==='pan'} className={tool==='pan'?'selected':''} disabled={exporting} onClick={()=>setTool('pan')}><Icon name="pan" size={18}/>Pan</button><button aria-label="Move ring" aria-pressed={tool==='ring'} className={tool==='ring'?'selected':''} disabled={exporting} onClick={()=>setTool('ring')}><Icon name="move" size={18}/>Move</button></div><div className="zoom-tools"><button aria-label="Zoom out" disabled={exporting} onClick={()=>setView(zoomViewport(viewportRef.current,1.25))}><Icon name="minus"/></button><span aria-label="Canvas zoom">{Math.round(310/viewport.extent*100)}%</span><button aria-label="Zoom in" disabled={exporting} onClick={()=>setView(zoomViewport(viewportRef.current,.8))}><Icon name="plus"/></button><button aria-label="Fit all" disabled={exporting} onClick={fitAll}><Icon name="fit" size={18}/><span>Fit</span></button></div></div>

   {exportError&&<p className="export-error" role="alert">{exportError}</p>}
   <div className="canvas-wrap"><canvas key={backendChoice+rendererAttempt} ref={canvas} tabIndex={0} data-tool={tool} data-view-x={viewport.center.x} data-view-y={viewport.center.y} data-view-extent={viewport.extent} data-renderer={graphics.backend} aria-label="GPU artwork canvas with layered material paths and draggable gear pens" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onLostPointerCapture={pointerUp}/>{graphics.state!=='ready'&&<div className="graphics-message" role="status">{graphics.state==='loading'?'Loading canvas…':<><p>{graphics.message}</p><button onClick={()=>setRendererAttempt(old=>old+1)}>Retry graphics</button></>}</div>}<div className="canvas-caption">{exporting?'Saving PNG…':!selected.visible?'This layer is hidden. Show it to edit pens.':tool==='ring'?'Drag to position this layer’s ring.':show?'Drag canvas to pan · blue ring to move · colored points to edit pens.':'Drag canvas to pan · pinch or scroll to zoom.'}</div></div>
   <div className="transport"><button className="play" disabled={exporting||(!selectedBlank&&!playing&&!canFinish)} onClick={()=>{if(selectedBlank){beginSelected();return;}if(finishing){setFinishing(false);setRunning(false);}else setRunning(!running);}}><Icon name={selectedBlank?'play':playing?'pause':'play'} size={18}/>{selectedBlank?'Draw layer':playing?'Pause':'Play'}</button><button title="Restart selected layer" aria-label="Restart selected layer" disabled={exporting} onClick={restartSelected}><Icon name="restart"/></button><div className="progress"><div><span>{status}</span><span>{(progress*s.turns).toFixed(1)} / {s.turns} laps</span></div><progress aria-label="Selected layer progress" value={progress} max={1}/></div><label className="speed">Speed<select aria-label="Drawing speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.25,.5,1,2,4,8,16,32,64].map(n=><option key={n} value={n}>{n}×</option>)}</select></label><button disabled={exporting||(!finishing&&!canFinish)} aria-label={finishing?'Cancel finish':'Finish'} title="Finish all unfinished visible layers" onClick={()=>{setFinishing(!finishing);setRunning(false);}}>{finishing?'Cancel':'Finish'}</button></div>

  </section><MobileSettingsSheet panelRef={settingsPanel} title={mobilePanel==='layers'?'Layers':mobilePanel==='pens'?'Pens':'Pattern'} subtitle={mobilePanel==='pattern'&&!checking&&!clearance?.fits?'Check gear contact · '+selected.name:selected.name} onClose={closeMobilePanel} disabled={exporting}>
   <div className="panel-layers">
   <LayerPanel layers={layers} selectedId={selectedId} snapshots={snapshots} engine={engine} select={select} add={add} duplicate={duplicate} remove={remove} move={move} edit={change}/>
   <div className="sheet-group" data-group="Position"><LayerPosition key={selectedId} position={positionOf(selected)} onChange={point=>place(selectedId,point)} centerInView={()=>place(selectedId,viewportRef.current.center)}/></div>
   <div className="grid-tools" data-group="Grid"><label><input type="checkbox" checked={grid.visible} disabled={exporting} onChange={e=>setGrid(old=>({...old,visible:e.target.checked}))}/> Show grid</label><label><input type="checkbox" checked={grid.snap} disabled={exporting} onChange={e=>setGrid(old=>({...old,snap:e.target.checked,visible:e.target.checked?true:old.visible}))}/> Snap to grid</label><label className="grid-spacing">Grid spacing<select aria-label="Grid spacing" value={grid.size} disabled={exporting} onChange={e=>setGrid(old=>({...old,size:+e.target.value}))}>{[10,25,50,100].map(n=><option key={n} value={n}>{n} units</option>)}</select></label></div>
   <div className="underbar" data-group="Grid"><label><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Show mechanism</label><span>{mesh?`${mesh.trackCount} : ${mesh.gearCount} teeth · `:''}playback controls visible layers</span></div>
   </div><div className="panel-pattern">
   <section className="control-section material-panel" data-group="Style" aria-label="Layer material"><div className="section-title">Drawing style</div><div className="segmented"><button aria-pressed={appearance.kind==='ink'} className={appearance.kind==='ink'?'selected':''} onClick={()=>changeAppearance({kind:'ink'})}>Ink</button><button aria-pressed={appearance.kind==='sand'} className={appearance.kind==='sand'?'selected':''} onClick={()=>changeAppearance({kind:'sand'})}>Zen Garden</button></div>{appearance.kind==='sand'&&<><NumericSlider label="Rake width" name="rake-width" min={1} max={64} step={.1} value={appearance.rakeWidth} onChange={rakeWidth=>changeAppearance({rakeWidth})}/><NumericSlider label="Groove depth" name="groove-depth" min={.2} max={2} step={.05} value={appearance.grooveDepth} onChange={grooveDepth=>changeAppearance({grooveDepth})}/><label className="background sand-color">Sand color<input aria-label="Sand color" type="color" value={sandColor} onChange={e=>{record();setSandColor(e.target.value);}}/></label></>}<p className="control-hint">{appearance.kind==='sand'?'Each pen draws five parallel furrows. Sand color applies to all sand layers. ':''}Style changes keep your progress.</p></section>
   <section className="control-section mechanism"><div className="section-title">Mechanism</div>
    <div className="sheet-group" data-group="Path"><label className="field-title">Fixed path</label><div className="shape-grid">{shapes.map((shape,i)=><button className={s.shape===shape?'selected':''} key={shape} onClick={()=>update('shape',shape)}><Icon name={icons[i]} size={26}/><span>{shape}</span></button>)}</div>{!['Circle','Oval','Flower'].includes(s.shape)&&slider('Corner rounding','rounding',.02,.45,.01)}{['Star','Flower','Rounded polygon'].includes(s.shape)&&slider('Points / petals','detail',3,16)}</div>
    <div className="sheet-group" data-group="Gear"><div className="gear-options"><div><label className="field-title">Moving gear</label><div className="segmented">{['Circle','Oval'].map(g=><button className={s.gear===g?'selected':''} key={g} onClick={()=>update('gear',g)}><Icon name={g==='Circle'?'circle':'oval'} size={18}/>{g}</button>)}</div></div><div><label className="field-title">Contact</label><div className="segmented"><button className={!s.outside?'selected':''} onClick={()=>update('outside',false)}>Inside</button><button className={s.outside?'selected':''} onClick={()=>update('outside',true)}>Outside</button></div></div></div>
    {slider('Gear radius','size',8,240)}<p className="mesh-readout" role="status">{mesh?`${mesh.trackCount} path teeth · ${mesh.gearCount} gear teeth`: 'Preparing mechanism…'}<br/><span className="pitch">{mesh?`Actual radius ${mesh.gear.a.toFixed(2)} · pitch ${mesh.pitch.toFixed(2)}`:''}</span></p>{slider('Tooth spacing','toothPitch',4,36)}{s.gear==='Oval'&&slider('Oval aspect ratio','aspect',.2,1,.01)}</div>
    <div className="sheet-group" data-group="Laps">{slider('Revolutions','turns',1,250,1,MAX_REVOLUTIONS)}<div className="cycle-control"><span>Full cycle: {cycleLaps} {cycleLaps===1?'lap':'laps'}</span><button disabled={!mesh} onClick={()=>update('turns',cycleLaps)}>Use full cycle</button></div><p className="control-hint">Type up to 10,000 laps. Increasing the duration continues this layer’s drawing.</p></div>
    {clearance?.state==='error'&&<div className="warning" role="status">Couldn’t check contact. Change a mechanism setting to retry.</div>}{clearance?.state==='ready'&&!clearance.fits&&<div className="warning" role="status">{clearance.pitchFits?'The teeth have insufficient clearance. Try finer tooth spacing, a rounder gear, or a smaller radius.':'This gear intersects the path. Reduce its radius, increase corner rounding, or try outside contact.'} This layer is paused.</div>}
   </section>
   </div><div className="panel-pens">
   <section className="control-section" data-group="Pens"><div className="section-title">Pens</div><div className="pen-list">{pens.map((pen,i)=><div className={'pen-row '+(activePen===i?'active':'')} key={i}><button onClick={()=>setActivePen(i)}>Pen {i+1}{pen.stops&&<span className="pen-ramp" style={{background:"linear-gradient(to right in srgb-linear,"+[pen.color,...pen.stops].join(",")+")"}}/>}</button><input aria-label={'Pen '+(i+1)+' color'} type="color" value={pen.color} onChange={e=>change(selectedId,{pens:pens.map((p,j)=>i===j?{...p,color:e.target.value}:p)})}/><button aria-label={'Remove pen '+(i+1)} disabled={pens.length===1} onClick={()=>{updatePens(old=>old.filter((_,j)=>j!==i));setActivePen(0);}}><Icon name="trash" size={18}/></button></div>)}</div><button className="add-pen" disabled={pens.length>=6} onClick={()=>{updatePens(old=>[...old,{x:.3,y:-.5,color:['#9c7baf','#c89d4a','#5d8971','#457caa'][Math.max(0,old.length-2)%4]}]);setActivePen(pens.length);}}><Icon name="plus" size={18}/>Add a pen</button><label className="background">Paper color<input aria-label="Paper color" type="color" value={background} onChange={e=>{record();setBackground(e.target.value);}}/></label></section>
   <InkControls pens={pens} active={activePen} select={setActivePen} change={pens=>change(selectedId,{pens})}
    palettes={palettes} save={next=>{record();setPalettes(next);}} sand={appearance.kind==='sand'}/>
   <div className="desktop-info">{studioInfo}</div>
   </div>
  </MobileSettingsSheet></main>
  <nav ref={dock} className="mobile-dock" aria-label="Studio tools">{(['layers','pattern','pens','project'] as const).map((panel,i)=><button key={panel} data-panel={panel} aria-expanded={mobilePanel===panel} aria-controls={panel==='project'?'project-panel':'settings-panel'} className={mobilePanel===panel?'selected':''} onClick={()=>mobilePanel===panel?closeMobilePanel():setMobilePanel(panel)}><Icon name={panel} size={23}/>{['Layers','Pattern','Pens','Project'][i]}</button>)}</nav>
 </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
