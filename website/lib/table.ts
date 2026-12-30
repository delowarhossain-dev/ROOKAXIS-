import * as T from "three";
import { Chess, SQUARES, type Square } from "chess.js";
import { loadPiece, studioContext } from "./sculpture";
import type { Turn } from "./chess";

const roles={p:"pawn",r:"rook",n:"knight",b:"bishop",q:"queen",k:"king"};
const scales={p:.256,r:.354,b:.35,k:.398,q:.378,n:.356};
export type Projection=Record<string,{left:string;top:string;width:string;height:string;clipPath:string}>;
export type SceneState={fen:string;flip:boolean;hold:Square|null;last?:Turn;hint?:Turn;selected:Square|null;legal:Square[];check:Square|null;focus:Square|null;theme:"sage"|"sand"|"slate"|"ink";coordinates:boolean};
const palettes={sage:[0xc5c7b4,0x636d5f],sand:[0xdbc5a1,0x8b654b],slate:[0xc0d0d9,0x4e6277],ink:[0xc0c2b9,0x444a43]};

/** Original film models, physical board, and a shared camera for screen-space
 * accessible hit polygons and precise ray/plane drag targeting. No idle loop. */
export async function makeTable(canvas:HTMLCanvasElement,onProjection:(p:Projection)=>void){
  const context=studioContext(canvas);
  const models=await Promise.all(Object.entries(roles).map(async([key,name])=>[key,await loadPiece(name)] as const));
  const templates=Object.fromEntries(models);
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true,powerPreference:"low-power"});
  renderer.setClearColor(0x000000,0);renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1/.94,.1,70);
  camera.position.set(0,13.2,8.6);camera.lookAt(0,0,-.15);
  const key=new T.DirectionalLight(0xfffbeb,2.3);key.position.set(-5,8,-2);
  const fill=new T.DirectionalLight(0xd7f0ff,1.3);fill.position.set(4,3,5);
  scene.add(new T.HemisphereLight(0xf1f5ef,0x333a30,1.65),key,fill);
  const board=new T.Group(),men=new T.Group(),marks=new T.Group(),letters=new T.Group();scene.add(board,men,marks,letters);
  const geometries:T.BufferGeometry[]=[],materials:T.Material[]=[],textures:T.Texture[]=[];
  const geo=<G extends T.BufferGeometry>(g:G)=>{geometries.push(g);return g;};
  const mat=<M extends T.Material>(m:M)=>{materials.push(m);return m;};
  const light=mat(new T.MeshStandardMaterial({color:palettes.sage[0],roughness:.42}));
  const dark=mat(new T.MeshStandardMaterial({color:palettes.sage[1],roughness:.55}));
  const tileGeo=geo(new T.BoxGeometry(.997,.09,.997));
  for(let i=0;i<64;i++){const tile=new T.Mesh(tileGeo,(i%8+Math.floor(i/8))%2?dark:light);tile.position.set(i%8-3.5,-.045,Math.floor(i/8)-3.5);board.add(tile);}
  const bodyMat=mat(new T.MeshPhongMaterial({color:0x20251f,shininess:75,specular:0x51584b}));
  const railMat=mat(new T.MeshPhongMaterial({color:0x31392c,shininess:90,specular:0x7a846c}));
  const slab=new T.Mesh(geo(new T.BoxGeometry(8.68,.3,8.68)),bodyMat);slab.position.y=-.26;board.add(slab);
  const inlay=new T.Mesh(geo(new T.BoxGeometry(8.6,.018,8.6)),mat(new T.MeshBasicMaterial({color:0x9fc853})));inlay.position.y=-.35;board.add(inlay);
  for(const horizontal of [true,false])for(const sign of [-1,1]){
    const rail=new T.Mesh(geo(new T.BoxGeometry(horizontal?8.64:.31,.11,horizontal?.31:8)),railMat);
    rail.position.set(horizontal?0:sign*4.16,-.044,horizontal?sign*4.16:0);board.add(rail);
  }
  const shadowGeo=geo(new T.PlaneGeometry(1,1));
  const shadowMat=mat(new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:"varying vec2 pos; void main(){pos=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"varying vec2 pos; void main(){float d=length(pos-.5);gl_FragColor=vec4(.015,.02,.01,.68*(1.-smoothstep(.1,.5,d)));}"
  }));
  const floor=new T.Mesh(shadowGeo,shadowMat);floor.rotation.x=-Math.PI/2;floor.scale.set(12,12,1);floor.position.y=-.43;scene.add(floor);
  const finishes=new Map<string,T.Material>();
  function finish(name:string,white:boolean){
    const id=name+Number(white);
    if(!finishes.has(id)){
      const color=name==="Citron"?0xb3dc49:name==="Palladium"?0x8d947e:name==="Recess"?white?0x9a9b86:0x10140f:white?0xfffae7:0x20251f;
      finishes.set(id,mat(new T.MeshPhongMaterial({color,shininess:white?65:100,specular:white?0x777568:0x767f73})));
    }return finishes.get(id)!;
  }
  const markGeo=geo(new T.PlaneGeometry(.98,.98)),ringGeo=geo(new T.RingGeometry(.4,.475,48)),dotGeo=geo(new T.CircleGeometry(.11,32));
  const markMats={previous:mat(new T.MeshBasicMaterial({color:0xc3ed52,transparent:true,opacity:.27,depthWrite:false})),chosen:mat(new T.MeshBasicMaterial({color:0xc3f952,transparent:true,opacity:.64,depthWrite:false})),check:mat(new T.MeshBasicMaterial({color:0xf56d4a,transparent:true,opacity:.8,depthWrite:false})),hint:mat(new T.MeshBasicMaterial({color:0xc3f952,transparent:true,opacity:.7,depthWrite:false})),legal:mat(new T.MeshBasicMaterial({color:0x17240c,transparent:true,opacity:.65,depthWrite:false})),focus:mat(new T.MeshBasicMaterial({color:0x7bbdff,depthWrite:false}))};
  function label(text:string){
    const surface=document.createElement("canvas");surface.width=128;surface.height=128;
    const ctx=surface.getContext("2d")!;ctx.fillStyle="#cbd4bc";ctx.font="500 72px monospace";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,64,66);
    const texture=new T.CanvasTexture(surface);texture.colorSpace=T.SRGBColorSpace;textures.push(texture);
    return mat(new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  }
  const alphabet=Object.fromEntries("abcdefgh12345678".split("").map(char=>[char,label(char)])),letterGeo=geo(new T.PlaneGeometry(.21,.21));
  let lastFrame:SceneState|undefined,animation=0,disposed=false;
  const render=()=>{if(!disposed&&!document.hidden)renderer.render(scene,camera);};
  const point=(x:number,z:number)=>new T.Vector3(x,.015,z).project(camera);
  function project(){
    if(!lastFrame||disposed)return;const order=lastFrame.flip?[...SQUARES].reverse():SQUARES,projections:Projection={};
    order.forEach((sq,i)=>{
      const x=i%8-3.5,z=Math.floor(i/8)-3.5;
      const vertices=[point(x-.5,z-.5),point(x+.5,z-.5),point(x+.5,z+.5),point(x-.5,z+.5)].map(v=>({x:(v.x+1)*50,y:(1-v.y)*50}));
      const left=Math.min(...vertices.map(v=>v.x)),top=Math.min(...vertices.map(v=>v.y)),width=Math.max(...vertices.map(v=>v.x))-left,height=Math.max(...vertices.map(v=>v.y))-top;
      projections[sq]={left:left+"%",top:top+"%",width:width+"%",height:height+"%",clipPath:"polygon("+vertices.map(v=>(v.x-left)*100/width+"% "+(v.y-top)*100/height+"%").join(",")+")"};
    });onProjection(projections);
  }
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0),intersection=new T.Vector3();
  function pick(x:number,y:number,pieces=false):Square|null{
    const bounds=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((x-bounds.left)/bounds.width*2-1,1-(y-bounds.top)/bounds.height*2),camera);
    const onBoard=ray.ray.intersectPlane(plane,intersection)&&Math.abs(intersection.x)<4&&Math.abs(intersection.z)<4;
    const square=onBoard?(lastFrame?.flip?[...SQUARES].reverse():SQUARES)[Math.floor(intersection.z+4)*8+Math.floor(intersection.x+4)]||null:null;
    if(pieces){
      // A tall king can visually overlap the pawn in the next rank. Preserve
      // occupied-square and legal-target selection before testing raised heads.
      if(square&&lastFrame&&(lastFrame.legal.includes(square)||new Chess(lastFrame.fen,{skipValidation:true}).get(square)))return square;
      const hit=ray.intersectObjects(men.children,true).find(hit=>hit.object.userData.piece===true);
      if(hit){let node:T.Object3D|null=hit.object;while(node&&!node.userData.square)node=node.parent;if(node?.userData.square)return node.userData.square as Square;}
    }
    return square;
  }
  function update(state:SceneState,animated:boolean){
    const prior=lastFrame;lastFrame=state;
    const {fen,flip,hold,last}=state,order=flip?[...SQUARES].reverse():SQUARES,game=new Chess(fen,{skipValidation:true});
    const moving=animated&&last&&prior&&prior.fen!==fen&&prior.flip===flip&&new Chess(prior.fen,{skipValidation:true}).get(last.from);
    light.color.setHex(palettes[state.theme][0]);dark.color.setHex(palettes[state.theme][1]);
    let flight:((p:number)=>void)|undefined;
    if(!prior||prior.fen!==fen||prior.flip!==flip||prior.hold!==hold){
      cancelAnimationFrame(animation);
      men.clear();game.board().flat().forEach(piece=>{
        if(!piece||piece.square===hold)return;const {square,type,color}=piece,i=order.indexOf(square),group=new T.Group(),model=templates[type].clone();
        model.scale.setScalar(scales[type]);model.rotation.y=type==="n"?(color==="w"?!flip:flip)?-.14:Math.PI-.14:0;
        group.userData.square=square;
        model.traverse(node=>{if(node instanceof T.Mesh){node.material=finish((node.material as T.Material).name,color==="w");node.userData.piece=true;}});
        const contact=new T.Mesh(shadowGeo,shadowMat);contact.rotation.x=-Math.PI/2;contact.position.set(.035,.003,.035);contact.scale.setScalar(scales[type]*2.85);
        group.add(model,contact);group.position.set(i%8-3.5,0,Math.floor(i/8)-3.5);men.add(group);
        if(moving&&square===last?.to){const source=order.indexOf(last.from),begin=new T.Vector3(source%8-3.5,0,Math.floor(source/8)-3.5),end=group.position.clone();flight=p=>{group.position.lerpVectors(begin,end,p);model.position.y=Math.sin(p*Math.PI)*(type==="n"?.48:.18);};}
      });
    }
    marks.clear();
    function mark(sq:Square|undefined|null,kind:keyof typeof markMats,shape:T.BufferGeometry=markGeo){if(!sq)return;const i=order.indexOf(sq),mesh=new T.Mesh(shape,markMats[kind]);mesh.rotation.x=-Math.PI/2;mesh.position.set(i%8-3.5,.008+(kind==="focus"?.006:0),Math.floor(i/8)-3.5);marks.add(mesh);}
    mark(last?.from,"previous");mark(last?.to,"previous");mark(state.hint?.from,"hint",ringGeo);mark(state.hint?.to,"hint",ringGeo);mark(state.selected,"chosen");mark(state.check,"check");state.legal.forEach(sq=>mark(sq,"legal",game.get(sq)?ringGeo:dotGeo));mark(state.focus,"focus",ringGeo);
    if(!prior||prior.flip!==flip||prior.coordinates!==state.coordinates){letters.clear();if(state.coordinates)for(let i=0;i<8;i++)for(const edge of [0,1]){const char=edge?order[i*8][1]:order[56+i][0],mesh=new T.Mesh(letterGeo,alphabet[char]);mesh.rotation.x=-Math.PI/2;mesh.position.set(edge?-4.16:i-3.5,.016,edge?i-3.5:4.16);letters.add(mesh);}}
    if(!prior||prior.flip!==flip)project();
    if(!flight){render();return;}const began=performance.now();
    const step=(now:number)=>{if(disposed)return;const p=Math.min(1,(now-began)/320);flight!(1-Math.pow(1-p,3));render();if(p<1)animation=requestAnimationFrame(step);};animation=requestAnimationFrame(step);
  }
  function resize(){if(disposed)return;const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();project();render();}
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();document.addEventListener("visibilitychange",render);
  return {update,pick,dispose(){if(disposed)return;disposed=true;observer.disconnect();cancelAnimationFrame(animation);document.removeEventListener("visibilitychange",render);geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose();/* Loaded GLB geometry belongs to the shared cache. */}};
}
