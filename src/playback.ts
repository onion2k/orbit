export const MAX_REVOLUTIONS=10_000;
export function repeatLaps(trackTeeth:number,gearTeeth:number){
 let a=trackTeeth,b=gearTeeth;
 while(b){const remainder=a%b;a=b;b=remainder;}
 return gearTeeth/a;
}
export function clearanceLaps(trackTeeth:number,gearTeeth:number,circular:boolean,requested:number){
 // A circular body's clearance repeats every track lap: its outline is
 // unchanged by an integer-tooth rotation. Oval outlines repeat after the
 // full pitch-ratio cycle. Never recheck repeated configurations.
 return Math.min(requested,circular?1:repeatLaps(trackTeeth,gearTeeth));
}
export function finishDistance(current:number,total:number,penCount:number){
 // Bound tracing work per animation frame so long Finish operations keep
 // painting progress and accepting pause/cancel input.
 return Math.min(total,current+6000/Math.max(1,penCount));
}
