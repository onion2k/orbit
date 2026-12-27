import type {Layer} from './layers';
export type Appearance={kind:'wire'|'ink';diameter:number;finish:'colors'|'copper'|'silver'|'gold';roughness:number};
export const defaultAppearance:Appearance={kind:'ink',diameter:2.4,finish:'colors',roughness:.25};
export function appearanceOf(layer:Layer):Appearance{return {...defaultAppearance,...layer.appearance};}
export function strandColor(appearance:Appearance,penColor:string){
 if(appearance.kind==='ink'||appearance.finish==='colors')return penColor;
 return {copper:'#b8754c',silver:'#c4cbd2',gold:'#d6b05c'}[appearance.finish];
}
export function layerHeights(layers:Layer[]){
 let height=.15;const result=new Map<string,number>();
 for(const layer of layers){const a=appearanceOf(layer),depth=a.kind==='wire'?a.diameter:.12;result.set(layer.id,height+depth/2);if(layer.visible)height+=depth+Math.max(.35,depth*.2);}
 return result;
}
