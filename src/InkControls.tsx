import {useState} from 'react';
import {inks,type Pen,type Palette} from './layers';
import {Icon} from './Icon';

const presets:Palette[]=[
 {name:'Dusk',colors:['#24367a','#8752bb','#ed5780','#f69b37']},
 {name:'Lagoon',colors:['#103970','#007ea7','#00b9a5','#9cca56']},
 {name:'Ember',colors:['#641341','#ce3648','#fd7226','#e7ad1e']},
 {name:'Iris',colors:['#342373','#634ae2','#b643b6','#387ad9','#342373']},
 {name:'Forest',colors:['#103d46','#257955','#91a440','#c4862c']},
];
type Props={
 pens:Pen[];active:number;select:(index:number)=>void;change:(pens:Pen[])=>void;
 palettes:Palette[];save:(palettes:Palette[])=>void;sand:boolean;
};
export function InkControls({pens,active,select,change,palettes,save,sand}:Props){
 const [name,setName]=useState('');
 const [choice,setChoice]=useState('Dusk');
 const all=[...palettes,...presets];
 const palette=all.find(p=>p.name===choice)??all[0];
 const colors=inks(pens[active]);
 const gradient=colors.length>1;
 const candidate=gradient?colors:pens.map(p=>p.color);
 const label=name.trim();
 const duplicate=all.some(p=>p.name.toLowerCase()===label.toLowerCase());
 function apply([color,...rest]:string[]){
  change(pens.map((p,i)=>i===active?{...p,color,stops:rest.length?rest:undefined}:p));
 }
 const target=<label className="ink-target">Ink for
  <select aria-label="Ink pen" value={active} onChange={e=>select(+e.target.value)}>
   {pens.map((_,i)=><option key={i} value={i}>Pen {i+1}</option>)}
  </select>
 </label>;
 const note=sand&&<p className="control-hint">Switch to Ink in Pattern to see these colours.</p>;
 return <>
  <section className="control-section ink-editor" data-group="Colour" aria-label="Pen colour">
   <div className="ink-head">{target}<div className="segmented">
    <button aria-pressed={!gradient} className={!gradient?'selected':''} onClick={()=>apply([colors[0]])}>Solid</button>
    <button aria-pressed={gradient} className={gradient?'selected':''} onClick={()=>!gradient&&apply([colors[0],colors[0]==='#007aff'?'#ed5780':'#007aff'])}>Gradient</button>
   </div></div>
   <div className="ink-preview" style={{background:gradient?'linear-gradient(to right in srgb-linear,'+colors.join(',')+')':colors[0]}}/>
   <div className="ink-stops">{colors.map((color,i)=><div key={i}>
    <input type="color" value={color} aria-label={'Ink colour '+(i+1)} onChange={e=>apply(colors.map((c,j)=>j===i?e.target.value:c))}/>
    {colors.length>2&&<button aria-label={'Remove colour '+(i+1)} onClick={()=>apply(colors.filter((_,j)=>j!==i))}><Icon name="minus" size={16}/></button>}
   </div>)}</div>
   {gradient&&<div className="ink-actions">
    <button disabled={colors.length===6} onClick={()=>apply([...colors,palette.colors.find(c=>!colors.includes(c))??(colors.at(-1)==='#007aff'?'#ed5780':'#007aff')])}>Add colour</button>
    <button onClick={()=>apply([...colors].reverse())}>Reverse</button>
   </div>}
   {note||<p className="control-hint">{gradient?'Colours follow the drawing over one pattern cycle.':'Choose a colour or try a gradient from Palettes.'}</p>}
  </section>
  <section className="control-section ink-editor" data-group="Palettes" aria-label="Palettes">
   <div className="ink-head">{target}<select aria-label="Palette" value={palette.name} onChange={e=>setChoice(e.target.value)}>
    {palettes.length>0&&<optgroup label="This project">{palettes.map((p,i)=><option key={i}>{p.name}</option>)}</optgroup>}
    <optgroup label="Built in">{presets.map(p=><option key={p.name}>{p.name}</option>)}</optgroup>
   </select>{palettes.includes(palette)&&<button className="delete-palette" aria-label="Delete palette" onClick={()=>save(palettes.filter(p=>p!==palette))}><Icon name="trash" size={17}/></button>}</div>
   <div className="palette-strip">{palette.colors.map((color,i)=><button key={i} aria-label={'Use solid '+color} style={{background:color}} onClick={()=>apply([color])}/>)}</div>
   <div className="ink-actions">
    <button onClick={()=>apply(palette.colors)}>Use gradient</button>
    <button disabled={pens.length<2} onClick={()=>change(pens.map((p,i)=>({...p,color:palette.colors[i%palette.colors.length],stops:undefined})))}>Across pens</button>
   </div>
   {note}
   <form onSubmit={e=>{
    e.preventDefault();
    if(!label||duplicate||candidate.length<2||palettes.length>=50)return;
    save([...palettes,{name:label,colors:candidate}]);setChoice(label);setName('');
   }}>
    <label htmlFor="palette-name">{gradient?'Save current gradient':candidate.length>1?'Save pen colours':'Add a pen or gradient to save a palette'}</label>
    <div className="ink-head"><input id="palette-name" aria-label="Palette name" placeholder="Palette name" maxLength={40} value={name} onChange={e=>setName(e.target.value)}/>
    <button disabled={!label||duplicate||candidate.length<2||palettes.length>=50}>Save</button></div>
    {duplicate&&<small>Choose a different name.</small>}
    {palettes.length>=50&&<small>This project has reached 50 palettes.</small>}
   </form>
  </section>
 </>;
}
