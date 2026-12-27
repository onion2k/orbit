import type {Runtime} from './LayerEngine';

export function drawLayerThumbnail(c:CanvasRenderingContext2D,runtime:Runtime){
 // Paths and pens must come from the same runtime snapshot. React may have
 // committed new layer props before the engine has synchronized a pen edit.
 const {layer,mesh,paths}=runtime;
 c.clearRect(0,0,96,96);c.save();c.translate(48,48);
 const extent=310+(layer.settings.outside?mesh.gear.a*2:0);
 c.scale(48/extent,48/extent);c.lineWidth=2;
 for(let i=0;i<paths.length;i++){
  c.strokeStyle=layer.pens[i].color;c.beginPath();
  paths[i].forEach((p,j)=>j?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();
 }
 c.restore();
}
