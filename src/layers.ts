import type {Point,Settings} from './geometry';
import {defaultAppearance,type Appearance} from './appearance';
export type Palette={name:string;colors:string[]};
// The primary ink is the first stop. Solid pens have no additional stops.
export type Pen=Point&{color:string;stops?:string[]};
export const inks=(pen:Pen)=>[pen.color,...(pen.stops??[])];
// Match the GPU's linear-light interpolation in the pen handles and thumbnails.
export function inkAt(pen:Pen,progress:number){
 if(!pen.stops)return pen.color;
 const t=Math.max(0,Math.min(1,progress))*pen.stops.length;
 const i=Math.min(Math.floor(t),pen.stops.length-1);
 const from=i===0?pen.color:pen.stops[i-1],to=pen.stops[i];
 const linear=(v:number)=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
 return '#'+[1,3,5].map(offset=>{
  const channel=(hex:string)=>linear(parseInt(hex.slice(offset,offset+2),16)/255);
  const v=channel(from)*(1-(t-i))+channel(to)*(t-i);
  const srgb=v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
  return Math.round(srgb*255).toString(16).padStart(2,'0');
 }).join('');
}
export type Layer={id:string;name:string;settings:Settings;pens:Pen[];visible:boolean;opacity:number;appearance?:Appearance;position?:Point;started?:boolean};
export const initialSettings:Settings={shape:'Circle',gear:'Circle',size:54,aspect:.65,outside:false,turns:9,detail:5,rounding:.22,toothPitch:18};
export const presets=[
 {name:'Classic rosette',label:'A little rotational harmony',shape:'Circle',size:54,gear:'Circle',turns:9},
 {name:'Oval study',label:'An unexpected rhythm',shape:'Oval',size:36,gear:'Oval',turns:8},
 {name:'Soft geometry',label:'A square, softened',shape:'Square',size:24,gear:'Circle',turns:12},
 {name:'Petal dance',label:'Follow a flowering path',shape:'Flower',size:16,gear:'Circle',turns:10,toothPitch:10}
]as const;
const palettes=[['#b75b46','#426f72'],['#9c7baf','#c89d4a'],['#457caa','#5d8971'],['#b75b46','#9c7baf']];
export function uniqueName(name:string,layers:Layer[]){
 let result=name,count=2;
 while(layers.some(layer=>layer.name===result))result=`${name} ${count++}`;
 return result;
}
export function createLayer(index=0,layers:Layer[]=[]):Layer{
 const preset=presets[index],colors=palettes[layers.length%palettes.length];
 return {id:crypto.randomUUID(),name:uniqueName(preset.name,layers),settings:{...initialSettings,...preset},pens:[{x:.72,y:0,color:colors[0]},{x:.45,y:.3,color:colors[1]}],visible:true,opacity:1,appearance:{...defaultAppearance},position:{x:0,y:0},started:true};
}
export function createBlankLayer(layers:Layer[]=[]):Layer{
 const layer=createLayer(0,layers);return {...layer,name:uniqueName('Blank layer',layers),started:false};
}
export function duplicateLayer(source:Layer,layers:Layer[]):Layer{
 return {...source,id:crypto.randomUUID(),name:uniqueName(`${source.name} copy`,layers),settings:{...source.settings},position:source.position?{...source.position}:undefined,pens:source.pens.map(pen=>({...pen,...(pen.stops&&{stops:[...pen.stops]})})),appearance:source.appearance?{...source.appearance}:undefined};
}
export function editLayer(layers:Layer[],id:string,edit:(layer:Layer)=>Layer){
 return layers.map(layer=>layer.id===id?edit(layer):layer);
}
export function moveLayer(layers:Layer[],id:string,index:number){
 const from=layers.findIndex(layer=>layer.id===id);
 if(from<0)return layers;
 const to=Math.max(0,Math.min(layers.length-1,index));
 if(to===from)return layers;
 const result=[...layers],removed=result.splice(from,1)[0];result.splice(to,0,removed);return result;
}
export function removeLayer(layers:Layer[],id:string,selectedId:string){
 if(layers.length===1)return {layers,selectedId};
 const index=layers.findIndex(layer=>layer.id===id);if(index<0)return {layers,selectedId};const remaining=layers.filter(layer=>layer.id!==id);
 return {layers:remaining,selectedId:selectedId===id?remaining[Math.min(index,remaining.length-1)].id:selectedId};
}
export function geometryKey(settings:Settings){
 const {shape,gear,size,aspect,outside,detail,rounding}=settings;
 return JSON.stringify({shape,gear,size,aspect,outside,detail,rounding,toothPitch:settings.toothPitch??18});
}
export function layerEditKind(before:Layer,after:Layer){
 if(geometryKey(before.settings)!==geometryKey(after.settings)||before.pens.length!==after.pens.length||before.pens.some((p,i)=>p.x!==after.pens[i].x||p.y!==after.pens[i].y))return 'restart';
 return before.settings.turns!==after.settings.turns?'duration':'none';
}
