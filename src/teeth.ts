import {makeGear,trackAt,poseAt,type Gear,type Point,type Track} from './geometry';

type SurfaceSample={point:Point;tangent:Point;normal:Point;curvature:number};
type Surface={length:number;at:(distance:number)=>SurfaceSample};
export type ToothProfile={points:Point[];count:number};
export type Mesh={gear:Gear;pitch:number;depth:number;trackCount:number;gearCount:number;fixed:ToothProfile;moving:ToothProfile;requestedRadius:number};

function gearSurface(gear:Gear):Surface{
 return {length:gear.perimeter,at(distance){
  const beta=gear.betaAt(distance),c=Math.cos(beta),s=Math.sin(beta),h=Math.hypot(gear.a*c,gear.b*s);
  return {point:{x:gear.a*gear.a*c/h,y:gear.b*gear.b*s/h},normal:{x:c,y:s},tangent:{x:-s,y:c},curvature:h*h*h/(gear.a*gear.a*gear.b*gear.b)};
 }};
}
function trackSurface(track:Track,outside:boolean):Surface{
 const side=outside?1:-1;
 return {length:track.length,at(distance){
  const sample=trackAt(track,side*distance),t={x:side*sample.tangent.x,y:side*sample.tangent.y};
  const delta=track.length/2048;
  const before=trackAt(track,side*(distance-delta)).tangent,after=trackAt(track,side*(distance+delta)).tangent;
  const angle=Math.atan2(before.x*after.y-before.y*after.x,before.x*after.x+before.y*after.y);
  return {point:sample.point,tangent:t,normal:{x:t.y,y:-t.x},curvature:side*angle/(2*delta)};
 }};
}

// A straight rack flank in a rolling surface's local frame is
// v - k*w + u - c = 0. Its envelope satisfies w + k*v = 0.
// Thus u=c+w*(1+k²)/k and q=r(u) - (w/k)*t(u) + w*n(u).
// This constructs flanks from the rolling pitch surface instead of drawing
// arbitrary radial spikes. Noncircular pairs remain an approximate rack model.
function flank(surface:Surface,c:number,k:number,w:number):Point{
 const u=c+w*(1+k*k)/k,{point,tangent,normal}=surface.at(u);
 return {x:point.x-w/k*tangent.x+w*normal.x,y:point.y-w/k*tangent.y+w*normal.y};
}
function rackDepth(surface:Surface,c:number,k:number,height:number):number{
 const curvature=surface.at(c).curvature;
 if(Math.abs(curvature)<1e-7)return height;
 const rho=1/curvature,A=1+1/(k*k),D=rho*rho+A*(2*rho*height+height*height);
 // The envelope folds below its base curve. Limit depth rather than draw
 // self-crossing flanks in locally tight corners.
 if(D<=0)return -rho/A*.85;
 // Rationalized root avoids cancellation for almost-straight pitch surfaces.
 return (2*rho*height+height*height)/(rho+Math.sign(rho)*Math.sqrt(D));
}
function profile(surface:Surface,count:number,pitch:number,depth:number,phase:number):ToothProfile{
 const points:Point[]=[],k=Math.tan(Math.PI/6),backlash=pitch*.065,steps=8;
 for(let i=0;i<count;i++){
  const center=(i+phase)*pitch;
  const left=center-pitch/4+backlash/2,right=center+pitch/4-backlash/2;
  const rootLeft=rackDepth(surface,left,k,-depth*1.18),tipLeft=rackDepth(surface,left,k,depth);
  const rootRight=rackDepth(surface,right,-k,-depth*1.18),tipRight=rackDepth(surface,right,-k,depth);
  for(let j=0;j<=steps;j++)points.push(flank(surface,left,k,rootLeft+(tipLeft-rootLeft)*j/steps));
  // The short top land and root land connect consecutive generated flanks.
  for(let j=0;j<=steps;j++)points.push(flank(surface,right,-k,tipRight+(rootRight-tipRight)*j/steps));
 }
 return {points,count};
}

export function makeMesh(track:Track,a:number,b:number,outside:boolean,targetPitch=18):Mesh{
 const trackCount=Math.max(24,Math.min(600,Math.round(track.length/targetPitch))),pitch=track.length/trackCount;
 const requested=makeGear(a,b),gearCount=Math.max(8,Math.round(requested.perimeter/pitch)),factor=gearCount*pitch/requested.perimeter;
 const gear=makeGear(a*factor,b*factor),fixedSurface=trackSurface(track,outside);
 let minRadius=Infinity;
 for(let i=0;i<256;i++){const curvature=fixedSurface.at(i/256*track.length).curvature;if(curvature>0)minRadius=Math.min(minRadius,1/curvature);}
 const gearMinRadius=gear.b*gear.b/gear.a;
 const depth=Math.min(pitch*.24,gearMinRadius*.17,minRadius*.17);
 return {gear,pitch,depth,trackCount,gearCount,fixed:profile(fixedSurface,trackCount,pitch,depth,.5),moving:profile(gearSurface(gear),gearCount,pitch,depth,0),requestedRadius:a};
}

export function toothPhase(mesh:Mesh,distance:number,outside:boolean){
 const side=outside?1:-1;
 const fixed=side*distance/mesh.pitch-.5,moving=-side*distance/mesh.pitch;
 return {fixed,moving,sum:fixed+moving};
}

// A y-bucket index makes repeated material queries cheap enough to screen
// all requested laps when settings change, rather than on animation frames.
function materialIndex(points:Point[]){
 const ys=points.map(p=>p.y),low=Math.min(...ys),high=Math.max(...ys),buckets=96;
 const rows:Array<Array<[Point,Point]>>=Array.from({length:buckets},()=>[]);
 const row=(y:number)=>Math.max(0,Math.min(buckets-1,Math.floor((y-low)/(high-low)*buckets)));
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];
  for(let j=row(Math.min(a.y,b.y));j<=row(Math.max(a.y,b.y));j++)rows[j].push([a,b]);
 }
 return (p:Point)=>{
  if(p.y<low||p.y>high)return false;
  let hit=false;
  for(const [a,b]of rows[row(p.y)])if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  return hit;
 };
}
export function checkToothFit(track:Track,mesh:Mesh,outside:boolean,laps=1){
 const contains=materialIndex(mesh.fixed.points),samples=Math.max(128,mesh.trackCount*4);
 for(let i=0;i<samples*laps;i++){
  const pose=poseAt(track,mesh.gear,i/samples*track.length,outside),c=Math.cos(pose.angle),s=Math.sin(pose.angle);
  for(let j=0;j<mesh.moving.points.length;j+=2){
   const q=mesh.moving.points[j],p={x:pose.center.x+q.x*c-q.y*s,y:pose.center.y+q.x*s+q.y*c};
   if(contains(p)===outside)return false;
  }
 }
 return true;
}
