import type {Layer} from './layers';
export type Appearance={kind:'sand'|'ink';grooveWidth:number;grooveDepth:number};
export const DEFAULT_SAND_COLOR='#d8c39b';
export const defaultAppearance:Appearance={kind:'ink',grooveWidth:6.4,grooveDepth:.8};
export function appearanceOf(layer:Layer):Appearance{
 const a=layer.appearance;return{kind:a?.kind==='sand'?'sand':'ink',grooveWidth:a?.grooveWidth??defaultAppearance.grooveWidth,grooveDepth:a?.grooveDepth??defaultAppearance.grooveDepth};
}
export function layerHeights(layers:Layer[]){
 let height=.15;const result=new Map<string,number>();
 for(const layer of layers){const a=appearanceOf(layer),depth=a.kind==='sand'?a.grooveDepth:0;result.set(layer.id,height+depth*.65);if(layer.visible)height+=depth+.47;}
 return result;
}
