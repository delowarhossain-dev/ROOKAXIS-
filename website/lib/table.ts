import * as T from "three";
import { Chess, SQUARES, type Square } from "chess.js";
import { loadPiece, studioContext } from "./sculpture";
import type { Turn } from "./chess";
import { atelier, roles, scales } from "./studio-set";

export type Projection=Record<string,{left:string;top:string;width:string;height:string;clipPath:string}>;
export type SceneState={fen:string;flip:boolean;hold:Square|null;last?:Turn;castle?:Turn;hint?:Turn;selected:Square|null;legal:Square[];check:Square|null;focus:Square|null;theme:"sage"|"sand"|"slate"|"ink";coordinates:boolean};

/** Original film models, physical board, and a shared camera for screen-space
 * accessible hit polygons and precise ray/plane drag targeting. No idle loop. */
export async function makeTable(canvas:HTMLCanvasElement,onProjection:(p:Projection)=>void){
  const context=studioContext(canvas);
  const models=await Promise.all(Object.entries(roles).map(async([key,name])=>[key,await loadPiece(name)] as const));
  const templates=Object.fromEntries(models);
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true,powerPreference:"low-power"});
  renderer.setClearColor(0x000000,0);renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1/.94,.1,70);
  camera.position.set(0,13.3,8.2);camera.lookAt(0,0,.32);
  const set=atelier();
  const men=new T.Group(),marks=new T.Group(),letters=new T.Group();scene.add(set.board,men,marks,letters);
  const geometries:T.BufferGeometry[]=[],materials:T.Material[]=[],textures:T.Texture[]=[];
  const geo=<G extends T.BufferGeometry>(g:G)=>{geometries.push(g);return g;};
  const mat=<M extends T.Material>(m:M)=>{materials.push(m);return m;};
  const markGeo=geo(new T.PlaneGeometry(.98,.98)),ringGeo=geo(new T.RingGeometry(.4,.475,48)),dotGeo=geo(new T.CircleGeometry(.11,32));
  const markMats={previous:mat(new T.MeshBasicMaterial({color:0xc3ed52,transparent:true,opacity:.27,depthWrite:false})),chosen:mat(new T.MeshBasicMaterial({color:0xc3f952,transparent:true,opacity:.64,depthWrite:false})),check:mat(new T.MeshBasicMaterial({color:0xf56d4a,transparent:true,opacity:.8,depthWrite:false})),hint:mat(new T.MeshBasicMaterial({color:0xc3f952,transparent:true,opacity:.7,depthWrite:false})),legal:mat(new T.MeshBasicMaterial({color:0x17240c,transparent:true,opacity:.65,depthWrite:false})),focus:mat(new T.MeshBasicMaterial({color:0x7bbdff,depthWrite:false}))};
  function label(text:string){
    const surface=document.createElement("canvas");surface.width=128;surface.height=128;
    const ctx=surface.getContext("2d")!;ctx.fillStyle="#fff6da";ctx.font="bold 103px monospace";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,64,65);
    const texture=new T.CanvasTexture(surface);texture.colorSpace=T.SRGBColorSpace;textures.push(texture);
    return mat(new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  }
  const alphabet=Object.fromEntries("abcdefgh12345678".split("").map(char=>[char,label(char)])),letterGeo=geo(new T.PlaneGeometry(.3,.3));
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
    const {fen,flip,hold,last,castle}=state,order=flip?[...SQUARES].reverse():SQUARES,game=new Chess(fen,{skipValidation:true});
    const before=animated&&last&&prior&&prior.fen!==fen&&prior.flip===flip?new Chess(prior.fen,{skipValidation:true}):null;
    set.theme(state.theme);
    const flights:((p:number)=>void)[]=[];
    if(!prior||prior.fen!==fen||prior.flip!==flip||prior.hold!==hold){
      cancelAnimationFrame(animation);
      men.clear();game.board().flat().forEach(piece=>{
        if(!piece||piece.square===hold)return;const {square,type,color}=piece,i=order.indexOf(square),group=new T.Group(),model=templates[type].clone();
        model.scale.setScalar(scales[type]);model.rotation.y=type==="n"?(color==="w"?!flip:flip)?-.14:Math.PI-.14:0;
        group.userData.square=square;
        model.traverse(node=>{if(node instanceof T.Mesh){node.material=set.finish((node.material as T.Material).name,color==="w");node.userData.piece=true;}});
        const contact=set.contact(scales[type]);
        group.add(model,contact);group.position.set(i%8-3.5,0,Math.floor(i/8)-3.5);men.add(group);
        const path=square===last?.to?last:square===castle?.to?castle:null;
        if(path&&before?.get(path.from)?.color===color){
          const source=order.indexOf(path.from);
          const begin=new T.Vector3(source%8-3.5,0,Math.floor(source/8)-3.5),end=group.position.clone();
          const vault=path===castle;
          flights.push(progress=>{
            const phase=vault?Math.max(0,(progress-.32)/.68):castle?Math.min(1,progress/.6):progress;
            const p=phase*phase*(3-2*phase),lift=Math.sin(p*Math.PI);
            group.position.lerpVectors(begin,end,p);
            model.position.y=lift*(vault?1.72:type==="n"?.62:.19);
            model.rotation.z=lift*(end.x-begin.x)*.022;
            contact.scale.setScalar(scales[type]*(3.43+lift));
          });
        }
      });
    }
    marks.clear();
    function mark(sq:Square|undefined|null,kind:keyof typeof markMats,shape:T.BufferGeometry=markGeo){if(!sq)return;const i=order.indexOf(sq),mesh=new T.Mesh(shape,markMats[kind]);mesh.rotation.x=-Math.PI/2;mesh.position.set(i%8-3.5,.008+(kind==="focus"?.006:0),Math.floor(i/8)-3.5);marks.add(mesh);}
    mark(last?.from,"previous");mark(last?.to,"previous");mark(state.hint?.from,"hint",ringGeo);mark(state.hint?.to,"hint",ringGeo);mark(state.selected,"chosen");mark(state.check,"check");state.legal.forEach(sq=>mark(sq,"legal",game.get(sq)?ringGeo:dotGeo));mark(state.focus,"focus",ringGeo);
    if(!prior||prior.flip!==flip||prior.coordinates!==state.coordinates){letters.clear();if(state.coordinates)for(let i=0;i<8;i++)for(const edge of [0,1]){const char=edge?order[i*8][1]:order[56+i][0],mesh=new T.Mesh(letterGeo,alphabet[char]);mesh.rotation.x=-Math.PI/2;mesh.position.set(edge?-4.16:i-3.5,.016,edge?i-3.5:4.16);letters.add(mesh);}}
    if(!prior||prior.flip!==flip)project();
    if(!flights.length){render();return;}
    const began=performance.now();
    const step=(now:number)=>{
      if(disposed)return;
      const p=Math.min(1,Math.max(0,(now-began)/(castle?500:360)));
      for(const flight of flights)flight(p);
      render();
      if(p<1)animation=requestAnimationFrame(step);
    };
    step(began);
  }
  function resize(){if(disposed)return;const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();project();render();}
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();document.addEventListener("visibilitychange",render);
  return {update,pick,dispose(){if(disposed)return;disposed=true;observer.disconnect();cancelAnimationFrame(animation);document.removeEventListener("visibilitychange",render);geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());set.dispose();renderer.dispose();/* Loaded GLB geometry belongs to the shared cache. */}};
}
