import {
 WebGPURenderer,Scene,Group,OrthographicCamera,Color,Vector2,Vector3,Plane,Raycaster,
 Mesh,MeshStandardNodeMaterial,LineSegments,LineBasicNodeMaterial,BufferGeometry,
 PlaneGeometry,
 HemisphereLight,DirectionalLight,PMREMGenerator,RenderTarget,UnsignedByteType,WebGPUCoordinateSystem,
 ACESFilmicToneMapping,SRGBColorSpace,PCFShadowMap,type Material
} from 'three/webgpu';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {TubeStream} from './TubeStream';
import {InkMaterial} from './InkMaterial';
import {SandMaterial} from './SandMaterial';
import {SandStream} from './SandStream';
import {displayPixelRatio,INK_RADIUS} from './renderQuality';
import {CogMechanism} from './CogMechanism';
import {appearanceOf,layerHeights,DEFAULT_SAND_COLOR} from './appearance';
import {poseAt,penAt,type Point} from './geometry';
import type {LayerEngine,Runtime} from './LayerEngine';
import type {Layer} from './layers';
import {positionOf,initialViewport,fitViewport,gridSegments,type Viewport,type GridSettings} from './placement';
export type Frame={engine:LayerEngine;layers:Layer[];selectedId:string;activePen:number;show:boolean;background:string;sandColor?:string;viewport?:Viewport;grid?:GridSettings};
type Drawing={runtime:Runtime;group:Group;streams:(TubeStream|SandStream)[];materials:Material[];geometryKey:string;paths:Point[][]};
const nextFrame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
export class StudioRenderer{
 readonly renderer:WebGPURenderer;
 readonly scene=new Scene();
 readonly camera=new OrthographicCamera(-310,310,310,-310,.1,5000);
 readonly backend:'WebGPU'|'WebGL2';
 private drawings=new Map<string,Drawing>();
 private surface:Mesh<PlaneGeometry,MeshStandardNodeMaterial|SandMaterial>;
 private paperMaterial=new MeshStandardNodeMaterial({color:'#fcfaf5',roughness:.95,metalness:0});
 private sandMaterial=new SandMaterial(DEFAULT_SAND_COLOR);
 private light:DirectionalLight;
 private fill:DirectionalLight;
 private grid=new Group();private gridKey='';
 private environment:RenderTarget;
 private mechanism=new Group();
 private cogs:CogMechanism|null=null;
 private heights=new Map<string,number>();
 private last:Frame|null=null;
 private width=0;private height=0;private pixelRatio=0;
 private disposed=false;private exporting=false;
 private raycaster=new Raycaster();
 private handleZ=0;
 private constructor(renderer:WebGPURenderer,environment:RenderTarget){
  this.renderer=renderer;this.environment=environment;this.backend=renderer.coordinateSystem===WebGPUCoordinateSystem?'WebGPU':'WebGL2';
  this.scene.environment=environment.texture;this.scene.environmentIntensity=1.1;
  this.surface=new Mesh(new PlaneGeometry(6000,6000),this.paperMaterial);this.surface.position.z=-.1;this.surface.receiveShadow=true;this.scene.add(this.surface);
  this.scene.add(new HemisphereLight('#ffffff','#b3aea2',1.2));
  this.light=new DirectionalLight('#fff7e7',3);this.light.position.set(-200,300,600);this.light.castShadow=true;
  this.light.shadow.mapSize.set(1024,1024);this.light.shadow.bias=-.0002;this.light.shadow.normalBias=.12;this.light.shadow.camera.near=1;this.light.shadow.camera.far=2200;this.scene.add(this.light);this.scene.add(this.light.target);
  this.fill=new DirectionalLight('#d8e8ff',1);this.fill.position.set(300,-100,250);this.scene.add(this.fill);this.grid.name='alignment-grid';this.scene.add(this.grid);
  this.scene.add(this.mechanism);this.camera.up.set(0,1,0);
 }
 static async create(canvas:HTMLCanvasElement,forceWebGL:boolean,onLost:()=>void){
  const renderer=new WebGPURenderer({canvas,forceWebGL,antialias:true,alpha:false});
  try{
   await renderer.init();renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1;
   const generator=new PMREMGenerator(renderer),room=new RoomEnvironment();
   let environment:RenderTarget;
   try{environment=generator.fromScene(room,.04,.1,100,{size:128});}finally{room.dispose();generator.dispose();}
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFShadowMap;
   renderer.onDeviceLost=()=>onLost();
   return new StudioRenderer(renderer,environment!);
  }catch(error){await renderer.dispose();throw error;}
 }
 private removeDrawing(id:string){const d=this.drawings.get(id);if(!d)return;for(const stream of d.streams)stream.dispose();d.materials.forEach(material=>material.dispose());this.scene.remove(d.group);this.drawings.delete(id);}
 private makeDrawing(runtime:Runtime,key:string){
  const a=appearanceOf(runtime.layer),materials=runtime.layer.pens.map(pen=>a.kind==='sand'?new SandMaterial(this.last?.sandColor??DEFAULT_SAND_COLOR,true):new InkMaterial(pen.color,!!pen.stops));
  const group=new Group(),streams=runtime.paths.map((path,i)=>a.kind==='sand'?new SandStream(path,materials[i],a.rakeWidth):new TubeStream(path,materials[i],INK_RADIUS,.025,false,!!runtime.layer.pens[i].stops));streams.forEach(stream=>group.add(stream.group));
  const drawing={runtime,group,streams,materials,geometryKey:key,paths:runtime.paths};this.drawings.set(runtime.layer.id,drawing);this.scene.add(group);return drawing;
 }
 private sync(frame:Frame,unlimited=false){
  const ids=new Set(frame.layers.map(layer=>layer.id));for(const id of this.drawings.keys())if(!ids.has(id))this.removeDrawing(id);
  this.heights=layerHeights(frame.layers);let budget=unlimited?Infinity:6500,pending=0;
  for(const layer of frame.layers){
   const runtime=frame.engine.runtimes.get(layer.id);if(!runtime)continue;
   const a=appearanceOf(layer),key=`${a.kind}|${a.rakeWidth}|${layer.pens.map(p=>p.stops?1:0).join("")}`;let drawing=this.drawings.get(layer.id);
   if(drawing&&(drawing.runtime!==runtime||drawing.geometryKey!==key||drawing.paths!==runtime.paths)){this.removeDrawing(layer.id);drawing=undefined;}
   if(!drawing)drawing=this.makeDrawing(runtime,key);
   const position=positionOf(layer);drawing.group.visible=layer.visible&&layer.opacity>0;drawing.group.position.set(position.x,-position.y,this.heights.get(layer.id)??0);
   drawing.materials.forEach((material,i)=>{
    const m=material as InkMaterial|SandMaterial;
    if(m instanceof SandMaterial){m.setColor(frame.sandColor??DEFAULT_SAND_COLOR);m.setRelief(a.rakeWidth,a.grooveDepth);}else m.setInk(layer.pens[i].color,layer.pens[i].stops,Math.ceil(Math.min(runtime.total,runtime.cycleDistance)/runtime.sampleStep));
    // In overhead view, ordered alpha compositing preserves the layer stack
    // and lets later rake marks level the older furrows at crossings.
    m.opacity=layer.opacity;m.transparent=true;m.depthWrite=false;m.depthTest=false;
   });
   if(!drawing.group.visible)continue;
   for(const [pen,stream]of drawing.streams.entries()){const before=stream.pending;if(budget>0)stream.sync(budget);budget-=before-stream.pending;pending+=stream.pending;const order=100+frame.layers.indexOf(layer)*10+pen;stream.group.traverse(object=>{if((object as Mesh).isMesh)object.renderOrder=order;});}
  }
  const garden=frame.layers.some(layer=>layer.visible&&layer.opacity>0&&appearanceOf(layer).kind==='sand'),color=garden?(frame.sandColor??DEFAULT_SAND_COLOR):frame.background;
  this.paperMaterial.color.set(frame.background);this.sandMaterial.setColor(color);this.surface.material=garden?this.sandMaterial:this.paperMaterial;this.surface.receiveShadow=!garden;this.scene.background=new Color(color);
  this.syncGrid({...frame,background:color});return pending;
 }
 private clearGrid(){
  for(const child of this.grid.children){const line=child as LineSegments;line.geometry.dispose();(line.material as Material).dispose();}this.grid.clear();
 }
 private syncGrid(frame:Frame){
  this.grid.visible=frame.grid?.visible??false;if(!this.grid.visible)return;
  const viewport=frame.viewport??initialViewport,aspect=this.width/Math.max(1,this.height),spacing=frame.grid?.size??25,key=JSON.stringify([viewport,aspect,spacing,frame.background]);
  if(key===this.gridKey)return;this.clearGrid();this.gridKey=key;
  const segments=gridSegments(viewport,aspect,spacing),background=new Color(frame.background),light=background.r*.2126+background.g*.7152+background.b*.0722>.25;
  for(const [points,opacity]of [[segments.minor,.22],[segments.major,.38]]as const){
   const geometry=new BufferGeometry().setFromPoints(points.map(p=>new Vector3(p.x,-p.y,.02))),material=new LineBasicNodeMaterial({color:light?'#879580':'#c3cdb9',opacity,transparent:true,depthWrite:false,toneMapped:false});this.grid.add(new LineSegments(geometry,material));
  }
 }
 private configureCamera(width:number,height:number,frame:Frame){
  const viewport=frame.viewport??initialViewport,{center,extent}=viewport,aspect=width/height,half=extent*Math.max(1,1/aspect),distance=Math.max(1000,extent*3);
  this.camera.left=-half*aspect;this.camera.right=half*aspect;this.camera.top=half;this.camera.bottom=-half;this.camera.far=Math.max(5000,distance*5);
  this.camera.position.set(center.x,-center.y,distance);this.camera.lookAt(center.x,-center.y,0);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
  const unitsPerPixel=(this.camera.top-this.camera.bottom)/height;
  for(const drawing of this.drawings.values())for(const material of drawing.materials)if(material instanceof InkMaterial)material.setPixelScale(unitsPerPixel);
  this.surface.position.set(center.x,-center.y,-.1);this.surface.scale.setScalar(Math.max(1,extent/1000));
  const lightScale=Math.max(1,extent/310);this.light.position.set(center.x-200*lightScale,-center.y+300*lightScale,600*lightScale);this.light.target.position.set(center.x,-center.y,0);this.fill.position.set(center.x+300*lightScale,-center.y-100*lightScale,250*lightScale);
  const shadow=this.light.shadow.camera;shadow.left=shadow.bottom=-extent;shadow.right=shadow.top=extent;shadow.far=2200*lightScale;shadow.updateProjectionMatrix();
 }
 private updateMechanism(frame:Frame){
  const r=frame.engine.runtimes.get(frame.selectedId);this.mechanism.visible=frame.show&&!!r?.layer.visible;if(!r||!this.mechanism.visible)return;
  if(this.cogs?.runtime!==r||this.cogs.penCount!==r.layer.pens.length){
   this.cogs?.dispose();this.mechanism.clear();this.cogs=new CogMechanism(r);this.mechanism.add(this.cogs.group);
  }
  const position=positionOf(r.layer),appearance=appearanceOf(r.layer);this.mechanism.position.set(position.x,-position.y,(this.heights.get(r.layer.id)??0)+(appearance.kind==='sand'?appearance.grooveDepth*.3:.1)+1);this.handleZ=this.mechanism.position.z+3;
  this.cogs.update(r.distance,r.layer.pens,(this.camera.top-this.camera.bottom)/Math.max(1,this.height),frame.activePen);
 }
 render(frame:Frame){
  if(this.disposed||this.exporting)return;this.last=frame;
  const rect=this.renderer.domElement.getBoundingClientRect(),ratio=displayPixelRatio(rect.width,rect.height,window.devicePixelRatio);
  if(rect.width<1||rect.height<1)return;
  if(this.width!==rect.width||this.height!==rect.height||this.pixelRatio!==ratio){this.width=rect.width;this.height=rect.height;this.pixelRatio=ratio;this.renderer.setPixelRatio(ratio);this.renderer.setSize(rect.width,rect.height,false);}
  this.sync(frame);this.configureCamera(this.width,this.height,frame);this.updateMechanism(frame);this.renderer.render(this.scene,this.camera);
 }
 penAtScreen(index:number){
  const frame=this.last,r=frame?.engine.runtimes.get(frame.selectedId);if(!frame||!r||!this.mechanism.visible)return null;
  const pen=r.layer.pens[index];if(!pen)return null;const p=penAt(poseAt(r.track,r.mesh.gear,r.distance,r.layer.settings.outside),r.mesh.gear,pen),position=positionOf(r.layer),v=new Vector3(p.x+position.x,-p.y-position.y,this.handleZ).project(this.camera),rect=this.renderer.domElement.getBoundingClientRect();
  return {x:rect.left+(v.x+1)*rect.width/2,y:rect.top+(1-v.y)*rect.height/2};
 }
 worldAtScreen(clientX:number,clientY:number,z=0){
  const rect=this.renderer.domElement.getBoundingClientRect();if(!rect.width||!rect.height)return null;
  this.raycaster.setFromCamera(new Vector2((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2),this.camera);
  const point=this.raycaster.ray.intersectPlane(new Plane(new Vector3(0,0,1),-z),new Vector3());return point?{x:point.x,y:-point.y}:null;
 }
 patternAtScreen(clientX:number,clientY:number){
  const point=this.worldAtScreen(clientX,clientY,this.handleZ),layer=this.last?.layers.find(l=>l.id===this.last?.selectedId);if(!point||!layer)return null;
  const position=positionOf(layer);return{x:point.x-position.x,y:point.y-position.y};
 }
 screenBasis(clientX:number,clientY:number){
  const start=this.worldAtScreen(clientX,clientY),x=this.worldAtScreen(clientX+1,clientY),y=this.worldAtScreen(clientX,clientY+1);if(!start||!x||!y)return null;
  return{x:{x:x.x-start.x,y:x.y-start.y},y:{x:y.x-start.x,y:y.y-start.y}};
 }
 hitFixedCog(clientX:number,clientY:number){
  if(!this.mechanism.visible||!this.cogs)return false;
  this.worldAtScreen(clientX,clientY);this.scene.updateMatrixWorld(true);return this.raycaster.intersectObject(this.cogs.fixed,false).length>0;
 }
 async exportPNG(size=2048){
  if(!this.last||this.exporting||this.disposed)throw new Error('The studio is not ready to export.');
  const bounds=this.last.engine.bounds(this.last.layers,true),frame={...this.last,viewport:bounds?fitViewport(bounds):this.last.viewport,grid:this.last.grid?{...this.last.grid,visible:false}:undefined};this.exporting=true;let capture:StudioRenderer|null=null;
  try{
   // Keep export targets, shader preparation, and readback entirely separate
   // from the live canvas, including its screen-space plastic render passes.
   capture=await StudioRenderer.create(document.createElement('canvas'),this.backend==='WebGL2',()=>{});
   capture.last=frame;capture.width=capture.height=size;
   return await capture.capturePNG(size);
  }finally{capture?.dispose();this.exporting=false;}
 }
 private async capturePNG(size:number){
  if(!this.last||this.exporting||this.disposed)throw new Error('The studio is not ready to export.');this.exporting=true;
  const frame=this.last,target=new RenderTarget(size,size,{type:UnsignedByteType,samples:4});
  try{
   while(this.sync(frame)>0){if(this.disposed)throw new Error('The renderer was closed.');await nextFrame();}
   this.configureCamera(size,size,frame);this.mechanism.visible=false;this.grid.visible=false;
   // Rendering prepares pipelines as needed; asynchronous readback waits for
   // the completed GPU image before PNG encoding.
   this.renderer.setOutputRenderTarget(target);this.renderer.render(this.scene,this.camera);
   const pixels=await this.renderer.readRenderTargetPixelsAsync(target,0,0,size,size),output=new Uint8ClampedArray(size*size*4),input=new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength),stride=size*4;
   for(let row=0;row<size;row++){const sourceRow=this.backend==='WebGL2'?size-1-row:row;output.set(input.subarray(sourceRow*stride,(sourceRow+1)*stride),row*stride);}
   const canvas=document.createElement('canvas');canvas.width=canvas.height=size;canvas.getContext('2d')!.putImageData(new ImageData(output,size,size),0,0);
   return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG creation failed.'))));
  }finally{this.renderer.setOutputRenderTarget(null);target.dispose();this.exporting=false;if(!this.disposed){this.configureCamera(this.width,this.height,frame);this.updateMechanism(frame);}}
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const id of this.drawings.keys())this.removeDrawing(id);this.cogs?.dispose();this.mechanism.clear();this.clearGrid();this.surface.geometry.dispose();this.paperMaterial.dispose();this.sandMaterial.dispose();this.environment.dispose();void this.renderer.dispose();}
}
