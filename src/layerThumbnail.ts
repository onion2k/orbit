import {inkAt} from './layers';
import type {Runtime} from './LayerEngine';

export function drawLayerThumbnail(c:CanvasRenderingContext2D,runtime:Runtime){
 // Paths and pens must come from the same runtime snapshot. React may have
 // committed new layer props before the engine has synchronized a pen edit.
 const {layer,mesh,paths}=runtime;
 c.clearRect(0,0,96,96);c.save();c.translate(48,48);
 const extent=310+(layer.settings.outside?mesh.gear.a*2:0);
 c.scale(48/extent,48/extent);c.lineWidth=2;
 for(let i=0;i<paths.length;i++){
  const pen=layer.pens[i],path=paths[i];
  if(pen.stops&&layer.appearance?.kind!=='sand'){
   const steps=Math.ceil(Math.min(runtime.total,runtime.cycleDistance)/runtime.sampleStep);
   const stride=Math.max(1,Math.ceil(steps/96));
   for(let j=0;j<path.length-1;j+=stride){
    c.strokeStyle=inkAt(pen,j/steps);c.beginPath();c.moveTo(path[j].x,path[j].y);
    for(let k=j+1;k<=j+stride&&k<path.length;k++)c.lineTo(path[k].x,path[k].y);
    c.stroke();
   }
   continue;
  }
  c.strokeStyle=pen.color;c.beginPath();
  paths[i].forEach((p,j)=>j?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();
 }
 c.restore();
}
