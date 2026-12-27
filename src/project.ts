import type {Layer,Palette} from './layers';
import {appearanceOf,defaultAppearance,DEFAULT_SAND_COLOR} from './appearance';
import {positionOf,type Viewport,type GridSettings} from './placement';
export const AUTOSAVE_KEY='orbit.project.autosave.v1';
export type Project={format:'orbit-project';version:1;savedAt:string;layers:Layer[];palettes?:Palette[];distances:Record<string,number>;selectedId:string;background:string;sandColor:string;show:boolean;speed:number;viewAngle:'overhead';viewport:Viewport;grid:GridSettings};
const object=(v:unknown):Record<string,any>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Expected an object.');return v as Record<string,any>;};
const number=(v:unknown,min:number,max:number)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error('A number is outside its supported range.');return v;};
const bool=(v:unknown)=>{if(typeof v!=='boolean')throw Error('Expected a true or false value.');return v;};
const text=(v:unknown,max=200)=>{if(typeof v!=='string'||!v.length||v.length>max)throw Error('Invalid text.');return v;};
const choice=<T extends string>(v:unknown,values:readonly T[]):T=>{if(!values.includes(v as T))throw Error('An option is not supported.');return v as T;};
const color=(v:unknown)=>{if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Invalid color.');return v;};
function colors(value:unknown,min:number,max:number){
 if(!Array.isArray(value)||value.length<min||value.length>max)throw Error('Invalid number of colours.');
 return value.map(color);
}
function readPalettes(value:unknown):Palette[]{
 if(!Array.isArray(value)||value.length>50)throw Error('Invalid palette library.');
 return value.map(item=>{
  const palette=object(item);
  return {name:text(palette.name,40),colors:colors(palette.colors,2,6)};
 });
}
const point=(v:unknown)=>{const p=object(v);return{x:number(p.x,-50000,50000),y:number(p.y,-50000,50000)};};
export function parseProject(source:string):Project{
 if(source.length>2_000_000)throw Error('This project file is too large.');
 const p=object(JSON.parse(source));if(p.format!=='orbit-project'||p.version!==1)throw Error('This is not a supported Orbit project file.');
 if(!Array.isArray(p.layers)||p.layers.length<1||p.layers.length>100)throw Error('Projects must have between 1 and 100 layers.');
 const ids=new Set<string>();
 const layers:Layer[]=p.layers.map(value=>{
  const l=object(value),s=object(l.settings),a=object(l.appearance??appearanceOf(l as Layer)),id=text(l.id);
  if(ids.has(id))throw Error('Duplicate layer identifiers.');ids.add(id);
  if(!Array.isArray(l.pens)||l.pens.length<1||l.pens.length>6)throw Error('Each layer needs between 1 and 6 pens.');
  return{id,name:text(l.name),settings:{shape:choice(s.shape,['Circle','Oval','Square','Rectangle','Triangle','Rounded polygon','Star','Flower']),gear:choice(s.gear,['Circle','Oval']),size:number(s.size,8,240),aspect:number(s.aspect,.2,1),outside:bool(s.outside),turns:number(s.turns,1,10000),detail:number(s.detail,3,16),rounding:number(s.rounding,.02,.45),toothPitch:number(s.toothPitch??18,4,36)},pens:l.pens.map((value:unknown)=>{const pen=object(value);const x=number(pen.x,-1,1),y=number(pen.y,-1,1);if(Math.hypot(x,y)>1.001)throw Error('A pen is outside its gear.');return{x,y,color:color(pen.color),...(pen.stops!==undefined&&{stops:colors(pen.stops,1,5)})};}),position:point(l.position??positionOf(l as Layer)),visible:bool(l.visible),opacity:number(l.opacity,0,1),started:l.started===undefined?true:bool(l.started),appearance:{kind:choice(a.kind,['ink','sand','wire'])==='sand'?'sand':'ink',rakeWidth:number(a.rakeWidth??(a.grooveWidth===undefined?defaultAppearance.rakeWidth:Math.min(64,number(a.grooveWidth,1,16)*3.75)),1,64),grooveDepth:number(a.grooveDepth??defaultAppearance.grooveDepth,.2,2)}};
 });
 const distances:Record<string,number>=Object.create(null),d=object(p.distances);for(const layer of layers){distances[layer.id]=number(d[layer.id]??0,0,100_000_000);if(layer.started===false&&distances[layer.id]!==0)throw Error('A blank layer cannot contain a drawing.');}
 // Version 1 files may contain the retired tilted view; restore them overhead.
 if(p.viewAngle!==undefined)choice(p.viewAngle,['overhead','tilted']);
 const v=object(p.viewport),g=object(p.grid),selectedId=text(p.selectedId);if(!ids.has(selectedId))throw Error('The selected layer is missing.');
 return{format:'orbit-project',version:1,savedAt:text(p.savedAt),layers,...(p.palettes!==undefined&&{palettes:readPalettes(p.palettes)}),distances,selectedId,background:color(p.background),sandColor:color(p.sandColor??DEFAULT_SAND_COLOR),show:bool(p.show),speed:number(p.speed,.25,64),viewAngle:'overhead',viewport:{center:point(v.center),extent:number(v.extent,40,50000)},grid:{visible:bool(g.visible),snap:bool(g.snap),size:number(g.size,1,1000)}};
}
export function serializeProject(project:Project){return JSON.stringify(project,null,2);}
export function readAutosave():{project:Project|null;error:string}{
 try{const saved=localStorage.getItem(AUTOSAVE_KEY);return{project:saved?parseProject(saved):null,error:''};}
 catch{return{project:null,error:'Autosave could not be restored. You can still open a project file.'};}
}
