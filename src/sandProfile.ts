// Adapted from the five-tine relief in clockwork/src/finishes.ts.
export const SAND_TINES=5;
export function sandHeight(across:number){
 const v=Math.max(0,Math.min(1,across)),edge=Math.min(1,1.6*SAND_TINES*Math.min(v,1-v)),heaped=(.5+.5*Math.cos(2*Math.PI*v*SAND_TINES))**.75;
 return edge*(.62*heaped-.36);
}
export function sandShade(across:number,lateralLight:number,depth:number,width:number){
 const v=Math.max(0,Math.min(1,across)),h=sandHeight(v),slope=(sandHeight(v+.002)-sandHeight(v-.002))/.004*.055*(depth/.8)*(24/width),diffuse=Math.max(0,(.7-slope*lateralLight)/Math.sqrt(1+slope*slope)),cavity=Math.max(.18,1+Math.min(0,h)*1.4*(depth/.8));
 const t=Math.max(0,Math.min(1,Math.min(v,1-v)/.08)),fade=t*t*(3-2*t);
 return 1+((.55+.643*diffuse)*cavity-1)*fade;
}
