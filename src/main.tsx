import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {poseAt,penAt,rotate,type Settings,type Shape,type Point} from './geometry';
import {NumericSlider} from './NumericSlider';
import {MAX_REVOLUTIONS,repeatLaps} from './playback';
import {createLayer,duplicateLayer,editLayer,moveLayer,removeLayer,initialSettings,presets,type Layer,type Pen} from './layers';
import {LayerEngine,type LayerSnapshot} from './LayerEngine';
import {LayerPanel} from './LayerPanel';
import {drawMechanism} from './drawMechanism';
import './style.css';
const shapes:Shape[]=['Circle','Oval','Square','Rectangle','Triangle','Rounded polygon','Star','Flower'];
const icons=['◯','⬭','□','▭','△','⬡','☆','❀'];
function App(){
 const[engine]=useState(()=>new LayerEngine());
 const[layers,setLayers]=useState<Layer[]>(()=>[createLayer()]);
 const[selectedId,setSelectedId]=useState(layers[0].id);
 const[snapshots,setSnapshots]=useState<Record<string,LayerSnapshot>>({});
 const[running,setRunning]=useState(true),[finishing,setFinishing]=useState(false),[show,setShow]=useState(true),[speed,setSpeed]=useState(1),[activePen,setActivePen]=useState(0),[background,setBackground]=useState('#fcfaf5'),[mobileOpen,setMobileOpen]=useState(true);
 const canvas=useRef<HTMLCanvasElement>(null),lastTime=useRef(0),lastPulse=useRef(0),view=useRef({scale:1,x:0,y:0});
 const drag=useRef<{id:string;running:boolean;finishing:boolean}|null>(null);
 const selected=layers.find(l=>l.id===selectedId)!,s=selected.settings,pens=selected.pens;
 const runtime=engine.runtimes.get(selectedId),mesh=runtime?.mesh;
 const selectedSnapshot=snapshots[selectedId],progress=selectedSnapshot?.progress??0;
 const clearance=selectedSnapshot?.clearance,checking=!clearance||clearance.state==='checking';
 const cycleLaps=mesh?repeatLaps(mesh.trackCount,mesh.gearCount):1;
 const canFinish=layers.some(layer=>layer.visible&&(snapshots[layer.id]?.progress??0)<1&&snapshots[layer.id]?.clearance.fits);
 useEffect(()=>{engine.sync(layers);setSnapshots(engine.snapshots());},[engine,layers]);
 useEffect(()=>()=>engine.dispose(),[engine]);
 useEffect(()=>{
  let frame:number;
  function tick(time:number){
   const el=canvas.current;if(!el){frame=requestAnimationFrame(tick);return;}
   const rect=el.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
   if(el.width!==Math.round(rect.width*dpr)||el.height!==Math.round(rect.height*dpr)){el.width=Math.round(rect.width*dpr);el.height=Math.round(rect.height*dpr);}
   const dt=lastTime.current?Math.min((time-lastTime.current)/1000,.06):0;lastTime.current=time;
   engine.advance(dt,running&&!drag.current,finishing&&!drag.current,speed);
   const ctx=el.getContext('2d')!;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=background;ctx.fillRect(0,0,rect.width,rect.height);
   const scale=Math.min(rect.width,rect.height)/(engine.extent(layers)*2);view.current={scale,x:rect.width/2,y:rect.height/2};ctx.translate(rect.width/2,rect.height/2);ctx.scale(scale,scale);
   engine.composite(ctx,layers);
   const active=engine.runtimes.get(selectedId);
   if(show&&active?.layer.visible)drawMechanism(ctx,active,scale,activePen);
   if(time-lastPulse.current>100){setSnapshots(engine.snapshots());lastPulse.current=time;}
   if(finishing&&!engine.hasWork())setFinishing(false);
   if(running&&engine.allComplete())setRunning(false);
   frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[engine,layers,selectedId,running,finishing,speed,show,background,activePen]);
 function change(id:string,patch:Partial<Layer>){setLayers(old=>editLayer(old,id,layer=>({...layer,...patch})));}
 function update(key:keyof Settings,value:unknown){setLayers(old=>editLayer(old,selectedId,layer=>({...layer,settings:{...layer.settings,[key]:value}})));setFinishing(false);setRunning(true);}
 function updatePens(edit:(pens:Pen[])=>Pen[]){setLayers(old=>editLayer(old,selectedId,layer=>({...layer,pens:edit(layer.pens)})));if(!drag.current){setFinishing(false);setRunning(true);}}
 function restartSelected(){engine.restart(selectedId);setSnapshots(engine.snapshots());setFinishing(false);setRunning(true);}
 function select(id:string){setSelectedId(id);setActivePen(0);}
 function add(index:number){const layer=createLayer(index,layers);setLayers([...layers,layer]);select(layer.id);setFinishing(false);setRunning(true);}
 function duplicate(){const layer=duplicateLayer(selected,layers);engine.copy(selectedId,layer);setLayers([...layers,layer]);select(layer.id);}
 function remove(){const next=removeLayer(layers,selectedId,selectedId);setLayers(next.layers);select(next.selectedId);}
 function move(id:string,index:number){setLayers(old=>moveLayer(old,id,index));}
 function applyPreset(index:number){engine.restart(selectedId);setLayers(old=>editLayer(old,selectedId,layer=>({...layer,settings:{...initialSettings,...presets[index]}})));setFinishing(false);setRunning(true);}
 function pointerPosition(e:React.PointerEvent<HTMLCanvasElement>):Point{const r=e.currentTarget.getBoundingClientRect(),v=view.current;return{x:(e.clientX-r.left-v.x)/v.scale,y:(e.clientY-r.top-v.y)/v.scale};}
 function pointerDown(e:React.PointerEvent<HTMLCanvasElement>){
  const r=engine.runtimes.get(selectedId);if(!show||!r||!selected.visible)return;
  const p=pointerPosition(e),pose=poseAt(r.track,r.mesh.gear,r.distance,s.outside);let best=-1,min=24/view.current.scale;
  pens.forEach((pen,i)=>{const q=penAt(pose,r.mesh.gear,pen),d=Math.hypot(p.x-q.x,p.y-q.y);if(d<min){min=d;best=i;}});
  if(best>=0){setActivePen(best);drag.current={id:selectedId,running,finishing};engine.draggingLayer=selectedId;setRunning(false);setFinishing(false);e.currentTarget.setPointerCapture(e.pointerId);}
 }
 function pointerMove(e:React.PointerEvent<HTMLCanvasElement>){
  if(!drag.current)return;const r=engine.runtimes.get(drag.current.id);if(!r)return;
  const p=pointerPosition(e),pose=poseAt(r.track,r.mesh.gear,r.distance,r.layer.settings.outside),q=rotate({x:p.x-pose.center.x,y:p.y-pose.center.y},-pose.angle);
  let x=q.x/r.mesh.gear.a,y=q.y/r.mesh.gear.b;const length=Math.hypot(x,y);if(length>.98){x*=.98/length;y*=.98/length;}
  updatePens(old=>old.map((pen,i)=>i===activePen?{...pen,x,y}:pen));
 }
 function pointerUp(){const current=drag.current;if(current){engine.restart(current.id);engine.draggingLayer=null;drag.current=null;setRunning(current.running);setFinishing(current.finishing);setSnapshots(engine.snapshots());}}
 function exportPNG(){
  const out=document.createElement('canvas');out.width=out.height=2048;const c=out.getContext('2d')!;c.fillStyle=background;c.fillRect(0,0,2048,2048);
  const scale=2048/(engine.extent(layers)*2);c.translate(1024,1024);c.scale(scale,scale);engine.composite(c,layers);
  out.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='orbit-layered-study.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 }
 const slider=(label:string,key:keyof Settings,min:number,max:number,step=1,inputMax=max)=><NumericSlider label={label} name={key} min={min} max={max} step={step} inputMax={inputMax} value={Number(s[key])} onChange={value=>update(key,value)}/>;
 const playing=running||finishing;
 const status=!selected.visible?'Selected layer hidden':checking?'Checking clearance…':progress===1?'Drawing complete':!clearance?.fits?'Contact needs adjustment':finishing?'Finishing visible layers…':running?'Following the curve':'A moment of stillness';
 return <div className="app">
  <header><a className="brand" href="/">✳ <span>orbit</span></a><div className="project">An exploration in motion <span>LAYERED STUDY · {String(layers.length).padStart(2,'0')}</span></div><button onClick={exportPNG}>↓ <span>Save PNG</span></button></header>
  <main><section className="workspace">
   <div className="canvas-top"><span><i/> MOTION LAB</span><span className="selected-layer-caption">{selected.name} · {s.shape.toLowerCase()} path</span></div>
   <div className="canvas-wrap"><canvas ref={canvas} aria-label="Live pattern canvas with layered artwork, rolling gear, and draggable pen points" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}/><div className="canvas-caption">{!selected.visible?'This layer is hidden. Show it to edit pens.':show?'Drag a colored point to move a pen on the selected layer.':'The mechanism is hidden. Let the lines speak.'}</div></div>
   <div className="transport"><button className="play" disabled={!playing&&!canFinish} onClick={()=>{if(finishing){setFinishing(false);setRunning(false);}else setRunning(!running);}}>{playing?'Ⅱ Pause':'▶ Play'}</button><button title="Restart selected layer" aria-label="Restart selected layer" onClick={restartSelected}>↺</button><div className="progress"><div><span>{status}</span><span>{(progress*s.turns).toFixed(1)} / {s.turns} laps</span></div><progress aria-label="Selected layer progress" value={progress} max={1}/></div><label className="speed">Speed<select aria-label="Drawing speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.25,.5,1,2,4,8,16,32,64].map(n=><option key={n} value={n}>{n}×</option>)}</select></label><button disabled={!finishing&&!canFinish} title="Finish all unfinished visible layers" onClick={()=>{setFinishing(!finishing);setRunning(false);}}>{finishing?'Cancel finish':'Finish'}</button></div>
   <div className="underbar"><label><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Show mechanism</label><span>{mesh?`${mesh.trackCount} : ${mesh.gearCount} teeth · `:''}playback controls visible layers</span></div>
  </section><aside className={mobileOpen?'open':''}><button className="sheet-handle" onClick={()=>setMobileOpen(!mobileOpen)}>Explore your pattern {mobileOpen?'⌄':'⌃'}</button><div className="panel-body">
   <LayerPanel layers={layers} selectedId={selectedId} snapshots={snapshots} engine={engine} select={select} add={add} duplicate={duplicate} remove={remove} move={move} edit={change}/>
   <section className="control-section preset-section"><div className="section-title"><span>01 / START SOMEWHERE</span><span>↗</span></div><h2>A small change.<br/>An entirely new pattern.</h2><p className="editing-layer">Editing <strong>{selected.name}</strong></p><div className="presets">{presets.map((p,i)=><button key={p.name} onClick={()=>applyPreset(i)}><span className={'preset-art art'+i}>✳</span><span>{p.name}<small>{p.label}</small></span></button>)}</div></section>
   <section className="control-section"><div className="section-title">02 / THE MECHANISM</div><label className="field-title">Fixed path</label><div className="shape-grid">{shapes.map((shape,i)=><button className={s.shape===shape?'selected':''} key={shape} onClick={()=>update('shape',shape)}><span>{icons[i]}</span>{shape}</button>)}</div><label className="field-title">Moving gear</label><div className="segmented">{['Circle','Oval'].map(g=><button className={s.gear===g?'selected':''} key={g} onClick={()=>update('gear',g)}>{g==='Circle'?'◯':'⬭'} {g}</button>)}</div><label className="field-title">Contact</label><div className="segmented"><button className={!s.outside?'selected':''} onClick={()=>update('outside',false)}>Inside</button><button className={s.outside?'selected':''} onClick={()=>update('outside',true)}>Outside</button></div>
    {slider('Gear radius','size',8,240)}<p className="mesh-readout" role="status">{mesh?`${mesh.trackCount} path teeth · ${mesh.gearCount} gear teeth`: 'Preparing mechanism…'}<br/>{mesh?`Actual radius ${mesh.gear.a.toFixed(2)} · pitch ${mesh.pitch.toFixed(2)}`:''}</p>{slider('Tooth spacing','toothPitch',4,36)}{s.gear==='Oval'&&slider('Oval aspect ratio','aspect',.2,1,.01)}{!['Circle','Oval','Flower'].includes(s.shape)&&slider('Corner rounding','rounding',.02,.45,.01)}{['Star','Flower','Rounded polygon'].includes(s.shape)&&slider('Points / petals','detail',3,16)}{slider('Revolutions','turns',1,250,1,MAX_REVOLUTIONS)}<div className="cycle-control"><span>Full cycle: {cycleLaps} {cycleLaps===1?'lap':'laps'}</span><button disabled={!mesh} onClick={()=>update('turns',cycleLaps)}>Use full cycle</button></div><p className="control-hint">Type up to 10,000 laps. Increasing the duration continues this layer’s drawing.</p>
    {clearance?.state==='error'&&<div className="warning" role="status">Couldn’t check contact. Change a mechanism setting to retry.</div>}{clearance?.state==='ready'&&!clearance.fits&&<div className="warning" role="status">{clearance.pitchFits?'The teeth have insufficient clearance. Try finer tooth spacing, a rounder gear, or a smaller radius.':'This gear intersects the path. Reduce its radius, increase corner rounding, or try outside contact.'} This layer is paused.</div>}
   </section>
   <section className="control-section"><div className="section-title">03 / MAKE YOUR MARK</div><div className="pen-list">{pens.map((pen,i)=><div className={'pen-row '+(activePen===i?'active':'')} key={i}><button onClick={()=>setActivePen(i)}>Pen {String(i+1).padStart(2,'0')}</button><input aria-label={'Pen '+(i+1)+' color'} type="color" value={pen.color} onChange={e=>updatePens(old=>old.map((p,j)=>i===j?{...p,color:e.target.value}:p))}/><button aria-label={'Remove pen '+(i+1)} disabled={pens.length===1} onClick={()=>{updatePens(old=>old.filter((_,j)=>j!==i));setActivePen(0);}}>×</button></div>)}</div><button className="add-pen" disabled={pens.length>=6} onClick={()=>{updatePens(old=>[...old,{x:.3,y:-.5,color:['#9c7baf','#c89d4a','#5d8971','#457caa'][Math.max(0,old.length-2)%4]}]);setActivePen(pens.length);}}>＋ Add a pen</button><label className="background">Paper color<input aria-label="Paper color" type="color" value={background} onChange={e=>setBackground(e.target.value)}/></label><details><summary>About this motion proof</summary><p>Each layer has its own mechanism, pens, and drawing progress. Play and Finish affect unfinished visible layers. Hidden layers pause; only the selected layer’s mechanism is shown.</p><p>Both outlines use equal tooth spacing and whole tooth counts. Gear size snaps to the closest compatible count. Noncircular tooth contact and sampled clearance checks remain approximate. Project saving and undo are not implemented yet.</p></details></section>
  </div></aside></main>
 </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
