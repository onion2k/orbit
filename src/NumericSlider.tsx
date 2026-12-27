import {useEffect,useState,type KeyboardEvent} from 'react';
type Props={label:string;name:string;value:number;min:number;max:number;step?:number;inputMax?:number;onChange:(value:number)=>void};
export function NumericSlider({label,name,value,min,max,step=1,inputMax=max,onChange}:Props){
 const[draft,setDraft]=useState(String(value));
 useEffect(()=>setDraft(String(value)),[value]);
 const commit=(text:string)=>{
  if(!text.trim()||!Number.isFinite(Number(text))){setDraft(String(value));return;}
  const next=Number((Math.max(min,Math.min(inputMax,Math.round(Number(text)/step)*step))).toFixed(4));
  setDraft(String(next));if(next!==value)onChange(next);
 };
 function keyDown(event:KeyboardEvent<HTMLInputElement>){
  if(event.key==='Enter')event.currentTarget.blur();
  if(event.key==='Escape'){event.currentTarget.value=String(value);setDraft(String(value));event.currentTarget.blur();}
 }
 return <div className="numeric-slider"><div className="numeric-slider-heading"><label htmlFor={'slider-'+name}>{label}</label><input className="exact-value" aria-label={label+' value'} type="number" inputMode={step<1?'decimal':'numeric'} min={min} max={inputMax} step={step} value={draft} onChange={event=>setDraft(event.target.value)} onBlur={event=>commit(event.currentTarget.value)} onKeyDown={keyDown}/></div><input id={'slider-'+name} aria-label={label} type="range" min={min} max={Math.max(max,value)} step={step} value={value} onChange={event=>onChange(Number(event.target.value))}/></div>;
}
