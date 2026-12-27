import type {Point} from './geometry';
export const MAX_PATH_POINTS=100_000;
export const BASE_SAMPLE_STEP=1.25;
export function pathSampleStep(cycleLength:number){return Math.max(BASE_SAMPLE_STEP,cycleLength/(MAX_PATH_POINTS-2));}
export function sampleDistances(previous:number,target:number,step:number,endpoint:number){
 const result:number[]=[];
 for(let index=Math.floor((previous+1e-8)/step)+1;index*step<=target+1e-8;index++)result.push(Math.min(index*step,target));
 if(target>=endpoint&&previous<endpoint&&(result.length===0||endpoint-result[result.length-1]>1e-7))result.push(endpoint);
 return result;
}
export function pathTangent(points:Point[],index:number){
 const p=points[index];let before=index-1,after=index+1;
 while(before>=Math.max(0,index-32)&&Math.hypot(p.x-points[before].x,p.y-points[before].y)<1e-7)before--;
 while(after<Math.min(points.length,index+33)&&Math.hypot(p.x-points[after].x,p.y-points[after].y)<1e-7)after++;
 const a=points[Math.max(0,before)],b=points[Math.min(points.length-1,after)];
 const dx=b.x-a.x,dy=-(b.y-a.y),length=Math.hypot(dx,dy);
 return length>1e-7?{x:dx/length,y:dy/length}:{x:1,y:0};
}
export function writeTubeRing(positions:Float32Array,normals:Float32Array,offset:number,point:Point,tangent:Point,radius:number,verticalRadius:number,sides:number){
 for(let side=0;side<sides;side++){
  const angle=side/sides*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle),nx=-tangent.y*c,ny=tangent.x*c,index=offset+side*3;
  positions[index]=point.x+nx*radius;positions[index+1]=-point.y+ny*radius;positions[index+2]=s*verticalRadius;
  normals[index]=nx;normals[index+1]=ny;normals[index+2]=s;
 }
}
