export type Point = {x:number;y:number};
export type Shape = 'Circle'|'Oval'|'Square'|'Rectangle'|'Triangle'|'Rounded polygon'|'Star'|'Flower';
export type Settings = {shape:Shape;gear:'Circle'|'Oval';size:number;aspect:number;outside:boolean;turns:number;detail:number;rounding:number;toothPitch?:number};
export const TAU=Math.PI*2;
export const rotate=(p:Point,a:number):Point=>({x:p.x*Math.cos(a)-p.y*Math.sin(a),y:p.x*Math.sin(a)+p.y*Math.cos(a)});
const mix=(a:Point,b:Point,t:number):Point=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function rawPath(s:Settings):Point[]{
 const points:Point[]=[];
 if(['Circle','Oval','Flower'].includes(s.shape)){
  for(let i=0;i<2048;i++){const t=i/2048*TAU;const r=s.shape==='Flower'?180*(1+.15*Math.cos(s.detail*t)):210;points.push({x:r*Math.cos(t),y:r*Math.sin(t)*(s.shape==='Oval'?.7:1)});}return points;
 }
 const n=s.shape==='Triangle'?3:s.shape==='Star'?s.detail*2:s.shape==='Rounded polygon'?s.detail:4;
 let vertices:Point[]=[];
 for(let i=0;i<n;i++){const t=i/n*TAU-Math.PI/2+(n===4?Math.PI/4:0);const r=s.shape==='Star'?(i%2?130:220):s.shape==='Triangle'?240:240;vertices.push({x:r*Math.cos(t)*(s.shape==='Rectangle'?1.2:1),y:r*Math.sin(t)*(s.shape==='Rectangle'?.72:1)});}
 // Repeated corner cutting gives a smooth, closed contact surface.
 const strength=s.rounding;
 for(let j=0;j<7;j++){const next:Point[]=[];for(let i=0;i<vertices.length;i++){next.push(mix(vertices[i],vertices[(i+1)%vertices.length],strength),mix(vertices[i],vertices[(i+1)%vertices.length],1-strength));}vertices=next;}
 return vertices;
}
export type Track={points:Point[];lengths:number[];length:number};
export function makeTrack(s:Settings):Track{const points=rawPath(s);const lengths=[0];for(let i=1;i<=points.length;i++){const a=points[i-1],b=points[i%points.length];lengths.push(lengths[i-1]+Math.hypot(b.x-a.x,b.y-a.y));}return{points,lengths,length:lengths[lengths.length-1]};}
function locate(values:number[],v:number){let lo=0,hi=values.length-1;while(lo+1<hi){const mid=(lo+hi)>>1;if(values[mid]<=v)lo=mid;else hi=mid;}return lo;}
export function trackAt(track:Track,distance:number){let d=((distance%track.length)+track.length)%track.length;if(d<1e-7||track.length-d<1e-7)d=0;const i=locate(track.lengths,d);const a=track.points[i],b=track.points[(i+1)%track.points.length];const span=track.lengths[i+1]-track.lengths[i];const tangent={x:(b.x-a.x)/span,y:(b.y-a.y)/span};return{point:mix(a,b,(d-track.lengths[i])/span),tangent};}
// Gauss-map support function of an ellipse. Its curvature radius converts
// contact-normal rotation into traveled arc length, enforcing no-slip rolling.
export function makeGear(a:number,b:number){const count=8192;const arc=[0];for(let i=1;i<=count;i++){const beta=(i-.5)/count*TAU;const h=Math.hypot(a*Math.cos(beta),b*Math.sin(beta));arc.push(arc[i-1]+a*a*b*b/(h*h*h)*TAU/count);}const perimeter=arc[count];return{a,b,perimeter,betaAt(distance:number){let loops=Math.floor(distance/perimeter),d=distance-loops*perimeter;if(d<1e-7)d=0;else if(perimeter-d<1e-7){loops++;d=0;}const i=locate(arc,d);return loops*TAU+(i+(d-arc[i])/(arc[i+1]-arc[i]))/count*TAU;}};}
export type Gear=ReturnType<typeof makeGear>;
export function poseAt(track:Track,gear:Gear,distance:number,outside:boolean){const {point,tangent}=trackAt(track,distance);const side=outside?1:-1;const normal={x:-side*tangent.y,y:side*tangent.x};const phi=Math.atan2(normal.y,normal.x);const beta=gear.betaAt(-side*distance);const angle=phi-beta;const h=Math.hypot(gear.a*Math.cos(beta),gear.b*Math.sin(beta));const support=rotate({x:gear.a*gear.a*Math.cos(beta)/h,y:gear.b*gear.b*Math.sin(beta)/h},angle);return{point,angle,center:{x:point.x-support.x,y:point.y-support.y},normal};}
export function penAt(pose:ReturnType<typeof poseAt>,gear:Gear,pen:Point){const p=rotate({x:pen.x*gear.a,y:pen.y*gear.b},pose.angle);return{x:pose.center.x+p.x,y:pose.center.y+p.y};}
export function inside(p:Point,poly:Point[]){let result=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)result=!result;}return result;}
export function checkFit(track:Track,gear:Gear,outside:boolean,laps=1){
 // Sample the full requested duration. Shrink each gear point slightly to tolerate discretization
 // at the shared contact boundary. This is a clearance screen, not a proof.
 const poly=track.points.filter((_,i)=>i%Math.max(1,Math.floor(track.points.length/320))===0);
 for(let j=0;j<160*laps;j++){const pose=poseAt(track,gear,j/160*track.length,outside);for(let k=0;k<32;k++){const t=k/32*TAU;const q=rotate({x:gear.a*.985*Math.cos(t),y:gear.b*.985*Math.sin(t)},pose.angle);const hit=inside({x:pose.center.x+q.x,y:pose.center.y+q.y},poly);if(hit===outside)return false;}}
 return true;
}
