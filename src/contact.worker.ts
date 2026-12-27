import {makeTrack,checkFit,type Settings} from './geometry';
import {makeMesh,checkToothFit} from './teeth';
import {clearanceLaps} from './playback';
self.onmessage=(event:MessageEvent<Settings>)=>{
 const settings=event.data;
 try{
  const track=makeTrack(settings),mesh=makeMesh(track,settings.size,settings.gear==='Oval'?settings.size*settings.aspect:settings.size,settings.outside,settings.toothPitch);
  const laps=clearanceLaps(mesh.trackCount,mesh.gearCount,mesh.gear.a===mesh.gear.b,settings.turns);
  const pitchFits=checkFit(track,mesh.gear,settings.outside,laps);
  const fits=pitchFits&&checkToothFit(track,mesh,settings.outside,laps);
  self.postMessage({state:'ready',pitchFits,fits});
 }catch{
  self.postMessage({state:'error',pitchFits:false,fits:false});
 }
};
