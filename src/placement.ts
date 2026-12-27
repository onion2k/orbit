import type {Point} from './geometry';
import type {Layer} from './layers';
export type Bounds={minX:number;minY:number;maxX:number;maxY:number};
export type Viewport={center:Point;extent:number};
export type GridSettings={visible:boolean;snap:boolean;size:number};
export const initialViewport:Viewport={center:{x:0,y:0},extent:310};
export const initialGrid:GridSettings={visible:false,snap:false,size:25};
export function positionOf(layer:Layer):Point{return layer.position??{x:0,y:0};}
export function cleanPoint(point:Point):Point{
 const clean=(value:number)=>{const rounded=Math.round(Math.max(-50_000,Math.min(50_000,value))*100)/100;return rounded===0?0:rounded;};
 return {x:clean(point.x),y:clean(point.y)};
}
export function snapPoint(point:Point,grid:GridSettings):Point{
 if(!grid.snap)return cleanPoint(point);
 const size=Math.max(1,grid.size);return cleanPoint({x:Math.round(point.x/size)*size,y:Math.round(point.y/size)*size});
}
export function translateBounds(bounds:Bounds,position:Point):Bounds{return{minX:bounds.minX+position.x,minY:bounds.minY+position.y,maxX:bounds.maxX+position.x,maxY:bounds.maxY+position.y};}
export function mergeBounds(bounds:Bounds[]):Bounds|null{
 if(!bounds.length)return null;return{minX:Math.min(...bounds.map(b=>b.minX)),minY:Math.min(...bounds.map(b=>b.minY)),maxX:Math.max(...bounds.map(b=>b.maxX)),maxY:Math.max(...bounds.map(b=>b.maxY))};
}
export function fitViewport(bounds:Bounds|null,aspect=1):Viewport{
 if(!bounds)return{center:{...initialViewport.center},extent:initialViewport.extent};
 const halfWidth=(bounds.maxX-bounds.minX)/2,halfHeight=(bounds.maxY-bounds.minY)/2;
 return{center:{x:(bounds.minX+bounds.maxX)/2,y:(bounds.minY+bounds.maxY)/2},extent:Math.max(40,Math.min(50_000,Math.max(halfWidth/Math.max(1,aspect),halfHeight/Math.max(1,1/aspect))*1.1+24))};
}
export function zoomViewport(viewport:Viewport,factor:number,anchor=viewport.center):Viewport{
 const extent=Math.max(40,Math.min(50_000,viewport.extent*factor)),ratio=extent/viewport.extent;
 return{center:{x:anchor.x+(viewport.center.x-anchor.x)*ratio,y:anchor.y+(viewport.center.y-anchor.y)*ratio},extent};
}
export function gridSegments(viewport:Viewport,aspect:number,spacing:number){
 const reach=viewport.extent*Math.max(1,aspect,1/aspect)*1.6;let step=Math.max(1,spacing);
 while(reach*2/step>180)step*=2;
 const minor:Point[]=[],major:Point[]=[];
 const minX=Math.floor((viewport.center.x-reach)/step),maxX=Math.ceil((viewport.center.x+reach)/step),minY=Math.floor((viewport.center.y-reach)/step),maxY=Math.ceil((viewport.center.y+reach)/step);
 for(let index=minX;index<=maxX;index++){const target=index%5===0?major:minor;target.push({x:index*step,y:minY*step},{x:index*step,y:maxY*step});}
 for(let index=minY;index<=maxY;index++){const target=index%5===0?major:minor;target.push({x:minX*step,y:index*step},{x:maxX*step,y:index*step});}
 return{minor,major,step};
}

export function pinchViewport(viewport:Viewport,startDistance:number,distance:number,anchor:Point,midpointDelta:Point):Viewport{
 const zoomed=zoomViewport(viewport,Math.max(1,startDistance)/Math.max(1,distance),anchor),ratio=zoomed.extent/viewport.extent;
 return{...zoomed,center:cleanPoint({x:zoomed.center.x-midpointDelta.x*ratio,y:zoomed.center.y-midpointDelta.y*ratio})};
}
