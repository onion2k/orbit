import {poseAt,penAt,TAU} from './geometry';
import type {Runtime} from './LayerEngine';
export function drawMechanism(ctx:CanvasRenderingContext2D,r:Runtime,scale:number,activePen:number){
 const {track,mesh,layer,clearance}=r,s=layer.settings,gear=mesh.gear,okay=clearance.fits||clearance.state==='checking';
 ctx.save();ctx.lineWidth=1.1/scale;ctx.strokeStyle='#829079';ctx.fillStyle='#dfe4d41a';
 if(s.outside){ctx.fill(r.fixed);ctx.stroke(r.fixed);}else{const ring=new Path2D();ring.rect(-1024,-1024,2048,2048);ring.addPath(r.fixed);ctx.fill(ring,'evenodd');ctx.stroke(r.fixed);}
 ctx.restore();ctx.lineWidth=.7/scale;ctx.strokeStyle='#a2a69b66';ctx.setLineDash([3/scale,5/scale]);ctx.beginPath();track.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.stroke();ctx.setLineDash([]);
 const pose=poseAt(track,gear,r.distance,s.outside);ctx.save();ctx.translate(pose.center.x,pose.center.y);ctx.rotate(pose.angle);ctx.strokeStyle=okay?'#728478':'#b75b46';ctx.lineWidth=1.3/scale;ctx.fillStyle=okay?'#e1e8d8d9':'#efb8a94d';ctx.fill(r.moving);ctx.stroke(r.moving);
 ctx.strokeStyle='#72847855';ctx.setLineDash([2/scale,3/scale]);ctx.beginPath();ctx.ellipse(0,0,gear.a,gear.b,0,0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(4,0);ctx.moveTo(0,-4);ctx.lineTo(0,4);ctx.stroke();ctx.restore();
 layer.pens.forEach((pen,i)=>{const p=penAt(pose,gear,pen);ctx.strokeStyle=pen.color+'80';ctx.beginPath();ctx.moveTo(pose.center.x,pose.center.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.fillStyle=pen.color;ctx.beginPath();ctx.arc(p.x,p.y,(i===activePen?6:4)/scale,0,TAU);ctx.fill();ctx.strokeStyle='#ffffff';ctx.lineWidth=2/scale;ctx.stroke();});
 ctx.fillStyle='#6e8575';ctx.beginPath();ctx.arc(pose.point.x,pose.point.y,3/scale,0,TAU);ctx.fill();
}
