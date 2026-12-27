export const INK_RADIUS=.7;
export const MIN_INK_PIXELS=1.25;
export const MAX_DISPLAY_PIXELS=8_000_000;
export function displayPixelRatio(width:number,height:number,deviceRatio:number){
 const native=Number.isFinite(deviceRatio)&&deviceRatio>0?deviceRatio:1;
 return Math.min(native,4,Math.sqrt(MAX_DISPLAY_PIXELS/Math.max(1,width*height)));
}
export function inkRadius(unitsPerPixel:number){return Math.max(INK_RADIUS,MIN_INK_PIXELS*Math.max(0,unitsPerPixel)/2);}
