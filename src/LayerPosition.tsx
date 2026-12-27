import {useEffect,useState} from 'react';
import type {Point} from './geometry';
function Coordinate({label,value,onChange}:{label:string;value:number;onChange:(value:number)=>void}){
 const[draft,setDraft]=useState(String(value));useEffect(()=>setDraft(String(value)),[value]);
 return <label>{label}<input aria-label={'Ring '+label+' position'} type="number" inputMode="decimal" value={draft} min={-50000} max={50000} step={1} onChange={e=>setDraft(e.target.value)} onBlur={e=>{const text=e.target.value,n=Number(text);if(text.trim()&&Number.isFinite(n))onChange(n);else setDraft(String(value));}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape'){e.currentTarget.value=String(value);setDraft(String(value));e.currentTarget.blur();}}}/></label>;
}
export function LayerPosition({position,onChange,centerInView}:{position:Point;onChange:(point:Point)=>void;centerInView:()=>void}){
 return <section className="ring-position" aria-label="Ring position"><div className="section-title">RING POSITION</div><div className="coordinate-fields"><Coordinate label="X" value={position.x} onChange={x=>onChange({...position,x})}/><Coordinate label="Y" value={position.y} onChange={y=>onChange({...position,y})}/></div><button onClick={centerInView}>Center ring in view</button></section>;
}
