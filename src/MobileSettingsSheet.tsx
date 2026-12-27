import {useEffect,useRef,useState,type PointerEvent,type KeyboardEvent,type ReactNode,type RefObject,type CSSProperties} from 'react';
import {Icon} from './Icon';

const mobileQuery='(max-width:760px), (max-height:500px) and (max-width:1000px)';
const groups = {
 Layers: ['Stack','Edit','Position','Grid'],
 Pattern: ['Path','Gear','Laps','Style'],
 Pens: ['Pens','Colour','Palettes'],
} as const;

type Props={panelRef:RefObject<HTMLElement|null>;title:keyof typeof groups;subtitle:string;onClose:()=>void;disabled:boolean;children:ReactNode};

export function MobileSettingsSheet({panelRef,title,subtitle,onClose,disabled,children}:Props){
 const [pages,setPages]=useState({Layers:'Stack',Pattern:'Path',Pens:'Pens'});
 const page=pages[title];
 const body=useRef<HTMLDivElement>(null);
 const [height,setHeight]=useState<number|null>(null),[expanded,setExpanded]=useState(false);
 const [metrics,setMetrics]=useState({min:168,max:700,value:384});
 const drag=useRef<{id:number;y:number;height:number}|null>(null);
 function bounds(){
  const panel=panelRef.current;
  const max=Math.max(0,panel?parseFloat(getComputedStyle(panel).maxHeight)||window.innerHeight:window.innerHeight);
  return{min:Math.min(168,max),max};
 }
 function resize(value:number){
  const {min,max}=bounds(),next=Math.round(Math.max(min,Math.min(max,value)));
  setHeight(next);setExpanded(next>window.innerHeight*.6);
 }
 useEffect(()=>{
  const panel=panelRef.current;if(!panel)return;
  function measure(){
   if(!matchMedia(mobileQuery).matches)return;
   const {min,max}=bounds(),value=Math.round(panel!.getBoundingClientRect().height);
   setMetrics(old=>old.min===min&&old.max===max&&old.value===value?old:{min,max,value});
  }
  function viewportChanged(){
   drag.current=null;
   const {min,max}=bounds();setHeight(old=>old===null?null:Math.max(min,Math.min(max,old)));measure();
  }
  const observer=new ResizeObserver(measure);observer.observe(panel);window.addEventListener('resize',viewportChanged);
  measure();return()=>{observer.disconnect();window.removeEventListener('resize',viewportChanged);};
 },[]);
 function pointerDown(event:PointerEvent<HTMLDivElement>){
  if(!matchMedia(mobileQuery).matches||!event.isPrimary||event.button!==0||(event.target as HTMLElement).closest('button'))return;
  event.preventDefault();
  drag.current={id:event.pointerId,y:event.clientY,height:panelRef.current!.getBoundingClientRect().height};
  event.currentTarget.setPointerCapture(event.pointerId);
 }
 function pointerMove(event:PointerEvent<HTMLDivElement>){
  const start=drag.current;if(!start||event.pointerId!==start.id)return;
  resize(start.height+start.y-event.clientY);
 }
 function pointerEnd(event:PointerEvent<HTMLDivElement>){
  if(drag.current?.id!==event.pointerId)return;
  drag.current=null;
  if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
 }
 function keyDown(event:KeyboardEvent<HTMLDivElement>){
  const {min,max}=bounds(),current=panelRef.current!.getBoundingClientRect().height;
  const value=event.key==='ArrowUp'?current+32:event.key==='ArrowDown'?current-32:event.key==='PageUp'?current+96:event.key==='PageDown'?current-96:event.key==='Home'?min:event.key==='End'?max:null;
  if(value===null)return;event.preventDefault();resize(value);
 }
 const style={'--settings-sheet-height':height===null?(expanded?'min(76dvh,700px)':undefined):`${height}px`} as CSSProperties;
 return <aside data-page={page} ref={panelRef} className="settings-panel" id="settings-panel" aria-label="Pattern settings" style={style}>
  <div className="settings-sheet-top" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd}>
   <div className="sheet-resize-handle" role="slider" tabIndex={0} aria-label="Settings panel height" aria-controls="settings-panel" aria-orientation="vertical" aria-valuemin={metrics.min} aria-valuemax={metrics.max} aria-valuenow={metrics.value} aria-valuetext={`${metrics.value} pixels high`} onKeyDown={keyDown}><span/></div>
   <div className="sheet-heading"><div><strong>{title}</strong><small>{subtitle}</small></div><div className="sheet-actions"><button className="sheet-expand" aria-label={expanded?'Reduce settings panel':'Expand settings panel'} aria-expanded={expanded} onClick={()=>{setHeight(null);setExpanded(!expanded);}}><Icon name={expanded?'collapse':'expand'}/></button><button className="sheet-close" aria-label="Close settings" onClick={onClose}><Icon name="close"/></button></div></div>
  </div>
  {groups[title].length>0&&<div className="sheet-pages" role="group" aria-label={title+' sections'}>
   {groups[title].map(name=><button key={name} aria-pressed={page===name} onClick={()=>{
    setPages({...pages,[title]:name});
    if(body.current)body.current.scrollTop=0;
   }}>{name}</button>)}
  </div>}
  <div ref={body} className="panel-body" inert={disabled}>{children}</div>
 </aside>;
}
